/* Shared public catalog downloader. All network and persistence supplied by callers. */
(function(root){
function createCatalogSync(core){
 "use strict";
 const keys=Object.freeze(Object.fromEntries(["songs","artists","categories","albums","song_artists","song_categories","album_songs","song_links","song_capo_versions","medleys","repertoires","song_studio_arrangements"].map(table=>[table,table==="song_studio_arrangements"?"song_id":"id"])));
 const epochValid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
 function status(value){
  if(!value||!epochValid(value.epoch)||core.compare(value.revision,"0")<0)throw Error("Estado de catálogo inválido");
  return {epoch:value.epoch,revision:value.revision};
 }
 const same=(a,b)=>a.epoch===b.epoch&&a.revision===b.revision;
 function validateSnapshot(snapshot){
  const marker=status(snapshot);
  const page={from:marker.revision,through:marker.revision,next:marker.revision,complete:true,changes:[]};
  return {...marker,data:core.mergeDelta(snapshot,[page],keys).data};
 }
 async function synchronize({rpc,fetchFull,previous=null,forceFull=false,maxAttempts=3,pageSize=100,maxPages=1000,onProgress=()=>{}}){
  if(typeof rpc!=="function"||typeof fetchFull!=="function"||!Number.isInteger(maxAttempts)||maxAttempts<1||maxAttempts>5||!Number.isInteger(pageSize)||pageSize<1||pageSize>250||!Number.isInteger(maxPages)||maxPages<1)throw Error("Configuración de sincronización inválida");
  let saved=null;
  if(previous&&!forceFull){try{saved=validateSnapshot(previous)}catch(_){/* legacy or invalid marker: full bootstrap */}}
  for(let attempt=1;attempt<=maxAttempts;attempt++){
   const start=status(await rpc("shalom_catalog_status",{}));
   if(!saved||saved.epoch!==start.epoch||core.compare(saved.revision,start.revision)>0||forceFull){
    onProgress({phase:"full",attempt});
    const data=await fetchFull(keys);
    const end=status(await rpc("shalom_catalog_status",{}));
    if(!same(start,end))continue;
    return {mode:"full",snapshot:validateSnapshot({...end,data})};
   }
   if(same(saved,start))return {mode:"unchanged",snapshot:saved};
   const pages=[];
   let cursor=saved.revision,restart=false;
   for(let index=0;index<maxPages;index++){
    onProgress({phase:"delta",attempt,page:index+1});
    const page=await rpc("shalom_catalog_delta",{p_epoch:saved.epoch,p_from:cursor,p_through:start.revision,p_limit:pageSize});
    if(page?.restart_required===true){status(page);restart=true;break;}
    if(!page||page.epoch!==start.epoch||page.through!==start.revision||page.from!==cursor||!Array.isArray(page.changes)||page.changes.length>pageSize||typeof page.complete!=="boolean"||core.compare(page.next,cursor)<0||core.compare(page.next,start.revision)>0||(!page.complete&&core.compare(page.next,cursor)<=0))throw Error("Respuesta incremental inválida");
    pages.push(page);
    if(page.complete)return {mode:"delta",snapshot:{epoch:saved.epoch,...core.mergeDelta(saved,pages,keys)}};
    cursor=page.next;
   }
   if(!restart)throw Error("Demasiadas páginas de cambios; la copia anterior se conserva");
  }
  throw Error("El catálogo cambió durante la descarga. La copia anterior se conserva.");
 }
 // Compare saved song records, including their projected Studio arrangement.
 function canonical(value){
  if(Array.isArray(value))return value.map(canonical);
  if(value&&typeof value==="object")return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]));
  return value;
 }
 function songSummary(before,after){
  const old=new Map((before||[]).map(song=>[song.id,song]));
  let added=0,updated=0;
  for(const song of after||[]){
   if(!old.has(song.id))added++;
   else if(JSON.stringify(canonical(old.get(song.id)))!==JSON.stringify(canonical(song)))updated++;
   old.delete(song.id);
  }
  return {added,updated,removed:old.size,available:(after||[]).length};
 }
 return Object.freeze({keys,validateSnapshot,synchronize,songSummary});
}
if(typeof module==="object"&&module.exports)module.exports=createCatalogSync(require("./catalog-delta-core"));
else root.ShalomCatalogSync=createCatalogSync(root.ShalomCatalogDelta);
})(typeof globalThis!=="undefined"?globalThis:this);

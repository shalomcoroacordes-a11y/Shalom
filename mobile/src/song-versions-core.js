// Independent song arrangements; never conflate with capo variants.
(function(root){
const TABLE="song_versions";
const relationKind=row=>row.relation_kind==null?"version":row.relation_kind;
const isVersion=row=>relationKind(row)==="version";
function validateRows(rows){
 if(!Array.isArray(rows))throw Error("Versiones musicales incompletas");
 const ids=new Set();
 for(const row of rows){
  if(!row||typeof row.id!=="string"||!row.id||ids.has(row.id)||
   typeof row.parent_song_id!=="string"||!row.parent_song_id||
   typeof row.version_song_id!=="string"||!row.version_song_id||
   row.parent_song_id===row.version_song_id)throw Error("Relación musical inválida");
  ids.add(row.id);
 }
 return rows;
}
function resolveRows(previous,downloaded){
 return validateRows(downloaded===null?(previous||[]):downloaded);
}
function sameRows(a,b){
 const order=rows=>[...rows].sort((x,y)=>x.id.localeCompare(y.id)).map(row=>Object.fromEntries(Object.keys(row).sort().map(k=>[k,row[k]])));
 return JSON.stringify(order(a||[]))===JSON.stringify(order(b||[]));
}
function buildFamilies(songs,relations){
 const byId=new Map(songs.map(song=>[String(song.id),song])),adj=new Map(),incoming=new Map();
 const ordered=[...(relations||[])].sort((a,b)=>Number(a.sort_order||0)-Number(b.sort_order||0)||String(a.id).localeCompare(String(b.id)));
 for(const row of ordered){
  if(!isVersion(row))continue;
  const p=String(row.parent_song_id),v=String(row.version_song_id);
  if(p===v||!byId.has(p)||!byId.has(v))continue;
  if(!incoming.has(v))incoming.set(v,row);
  for(const [from,to] of [[p,v],[v,p]]){
   if(!adj.has(from))adj.set(from,new Set());
   adj.get(from).add(to);
  }
 }
 const families=new Map();
 for(const id of adj.keys()){
  if(families.has(id))continue;
  const seen=new Set([id]),queue=[id];
  for(let i=0;i<queue.length;i++)for(const other of adj.get(queue[i])||[]){
   if(!seen.has(other)){seen.add(other);queue.push(other);}
  }
  const options=queue.map(key=>({song:byId.get(key),label:incoming.get(key)?.label||(incoming.has(key)?"Versión alternativa":"Versión original"),order:incoming.get(key)?.sort_order||0,original:!incoming.has(key)}))
   .sort((a,b)=>Number(b.original)-Number(a.original)||a.order-b.order||String(a.song.title||"").localeCompare(String(b.song.title||""),"es")||String(a.song.id).localeCompare(String(b.song.id)));
  for(const key of queue)families.set(key,options);
 }
 return id=>families.get(String(id))||[];
}
function buildRelated(songs,relations){
 const byId=new Map(songs.map(song=>[String(song.id),song])),links=new Map();
 for(const row of relations||[]){
  const kind=relationKind(row);
  if(!["related","contains_fragment"].includes(kind))continue;
  const parent=String(row.parent_song_id),child=String(row.version_song_id);
  if(parent===child||!byId.has(parent)||!byId.has(child))continue;
  for(const [from,to,forward] of [[parent,child,true],[child,parent,false]]){
   if(!links.has(from))links.set(from,[]);
   links.get(from).push({song:byId.get(to),kind,label:kind==="related"?"Canto relacionado":forward?"Contiene un fragmento de este canto":"Este canto contiene un fragmento de",notes:row.notes||""});
  }
 }
 return id=>links.get(String(id))||[];
}
function groupLibrary(songs,versionsForSong){
 const available=new Set(songs.map(s=>String(s.id))),seen=new Set(),rows=[];
 for(const song of songs){
  if(seen.has(String(song.id)))continue;
  const family=(versionsForSong(song.id)||[]).filter(x=>available.has(String(x.song.id)));
  for(const item of family)seen.add(String(item.song.id));
  seen.add(String(song.id));
  rows.push(family.length>1?{song:family[0].song,count:family.length,ids:family.map(item=>String(item.song.id)),artists:[...new Set(family.flatMap(x=>(x.song._artists||[]).map(a=>a.name).filter(Boolean)))].join(" · ")}:{song,count:1,artists:""});
 }
 return rows.sort((a,b)=>String(a.song.title||"").localeCompare(String(b.song.title||""),"es"));
}
function optionLabel(option){
 const song=option.song,capo=Number(song.capo_position||0);
 return [option.label,song.tone?"Tono "+song.tone:null,capo>0?"Capo "+capo+(song.capo_key?" · Figuras en "+song.capo_key:""):"Sin capo"].filter(Boolean).join(" · ");
}
const api={TABLE,validateRows,resolveRows,sameRows,buildFamilies,buildRelated,groupLibrary,optionLabel};
if(typeof module==='object'&&module.exports)module.exports=api;
else root.ShalomSongVersions=api;
})(typeof globalThis!=='undefined'?globalThis:this);

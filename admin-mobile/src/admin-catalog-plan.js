"use strict";
function createAdminCatalogPlan(){
 "use strict";
 const token=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
 function validateManifest(manifest,owner,types){
  if(!owner||!manifest||manifest.owner!==owner||!token(manifest.scope)||!manifest.tables||Object.keys(manifest.tables).length!==types.length||new Set(types).size!==types.length)throw Error("Manifiesto administrativo inválido");
  const tables={};
  for(const type of types){const x=manifest.tables[type];if(!x||!token(x.digest)||!Number.isSafeInteger(x.count)||x.count<0)throw Error("Revisión inválida en "+type);tables[type]={digest:x.digest,count:x.count};}
  return {owner,scope:manifest.scope,tables};
 }
 function plan(previous,current,types,owner){
  const target=validateManifest(current,owner,types);
  let saved=null;
  try{if(previous)saved=validateManifest(previous,owner,types)}catch(_){}
  const reusable=saved&&saved.scope===target.scope;
  return {manifest:target,download:types.filter(type=>!reusable||saved.tables[type].digest!==target.tables[type].digest||saved.tables[type].count!==target.tables[type].count)};
 }
 const same=(a,b,types)=>a.owner===b.owner&&a.scope===b.scope&&types.every(t=>a.tables[t].digest===b.tables[t].digest&&a.tables[t].count===b.tables[t].count);
 async function prepare({owner,types,previous,readManifest,fetchTable,readSaved,assertAccess,maxAttempts=3}){
  if(!Number.isInteger(maxAttempts)||maxAttempts<1||maxAttempts>5)throw Error("Número de intentos inválido");
  for(let attempt=0;attempt<maxAttempts;attempt++){
   await assertAccess(owner);
   const {manifest,download}=plan(previous,await readManifest(owner),types,owner);
   const data={};let valid=true;
   for(const type of types){
    await assertAccess(owner);
    const rows=download.includes(type)?await fetchTable(type,owner):await readSaved(type,owner);
    if(!Array.isArray(rows)||rows.length!==manifest.tables[type].count){valid=false;break;}
    data[type]=rows;
   }
   if(!valid){previous=null;continue;}
   await assertAccess(owner);
   const end=validateManifest(await readManifest(owner),owner,types);
   await assertAccess(owner);
   if(same(manifest,end,types))return {manifest:end,data,download};
  }
  throw Error("El catálogo administrativo cambió durante la descarga. Se conserva la copia anterior.");
 }
 return Object.freeze({validateManifest,plan,prepare});
}
module.exports=createAdminCatalogPlan();

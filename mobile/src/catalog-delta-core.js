/* SHALOM: pure incremental catalog protocol. No network or storage side effects. */
(function(root){
function createCatalogDelta(){
 "use strict";
 const revision=v=>typeof v==="string"&&/^(0|[1-9][0-9]{0,18})$/.test(v)&&(v.length<19||v<="9223372036854775807");
 function compare(a,b){if(!revision(a)||!revision(b))throw Error("Revisión inválida");return a.length-b.length||(a<b?-1:a>b?1:0);}
 const identifier=v=>typeof v==="string"&&v.length>0;
 function mergeDelta(snapshot,pages,keys){
  if(!snapshot||!revision(snapshot.revision)||!snapshot.data||!Array.isArray(pages)||!pages.length||!keys||!Object.keys(keys).length)throw Error("Sincronización incompleta");
  const tables=Object.keys(keys),maps=new Map();
  for(const table of tables){
   const key=keys[table],rows=snapshot.data[table];
   if(!identifier(key)||!Array.isArray(rows))throw Error("Catálogo base incompleto: "+table);
   const map=new Map();
   for(const row of rows){const id=row?.[key];if(!identifier(id)||map.has(id))throw Error("Registro base inválido: "+table);map.set(id,row);}
   maps.set(table,map);
  }
  let cursor=snapshot.revision,through=null,finished=false;
  for(const page of pages){
   if(finished||!page||page.from!==cursor||!revision(page.through)||compare(page.through,cursor)<0||!revision(page.next)||!Array.isArray(page.changes)||typeof page.complete!=="boolean")throw Error("Página de cambios inválida");
   if(through===null)through=page.through;
   if(page.through!==through||compare(page.next,cursor)<0||compare(page.next,through)>0)throw Error("Límite de revisión inválido");
   let previous=cursor;
   for(const change of page.changes){
    if(!change||!maps.has(change.table)||!identifier(change.id)||!revision(change.revision)||compare(change.revision,previous)<=0||compare(change.revision,page.next)>0)throw Error("Cambio inválido o fuera de orden");
    const map=maps.get(change.table);
    if(change.operation==="delete"){
     if(change.row!==null)throw Error("Eliminación inválida");
     map.delete(change.id);
    }else if(change.operation==="upsert"){
     if(!change.row||typeof change.row!=="object"||Array.isArray(change.row)||change.row[keys[change.table]]!==change.id)throw Error("Registro de cambio inválido");
     map.set(change.id,change.row);
    }else throw Error("Operación desconocida");
    previous=change.revision;
   }
   if(page.complete){
    if(page.next!==through)throw Error("Fin de sincronización inválido");
    finished=true;
   }else if(!page.changes.length||page.next!==previous||compare(page.next,through)>=0)throw Error("La página no avanza");
   cursor=page.next;
  }
  if(!finished)throw Error("Faltan páginas de cambios");
  return {revision:cursor,data:Object.fromEntries(tables.map(table=>[table,[...maps.get(table).values()].sort((a,b)=>a[keys[table]]<b[keys[table]]?-1:a[keys[table]]>b[keys[table]]?1:0)]))};
 }
 return Object.freeze({compare,mergeDelta});
}
const api=createCatalogDelta();
if(typeof module==="object"&&module.exports)module.exports=api;
else root.ShalomCatalogDelta=api;
})(typeof globalThis!=="undefined"?globalThis:this);

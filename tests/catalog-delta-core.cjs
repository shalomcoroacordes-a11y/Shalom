"use strict";
const assert=require("node:assert/strict");
function regression(api,assert){
 const keys={songs:"id",song_studio_arrangements:"song_id",song_categories:"id"};
 const base={revision:"9007199254740992",data:{songs:[{id:"a",lyrics:"Mí(A)rame"},{id:"b",lyrics:"B"}],song_studio_arrangements:[{song_id:"a",arrangement:{v:1}}],song_categories:[{id:"l",song_id:"b"}]}};
 const original=JSON.stringify(base);
 const a={from:base.revision,through:"9007199254740999",next:"9007199254740995",complete:false,changes:[{revision:"9007199254740993",table:"songs",id:"a",operation:"upsert",row:{id:"a",lyrics:"Míra(G)me"}},{revision:"9007199254740995",table:"songs",id:"b",operation:"delete",row:null}]};
 const b={from:a.next,through:a.through,next:a.through,complete:true,changes:[{revision:"9007199254740996",table:"song_categories",id:"l",operation:"delete",row:null},{revision:"9007199254740997",table:"song_studio_arrangements",id:"a",operation:"delete",row:null},{revision:"9007199254740998",table:"songs",id:"c",operation:"upsert",row:{id:"c",lyrics:"Nuevo"}}]};
 const result=api.mergeDelta(base,[a,b],keys);
 assert(result.revision===b.through,"cursor exacto");
 assert(JSON.stringify(result.data.songs)==='[{"id":"a","lyrics":"Míra(G)me"},{"id":"c","lyrics":"Nuevo"}]',"edición, alta y baja");
 assert(result.data.song_studio_arrangements.length===0&&result.data.song_categories.length===0,"relaciones y Studio");
 assert(JSON.stringify(base)===original,"base inalterada");
 const rejects=(pages)=>{let rejected=false;try{api.mergeDelta(base,pages,keys)}catch(_){rejected=true}assert(rejected,"rechazar cambios inválidos");assert(JSON.stringify(base)===original,"base intacta tras fallo");};
 rejects([a]);rejects([b]);rejects([a,{...b,through:"9007199254741000"}]);rejects([a,{...b,changes:[...b.changes].reverse()}]);rejects([a,{...b,changes:[{...b.changes[0],table:"contact_messages"}]}]);rejects([a,{...b,changes:[{...b.changes[2],row:{id:"wrong"}}]}]);rejects([a,{...b,changes:[{...b.changes[0],row:{id:"l"}}]}]);rejects([a,{...b,next:a.next,complete:false,changes:[]}]);rejects([a,b,b]);
 const empty=api.mergeDelta(base,[{from:base.revision,through:base.revision,next:base.revision,complete:true,changes:[]}],keys);
 assert(JSON.stringify(empty)===original,"sin novedades");
 assert(api.compare("9","10")<0&&api.compare("9007199254740992","9007199254740993")<0,"sin pérdida de precisión");
}
regression(require("../mobile/src/catalog-delta-core"),assert.ok);
console.log("Catalog delta: regression passed");

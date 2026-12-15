"use strict";
// Separate repository for the isolated application. No network client or real session.
const {TABLES}=require("./config");
const {initial,draftRecord,mainPayload,relations}=require("./model");
const owner="preview-admin-020";
const sampleSession={user_id:owner,email:"Práctica · en este dispositivo"};
function sample(){
 const artists=[{id:"a1",name:"Coro de práctica",artist_type:"catolico",updated_at:"rev2"}];
 const songs=[
  ["Una sola voz","C","[Estrofa]\n(C)Hoy nos reúne (G)la esperanza\n\n[Coro]\n(F)Una sola (G)voz, un solo (C)corazón."],
  ["Pan de vida","G","[Coro]\n(G)Pan que nos (D)une,\n(Em)mesa para (C)todos."],
  ["Caminamos","D","[Coro]\n(D)Caminamos (A)hacia el día,\n(G)llevaremos (A)tu ale(D)gría."]
 ].map(([title,tone,lyrics],i)=>({id:"song"+i,title,tone,lyrics,song_type:"catolico",artist_id:"a1",updated_at:"rev2"}));
 const categories=["Entrada","Comunión","Salida"].map((name,i)=>({id:"c"+i,name,song_type:"catolico"}));
 const items=songs.map((s,i)=>({song_id:s.id,moment:categories[i].name,notes:""}));
 return {artists,songs,categories,repertoires:[{id:"mass",kind:"misa",title:"Misa de práctica",items,is_published:true,updated_at:"rev2"}],
  song_artists:songs.map((s,i)=>({id:"art"+i,song_id:s.id,artist_id:"a1",role:"principal"})),
  song_categories:songs.slice(0,2).map((s,i)=>({id:"link"+i,song_id:s.id,category_id:"c"+i}))};
}
function createPreview(store){
 let ready;
 const key="preview-source";
 const save=data=>store.cacheList(owner,key,[{id:"rehearsal",data}]);
 async function init(){
  const [existing]=await store.cachedList(owner,key);
  if(existing)return existing.data;
  const data=sample();
  const body={...initial("songs"),...data.songs[0],tone:"D",category_ids:["c0"],lyrics:"[Estrofa]\n(D)Hoy nos reúne (A)la esperanza\n\n[Coro]\n(G)Una sola (A)voz, un solo (D)corazón.\n[Repetir coro]"};
  const example=draftRecord("songs",body,{id:"song0",expected:"rev1"});
  if(!(await store.listDrafts(owner)).some(d=>d.id===example.id))await store.upsertDraft(owner,{...example,status:"conflict",error:"Ejemplo · Se cambió la tonalidad durante el ensayo."});
  await save(data);return data;
 }
 function catalog(){if(!ready)ready=init().catch(e=>{ready=null;throw e});return ready;}
 const auth={session:async()=>null,signIn:async()=>{await catalog();return sampleSession},requireFresh:async()=>sampleSession,clear:async()=>{},signOut:async()=>{}};
 const myAccess=async()=>({authorized:true,owner:false,permissions:TABLES.flatMap(t=>[t+".view",t+".edit",t+".publish"])});
 const list=async table=>(await catalog())[table]||[];
 const find=async(table,id)=>(await list(table)).find(row=>row.id===id);
 async function publish(table,body,expected){
  if(body._musical_version)throw Error("La prueba permite guardar esta versión como borrador. No se envía al servidor.");
  const source=await catalog(),id=body.id||body.content_key;
  const original=(source[table]||[]).find(row=>(row.id||row.content_key)===id);
  if((original?.updated_at||null)!==(expected||null))throw Object.assign(Error("El contenido cambió. Compara las versiones."),{code:"CONFLICT"});
  const saved={...original,...mainPayload(table,body),id,updated_at:new Date().toISOString()};
  const next={...source,[table]:[saved,...(source[table]||[]).filter(row=>row!==original)]};
  if(table==="songs")for(const [name,values] of Object.entries(relations(body))){
   next[name]=[...(source[name]||[]).filter(x=>x.song_id!==id),...values.map((v,i)=>({...v,id:id+"-"+name+i,song_id:id}))];
  }
  await save(next);ready=Promise.resolve(next);return saved;
 }
 async function raw(path,method="GET"){
  if(method==="GET")return [];
  throw Error("Solo se guardan borradores locales en esta sección de prueba.");
 }
 return {auth,api:{list,find,publish,myAccess,raw}};
}
module.exports={createPreview};

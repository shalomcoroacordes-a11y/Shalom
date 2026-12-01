const assert=require("node:assert/strict");
const {createApi}=require("../src/api");
const {draftRecord}=require("../src/model");
const {prepareVersion}=require("../src/musical-version-draft");
const original={id:"original",updated_at:"2026-11-29",title:"Gloria",tone:"C",song_type:"catolico",lyrics:"C\nCantemos",capo_position:0};
const form=prepareVersion(original,{}, {label:"Coral",tone:"D",copy:true});
const record=draftRecord("songs",form,{id:"new-id",expected:null},true).body;
async function test(){
 let calls=[],mode="ok";
 const api=createApi(async(url,opts)=>{
  calls.push({url,opts,body:JSON.parse(opts.body)});
  const result=mode==="missing"?{code:"PGRST202",message:"Not installed"}:mode==="conflict"?{message:"CONFLICT: original changed"}:mode==="partial"?{id:"new-id",updated_at:"revision"}:{id:"new-id",updated_at:"revision",parent_song_id:"original",relation_id:"relation"};
  return {ok:!["missing","conflict"].includes(mode),status:mode==="missing"?404:mode==="conflict"?400:200,text:async()=>JSON.stringify(result)};
 },{requireFresh:async()=>({user_id:"owner",access_token:"synthetic"})});
 assert.equal((await api.publish("songs",record,null,"owner")).relation_id,"relation");
 assert.equal(calls.length,1);assert.match(calls[0].url,/rpc\/admin_publish_musical_version$/);
 assert.equal(calls[0].body.p_song.id,"new-id");assert.equal(calls[0].body.p_song._musical_version,undefined);assert.equal(calls[0].body.p_parent_id,"original");assert.equal(calls[0].body.p_parent_revision,"2026-11-29");assert.equal(calls[0].body.p_label,"Coral");assert.equal(calls[0].body.p_expected,undefined);
 mode="missing";await assert.rejects(api.publish("songs",record,null,"owner"),/borrador sigue guardado/);
 mode="partial";await assert.rejects(api.publish("songs",record,null,"owner"),/No se confirmó/);
 mode="conflict";await assert.rejects(api.publish("songs",record,null,"owner"),e=>e.code==="CONFLICT");
 assert.equal(calls.length,4);assert.ok(calls.every(call=>call.url.endsWith("/rpc/admin_publish_musical_version")));
 await assert.rejects(api.publish("songs",record,"unexpected","owner"),/inválido/);
 await assert.rejects(api.publish("songs",record,null,"other"),/sesión cambió/);
 assert.equal(calls.length,4);
 console.log("Musical version publication: exact atomic RPC, no fallback, missing server, partial confirmation and owner protection.");
}
test().catch(e=>{console.error(e);process.exitCode=1});

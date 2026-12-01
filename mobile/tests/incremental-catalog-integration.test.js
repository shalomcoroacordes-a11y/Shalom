"use strict";
const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"../src/sync.js"),"utf8");
const {TABLES}=require("../src/config"),transport=require("../src/catalog-incremental-sync"),studio=require("../src/studio-catalog");
const epoch="11111111-1111-1111-1111-111111111111",date="2026-01-01T00:00:00Z";
const data=()=>({...Object.fromEntries(TABLES.map(t=>[t,[]])),song_studio_arrangements:[]});
const reply=(value,status=200)=>({ok:status===200,status,json:async()=>value});
function setup(){
 let saved={data:data(),cursor:null,syncedAt:null},revision="1",missing=false,fail=false;
 let records=data();records.songs=[{id:"a",lyrics:"Mí(A)rame",updated_at:date}];records.song_studio_arrangements=[{song_id:"a",song_revision:date,arrangement:{v:1}}];
 let requests=[],writes=0;
 const mod={exports:{}};
 vm.runInNewContext(source,{module:mod,exports:mod.exports,AbortController,setTimeout,clearTimeout,fetch:async(url,opts)=>{
  requests.push(url);
  if(url.endsWith("/rpc/shalom_catalog_status"))return missing?reply({code:"PGRST202"},404):reply({epoch,revision});
  if(url.endsWith("/rpc/shalom_catalog_delta")){
   if(fail)throw Error("offline");
   const args=JSON.parse(opts.body);assert.equal(args.p_from,"1");
   return reply({epoch,from:"1",through:revision,next:revision,complete:true,changes:[{revision:"2",table:"songs",id:"a",operation:"upsert",row:{id:"a",lyrics:"Míra(G)me",updated_at:"new"}},{revision:"3",table:"song_studio_arrangements",id:"a",operation:"delete",row:null}]});
  }
  const table=url.split("/").at(-1).split("?")[0];return reply(records[table]||[]);
 },require(name){
  if(name==="@react-native-community/netinfo")return {default:{fetch:async()=>({isConnected:true,isInternetReachable:true,type:"wifi"})}};
  if(name==="./config")return {TABLES,SUPABASE_URL:"https://example.test",PUBLISHABLE_KEY:"public"};
  if(name==="./database")return {getCatalog:async()=>saved,commitCatalog:async(data,cursor)=>{writes++;saved={data,cursor,syncedAt:date};return date}};
  if(name==="./catalog-incremental-sync")return transport;
  if(name==="./studio-catalog")return studio;
  throw Error(name);
 }});
 return {sync:mod.exports.syncAll,requests,get saved(){return saved},get writes(){return writes},change(){revision="3"},fail(){fail=true},missing(){missing=true}};
}
(async()=>{
 const a=setup();
 assert.equal((await a.sync()).mode,"full");
 assert.equal(a.saved.cursor.revision,"1");
 assert.equal(a.saved.data.songs[0]._studio.v,1);
 assert.equal(a.requests.length,14);
 a.requests.length=0;
 assert.equal((await a.sync()).mode,"unchanged");
 assert.equal(a.requests.length,1);assert.equal(a.writes,1);
 a.change();a.requests.length=0;
 assert.equal((await a.sync()).mode,"delta");
 assert.equal(a.requests.length,2);assert.equal(a.saved.data.songs[0].lyrics,"Míra(G)me");
 assert.equal(a.saved.data.songs[0]._studio,undefined);assert.equal(a.saved.cursor.revision,"3");assert.equal(a.writes,2);
 a.missing();await assert.rejects(a.sync(),/No se pudo consultar/);assert.equal(a.writes,2);
 const b=setup();await b.sync();b.change();b.fail();await assert.rejects(b.sync(),/offline/);assert.equal(b.saved.cursor.revision,"1");assert.equal(b.writes,1);
 console.log("Android incremental catalog: bootstrap, unchanged, two-request delta, offline preservation and no silent downgrade passed");
})().catch(e=>{console.error(e);process.exitCode=1});

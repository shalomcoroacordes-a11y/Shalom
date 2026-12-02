"use strict";
// Exercise the actual editor, draft queue, Admin API and public catalog download
// against a deterministic in-memory REST boundary. No production credentials.
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const admin=require("../admin-mobile/src/chords"),web=require("../song-chords"),publicParser=require("../mobile/src/chords");
const {createEditorController}=require("../admin-mobile/src/editor-controller");
const {buildCatalog}=require("../mobile/src/catalog");
const {attachArrangements}=require("../mobile/src/studio-catalog");
const codec=require("../admin-mobile/src/studio-codec"),protection=require("../admin-mobile/src/studio-position-publication");
function load(path,dependencies,globals={}){
 const m={exports:{}};
 vm.runInNewContext(fs.readFileSync(path,"utf8"),{module:m,exports:m.exports,require:name=>{if(name in dependencies)return dependencies[name];throw Error("Unexpected dependency "+name);},...globals});
 return m.exports;
}
const source="[Verso 2]\n\nA                      Em    A7\nUna frase de prueba bonita\n\n[Verso 3]\nA                        Em      A7\nOtra frase con suficiente letra";
const initialRevision="2026-11-29T04:52:18.059775+00:00",nextRevision="2026-11-29T20:00:00.000000+00:00";
const original={id:"synthetic",title:"Prueba de posiciones",tone:"A",song_type:"catolico",artist_id:"artist",lyrics:source,capo_position:0,updated_at:initialRevision};
const anchor=(row,index,position)=>({type:"chord-position",row,anchor:index,position});
const first=admin.applyPosition(source,anchor(2,1,9));
const edited=admin.applyPosition(first,anchor(2,2,16));
const expected=web.sourceRows(edited).map(x=>x.row.anchors||[]);
assert.equal(expected[2][1].position,9);assert.equal(expected[2][2].position,16);
assert.equal(web.sourceRows(edited)[5].row.anchors[2].position,33);
async function run(){
 let server={...original},queued=null,missing=true,view={},downloaded=null,adminCache=null;
 const store={
  async upsertDraft(owner,draft){queued=JSON.parse(JSON.stringify(draft));},
  async listDrafts(){return queued?[queued]:[];},async isCurrentDraft(){return true;},
  async completeDraft(){queued=null;return true;},
  async transitionDraft(owner,draft,status,error){queued={...draft,status,error};return true;},
  async readManifest(){return null;},async cacheCatalog(owner,data){adminCache=data;},async readCatalog(){return adminCache;},async cachedList(){return adminCache.songs;}
 };
 const auth={requireFresh:async()=>({user_id:"owner",access_token:"fake"})};
 const response=(value,status=200)=>({ok:status<400,status,text:async()=>JSON.stringify(value),json:async()=>JSON.parse(JSON.stringify(value))});
 const api=load("admin-mobile/src/api.js",{
  "./config":{BASE:"https://example.invalid",KEY:"public"},
  "./model":require("../admin-mobile/src/model"),"./catalog-pagination":require("../admin-mobile/src/catalog-pagination"),
  "./chords":admin,"./studio-position-publication":protection,"./studio-codec":codec
 }).createApi(async(url,options)=>{
  if(url.endsWith("/admin_my_access"))return response({authorized:true});
  if(url.endsWith("/shalom_admin_catalog_manifest"))return response({code:"PGRST202"},404);
  if(url.includes("/songs?"))return response([server]);
  if(url.includes("/song_studio_arrangements?"))return response([]);
  if(url.endsWith("/admin_publish_song_with_studio_positions")){
   if(missing)return response({code:"PGRST202"},404);
   const body=JSON.parse(options.body);
   assert.equal(body.p_expected,initialRevision);
   assert.equal(body.p_song.lyrics,edited);
   assert.equal(body.p_studio_next,null);
   server={...server,...body.p_song,updated_at:nextRevision};
   return response({id:server.id,updated_at:server.updated_at});
  }
  throw Error("Unexpected unprotected request "+url);
 },auth);
 const sync=load("admin-mobile/src/sync.js",{"./config":{TABLES:["songs"]},"./store":store,"./admin-catalog-plan":require("../admin-mobile/src/admin-catalog-plan")}).createSync(api,auth,async()=>true);
 const editor=createEditorController({store,createId:()=>original.id,apply:state=>{view={...view,...state};},alert:(...args)=>{throw Error(args.join(":"));},onSaved:async()=>{},onBusy:()=>{},notice:()=>{}});
 editor.begin({owner:"owner",table:"songs",record:original,lists:{},origin:"Cantos"});
 editor.update("lyrics",edited);
 assert.equal(await editor.save(true),true);
 assert.equal(queued.body.lyrics,edited);
 assert.equal((await sync.push("owner")).failed,1);
 assert.equal(queued.body.lyrics,edited);
 assert.equal(queued.status,"error");assert.equal(server.lyrics,source);
 missing=false;
 assert.equal((await sync.push("owner")).sent,1);
 assert.equal(queued,null);assert.equal(server.lyrics,edited);
 await sync.pull("owner");
 assert.equal(adminCache.songs[0].lyrics,edited);
 const publicSync=load("mobile/src/sync.js",{
  "@react-native-community/netinfo":{default:{fetch:async()=>({isConnected:true,isInternetReachable:true,type:"wifi"})}},
  "./config":{SUPABASE_URL:"https://example.invalid",PUBLISHABLE_KEY:"public",TABLES:["songs"]},
  "./database":{getCatalog:async()=>({data:{songs:[]},cursor:null}),commitCatalog:async data=>{downloaded=data;return nextRevision;}},
  "./catalog-incremental-sync":require("../mobile/src/catalog-incremental-sync"),
  "./song-versions-core":require("../mobile/src/song-versions-core"),
  "./studio-catalog":{attachArrangements}
 },{fetch:async url=>url.includes("/rpc/shalom_catalog_status")?response({code:"PGRST202"},404):(url.includes("/song_studio_arrangements?")||url.includes("/song_versions?"))?response([]):response([server]),AbortController,setTimeout,clearTimeout});
 await publicSync.syncAll({manual:true});
 const publicSong=buildCatalog(downloaded).songs[0];
 assert.equal(publicSong.lyrics,edited);assert.equal(publicSong.updated_at,nextRevision);
 assert.deepEqual(publicParser.parseSong(publicSong.lyrics,0,true).map(r=>r.anchors||[]),expected);
 assert.deepEqual(admin.parseSong(adminCache.songs[0].lyrics,0,true).map(r=>r.anchors||[]),expected);
 const window={};vm.runInNewContext(fs.readFileSync("admin-song-publication.js","utf8"),{window});
 const webPayload=window.ShalomAdminSongPublication.prepare({title:original.title,tone:original.tone,lyrics:edited,main_artist_id:"artist"},original.id,initialRevision,[],[]);
 assert.equal(webPayload.p_song.lyrics,edited);
 assert.equal(protection.prepare(webPayload,original,null,web.sourceRows,codec.rebindPositions).p_song.lyrics,edited);
 console.log("Chord round trip: editor, retained failed draft, protected retry, Admin reload, public download and Web payload preserve exact anchors.");
}
run().catch(error=>{console.error(error);process.exitCode=1;});

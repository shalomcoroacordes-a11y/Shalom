// Validaciones de las dos copias del catálogo Android sin emulador ni disco real.
const assert=require("node:assert/strict");
const Module=require("node:module");
const {TABLES}=require("../src/config");
const data=()=>Object.fromEntries(TABLES.map(name=>[name,[]]));
const originalLoad=Module._load;
const memory=new Map();
let nextWrite=null;
class FakeFile {
 constructor(root,name){this.name=name}
 get exists(){return memory.has(this.name)}
 create({overwrite}={}){if(this.exists&&!overwrite)throw Error("File exists");memory.set(this.name,"")}
 delete(){memory.delete(this.name)}
 async text(){if(!this.exists)throw Error("File missing");return memory.get(this.name)}
 async write(value){
  if(nextWrite){const effect=nextWrite;nextWrite=null;return effect(this.name,value)}
  memory.set(this.name,String(value));
 }
}
Module._load=function(name,parent,isMain){
 if(name==="expo-file-system")return {File:FakeFile,Paths:{document:"private-documents"}};
 return originalLoad.apply(this,arguments);
};
let storage;
try{
 const path=require.resolve("../src/file-storage");
 delete require.cache[path];
 storage=require("../src/file-storage");
}finally{Module._load=originalLoad}
function row(id){return {id,title:"Canción "+id,lyrics:"G\nGloria"}}
const key=name=>"shalom-offline-"+name+".json";
(async()=>{
 const empty=await storage.readSnapshot();
 assert.equal(empty.syncedAt,null);
 assert.equal(empty.storage,"archivo-local");
 assert.deepEqual(Object.keys(empty.data),[...TABLES,"song_versions"]);
 const first=data();first.songs=[row("old")];
 const time1=await storage.saveSnapshot(first);
 assert.ok(Number.isFinite(Date.parse(time1)));
 assert.equal(memory.has(key("A")),true);
 const second=data();second.songs=[row("new")];second.song_versions=[{id:"v1",parent_song_id:"new",version_song_id:"old"}];
 const time2=await storage.saveSnapshot(second);
 assert.equal(storage.validSnapshot(JSON.parse(memory.get(key("A")))),true);
 assert.ok(Date.parse(time2)>Date.parse(time1),
  "La marca de tiempo avanza aunque ambos guardados ocurran en el mismo milisegundo");
 assert.equal(memory.has(key("B")),true);
 assert.equal(JSON.parse(memory.get(key("B"))).revision,2);
 assert.equal((await storage.readSnapshot()).revision,2);
 assert.deepEqual((await storage.readSnapshot()).data.song_versions,second.song_versions);
 assert.match(JSON.parse(memory.get(key("B"))).checksum,/^[0-9a-f]{8}$/);
 assert.equal((await storage.readSnapshot()).data.songs[0].id,"new");

 // Una copia en B con mismo número de filas pero contenido alterado NO es válida.
 nextWrite=(name,value)=>{
  const payload=JSON.parse(value);
  payload.data.songs[0].id="changed";
  memory.set(name,JSON.stringify(payload));
 };
 const third=data();third.songs=[row("third")];
 await assert.rejects(storage.saveSnapshot(third),/verificar/);
 assert.equal((await storage.readSnapshot()).data.songs[0].id,"new",
  "Al detectar corrupción, conservar la otra ranura intacta");

 // Si una ranura queda incompleta se debe utilizar la copia válida anterior.
 nextWrite=(name,value)=>memory.set(name,value.slice(0,20));
 await assert.rejects(storage.saveSnapshot(third),/verificar/);
 assert.equal((await storage.readSnapshot()).data.songs[0].id,"new");

 const foreign=JSON.parse(memory.get(key("B")));
 foreign.source="proyecto-externo";
 assert.equal(storage.validSnapshot(foreign),false,"No leer copias de otra base de datos");
 const wrongId=JSON.parse(memory.get(key("B")));
 wrongId.data.songs=[{id:"x"},{id:"x"}];
 assert.equal(storage.validSnapshot(wrongId),false,"Rechazar identificadores duplicados");
 const sameLengthChanged=JSON.parse(memory.get(key("B")));
 sameLengthChanged.data.songs[0].id="nex";
 assert.equal(storage.validSnapshot(sameLengthChanged),false,
  "El checksum detecta cambios incluso cuando el tamaño del archivo es igual");
 const noId=JSON.parse(memory.get(key("B")));
 noId.data.songs=[{title:"Canto sin ID"}];
 assert.equal(storage.validSnapshot(noId),false);
 // Una descarga de una versión antigua puede no tener popurrís y repertorios.
 const legacy=JSON.parse(memory.get(key("B")));
 delete legacy.source;delete legacy.checksum;delete legacy.revision;
 delete legacy.data.medleys;delete legacy.data.repertoires;delete legacy.data.song_versions;
 assert.equal(storage.validSnapshot(legacy),true,
  "Mantener compatibilidad con las copias anteriores de SHALOM");
 memory.set(key("A"),JSON.stringify(legacy));
 assert.equal((await storage.readSnapshot()).data.songs[0].id,"new");
 assert.ok(Array.isArray((await storage.readSnapshot()).data.medleys));

 // Preferencias del usuario NO forman parte del borrado del catálogo.
 await storage.setPreference("wifiOnly","true");
 assert.equal(await storage.getPreference("wifiOnly"),"true");
 assert.equal(await storage.getPreference("no-existe","defecto"),"defecto");
 const invalid=data();invalid.songs=[{title:"sin ID"}];
 await assert.rejects(storage.saveSnapshot(invalid),/verificar/);
 assert.equal((await storage.readSnapshot()).data.songs[0].id,"new");
 // Si SQLite quedó con un timestamp futuro, la próxima copia debe superar
 // también ese valor, incluso con el reloj del teléfono desajustado.
 const futureSql=new Date(Date.now()+60000).toISOString();
 const newest=data();newest.songs=[row("after-sql")];
 const storedAt=await storage.saveSnapshot(newest,futureSql);
 assert.ok(Date.parse(storedAt)>Date.parse(futureSql));
 assert.equal((await storage.readSnapshot()).data.songs[0].id,"after-sql");
 // Parallel preference updates must not erase a different key.
 await Promise.all([storage.setPreference("profile","p"),storage.setPreference("favorites","f"),storage.setPreference("collections","c")]);
 assert.equal(await storage.getPreference("profile"),"p");
 assert.equal(await storage.getPreference("favorites"),"f");
 assert.equal(await storage.getPreference("collections"),"c");
 nextWrite=(name,value)=>memory.set(name,value.slice(0,10));
 await assert.rejects(storage.setPreference("profile","broken"),/verificar/);
 assert.equal(await storage.getPreference("profile"),"p");
 assert.equal(await storage.getPreference("collections"),"c");
 await storage.setPreference("profile","updated");
 assert.equal(await storage.getPreference("profile"),"updated");
 // Legacy flat file remains a readable baseline on upgrade.
 memory.delete(key("preferences-A"));memory.delete(key("preferences-B"));
 memory.set(key("preferences"),JSON.stringify({legacy:"kept",wifiOnly:"true"}));
 assert.equal(await storage.getPreference("legacy"),"kept");
 await storage.setPreference("profile","new");
 assert.equal(await storage.getPreference("legacy"),"kept");
 assert.equal(await storage.getPreference("profile"),"new");
 const parallel1=data(),parallel2=data();parallel1.songs=[row("p1")];parallel2.songs=[row("p2")];
 const [p1,p2]=await Promise.all([storage.saveSnapshot(parallel1),storage.saveSnapshot(parallel2)]);
 assert.ok(Date.parse(p2)>Date.parse(p1));
 assert.equal((await storage.readSnapshot()).data.songs[0].id,"p2");
 const previous=await storage.readPreferences();
 await storage.savePreferences({data:{...previous.data,profile:"batch",favorites:"batch"},revisions:{...previous.revisions,profile:12345,favorites:12345}});
 assert.equal(await storage.getPreference("profile"),"batch");
 assert.equal((await storage.readPreferences()).revisions.favorites,12345);
 const marked=data();marked.songs=[row("marked")];marked.song_studio_arrangements=[{song_id:"marked",arrangement:{v:1}}];
 const cursor={epoch:"11111111-1111-1111-1111-111111111111",revision:"9007199254740993"};
 await storage.saveSnapshot(marked,null,cursor);
 const stored=await storage.readSnapshot();
 assert.deepEqual(stored.cursor,cursor);
 const badCursor=JSON.parse(memory.get(key(stored.slot)));
 badCursor.cursor.revision="9007199254740994";
 assert.equal(storage.validSnapshot(badCursor),false);
 nextWrite=(name,value)=>{const copy=JSON.parse(value);delete copy.cursor;delete copy.cursorChecksum;memory.set(name,JSON.stringify(copy));};
 await assert.rejects(storage.saveSnapshot(marked,null,{...cursor,revision:"9007199254740995"}),/verificar/);
 assert.deepEqual((await storage.readSnapshot()).cursor,cursor);
 await storage.saveSnapshot(data());
 assert.equal((await storage.readSnapshot()).cursor,null);
 assert.equal(await storage.getPreference("profile"),"batch");
 console.log("SHALOM Android: double snapshot, preferences, concurrency and versioned batch verified.");
})().catch(err=>{console.error(err);process.exitCode=1});

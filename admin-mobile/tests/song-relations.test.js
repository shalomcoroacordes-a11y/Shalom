const assert=require("node:assert/strict");
const {createSongRelations,describeRelation}=require("../src/song-relations");
async function test(){
 let typed=false,rows=[],writes=0;
 const api={raw:async(path,method,body,preference,owner)=>{
  assert.equal(owner,"owner");
  if(path.includes("select=relation_kind")){if(!typed)throw Object.assign(Error("missing column"),{code:"42703"});return [];}
  if(method==="GET")return rows.filter(r=>path.includes("parent_song_id=eq.a")?r.parent_song_id==="a":r.version_song_id==="a");
  writes++;
  if(method==="POST"){const row={...body[0],id:"edge"+writes};rows.push(row);return [row];}
  const removed=rows.find(r=>path.includes("id=eq."+r.id));rows=rows.filter(r=>r!==removed);return [removed];
 }};
 const service=createSongRelations(api);
 assert.equal((await service.read("owner","a")).typed,false);
 await assert.rejects(service.add("owner","a","b","related"),/no admite/);assert.equal(writes,0);
 const version=await service.add("owner","a","b","version","Coral");assert.equal(version.relation_kind,undefined);
 await assert.rejects(service.add("owner","a","b","version"),/Ya existe/);
 typed=true;
 const fragment=await service.add("owner","a","c","contains_fragment","Coro");assert.equal(fragment.relation_kind,"contains_fragment");
 assert.match(describeRelation(fragment,"a"),/Contiene un fragmento/);assert.match(describeRelation(fragment,"c"),/Este canto contiene/);
 await service.remove("owner","a",fragment.id);assert.equal(rows.length,1);assert.equal(rows[0].id,version.id);
 console.log("Admin musical relations: capability, legacy compatibility, direction, duplicate protection and exact removal.");
}
test().catch(e=>{console.error(e);process.exitCode=1});

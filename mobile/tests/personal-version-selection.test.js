const assert=require("node:assert/strict");
const {buildCatalog}=require("../src/catalog");
const {changeOccurrenceVersion,hasVersionCustomizations}=require("../src/personal-store");
const {newPart,newEntry,exportCode,importCode,parseStore}=require("../src/personal-collections");
const {readingRows}=require("../src/personal-reader-core");
const songs=[{id:"a",title:"Gloria",lyrics:"[Coro]\nC\nGloria",tone:"C"},{id:"b",title:"Gloria coral",lyrics:"[Verso]\nD\nOtra letra",tone:"D"}];
const model=buildCatalog({songs,song_versions:[{id:"v",parent_song_id:"a",version_song_id:"b",label:"Coral"}]});
const options=model.versionsForSong("a");
for(const kind of ["misa","repertorio","popurri"]){
 const first={...newPart("a","Entrada"),notes:"Nota local",shift:2,sectionIndex:0,sectionTitle:"Coro",capoId:"main",cueOverride:{v:1,mode:"hide",j:[]}};
 const second=newPart("a","Salida");
 const entry={...newEntry(kind,"Mi composición"),parts:[first,second]};
 assert.equal(hasVersionCustomizations(first),true);
 assert.equal(hasVersionCustomizations(second),false);
 const next=changeOccurrenceVersion(first,"b",options);
 assert.equal(next.id,first.id);assert.equal(next.moment,"Entrada");assert.equal(next.notes,"Nota local");
 assert.equal(next.songId,"b");assert.equal(next.shift,0);assert.equal(next.sectionIndex,null);assert.equal(next.capoId,undefined);assert.equal(next.cueOverride,undefined);
 assert.equal(first.songId,"a");assert.equal(second.songId,"a");
 const changed={...entry,parts:[next,second]};
 const reopened=parseStore(JSON.stringify({version:1,collections:[{id:"folder",name:"Mis cantos",entries:[changed]}]})).collections[0].entries[0];
 assert.deepEqual(reopened.parts.map(x=>x.songId),["b","a"]);
 const imported=importCode(exportCode(changed));
 assert.deepEqual(imported.parts.map(x=>x.songId),["b","a"]);
 const rows=readingRows(reopened,new Map(model.songs.map(s=>[s.id,s])));
 assert.equal(rows[0].resolved.lyrics,songs[1].lyrics);assert.equal(rows[1].resolved.lyrics,songs[0].lyrics);
 assert.equal(rows[0].tone,"D");assert.equal(rows[1].tone,"C");
 assert.throws(()=>changeOccurrenceVersion(first,"unrelated",options),/no está disponible/);
}
console.log("Personal arrangements persist independently across all three collection kinds, reading and share codes.");

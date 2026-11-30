"use strict";
const assert=require("node:assert/strict");
const engines=[require("../song-chords"),require("../mobile/src/chords"),require("../admin-mobile/src/chords")];
for(const engine of engines){
 const base="[Verso 1]\r\nUna frase bonita\r\n\r\nG       D\r\nOtra letra";
 const add=engine.editChord(base,{type:"add",row:1,position:4,chord:"Bb"});
 assert.equal(add,"[Verso 1]\r\nUna (Bb)frase bonita\r\n\r\nG       D\r\nOtra letra");
 const change=engine.editChord(add,{type:"replace",row:1,anchor:0,chord:"Em7"});
 assert.equal(change,add.replace("(Bb)","(Em7)"));
 assert.equal(engine.editChord(change,{type:"remove",row:1,anchor:0}),base);
 const stacked=engine.editChord(base,{type:"add",row:3,position:14,chord:"A7"});
 const row=engine.sourceRows(stacked)[3].row;
 assert.equal(row.lyricLine,"Otra letra");
 assert.deepEqual(row.anchors,[{position:0,chord:"G"},{position:8,chord:"D"},{position:14,chord:"A7"}]);
 const moved=engine.applyPosition(stacked,{type:"chord-position",row:3,anchor:1,position:5});
 assert.equal(engine.sourceRows(moved)[3].row.anchors[1].position,5);
 assert.equal(engine.describePosition(base,{row:1,position:4}),"Letra «f» · posición 5");
 assert.throws(()=>engine.editChord(base,{type:"add",row:1,position:2,chord:"<bad>"}));
 assert.throws(()=>engine.editChord(base,{type:"add",row:0,position:0,chord:"G"}));
 assert.throws(()=>engine.editChord(base,{type:"add",row:1,position:500,chord:"G"}));
 assert.throws(()=>engine.editChord("a😀b",{type:"add",row:0,position:2,chord:"G"}));
 assert.throws(()=>engine.editChord("A\tfrase",{type:"add",row:0,position:0,chord:"G"}));
 assert.throws(()=>engine.editChord(base,{type:"remove",row:1,anchor:0}));
}
console.log("Canonical chord editing: add, change, remove, move, free space, exact lyrics and invalid selections across all engines.");

"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs");
const n=require("../src/chord-notation"),canonical=require("../../chord-notation");
const {sourceRows,editChord}=require("../src/chords");
const {scoreHtml}=require("../src/web-score-html"),assets=require("../src/score-reader-assets");
const raw="  Bb    G/B\nUna frase\n[Puente]\n(Am)Otra (F)línea\n\nG7 C";
const rows=sourceRows(raw).map(x=>x.row),before=JSON.stringify(rows);
assert.equal(fs.readFileSync(require.resolve("../src/chord-notation"),"utf8"),"// Generated from canonical chord-notation.js. Do not edit.\n"+fs.readFileSync(require.resolve("../../chord-notation"),"utf8"));
for(const mode of ["en","es","roman"]){
 const view=n.displayRows(rows,mode,"C");
 assert.deepEqual(view.map(r=>r.anchors?.map(a=>a.position)),rows.map(r=>r.anchors?.map(a=>a.position)));
 assert.deepEqual(view.map(r=>r.lyricLine),rows.map(r=>r.lyricLine));
 assert.equal(JSON.stringify(rows),before);
 assert.deepEqual(view,canonical.displayRows(rows,mode,"C"));
 const html=scoreHtml(view,16,{scrollDocument:true},assets);
 assert.ok(html.includes("data-chord-anchors="));
 assert.ok(html.includes(mode==="en"?"Bb":mode==="es"?"Sib":"bVII"));
}
assert.equal(n.editSymbol("iii","roman","C","Emin"),"Emin");
assert.equal(n.editSymbol("Sib","es","C","Bb"),"Bb");
assert.equal(editChord("Una frase",{type:"add",row:0,position:4,chord:n.editSymbol("V7","roman","D")}),"Una (A7)frase");
assert.equal(editChord("(Bb)Una frase",{type:"replace",row:0,anchor:0,chord:n.editSymbol("Sol/Si","es","C","Bb")}),"(G/B)Una frase");
assert.equal(n.hasKey(""),false);
console.log("Admin notation: canonical generated adapter, exact anchors, render and input parity.");

// Exercise the real form boundary: stored lyrics always use the original tonic.
const vm=require("node:vm"),fieldModule={exports:{}};
const h=(type,props,...children)=>({type,props,children});
vm.runInNewContext(fs.readFileSync(require.resolve("../src/components/EditorFields"),"utf8"),{module:fieldModule,require:id=>id==="react"?{createElement:h}:id==="../model"?{OPTIONS:{}}:id==="./LyricsEditor"?"LyricsEditor":{}});
for(const form of [{tone:"G",capo_position:0,capo_key:""},{tone:"G",capo_position:3,capo_key:"E"},{tone:"",capo_position:3,capo_key:"E"}]){
 const element=fieldModule.exports.Field({spec:["lyrics","Letra","multiline"],form:{...form,lyrics:"(G)Una (C)frase"},onChange(){}});
 assert.equal(element.props.musicalKey,form.tone);
 assert.equal(n.format("G","roman",element.props.musicalKey),form.tone?"I":"G");
 if(form.tone)assert.equal(n.editSymbol("IV","roman",element.props.musicalKey),"C");
}

"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs");
const {parseSong}=require("../src/chords"),n=require("../src/reader-notation");
const source="[Verso]\n(Bb)Una (F/A)frase\n(Gm)Otra (Eb)línea\n\nBb F";
const original=parseSong(source,0,true);
for(let shift=-12;shift<=12;shift++){
 const parsed=parseSong(source,shift,true),before=JSON.stringify(parsed);
 const roman=n.projectReaderRows(parsed,source,shift,"roman","Bb"),es=n.projectReaderRows(parsed,source,shift,"es","Bb");
 assert.deepEqual(roman[1].anchors.map(a=>a.chord),["I","V/VII"]);
 assert.deepEqual(roman[2].anchors.map(a=>a.chord),["vi","IV"]);
 for(const rows of [roman,es]){
  assert.deepEqual(rows.map(r=>r.anchors?.map(a=>a.position)),original.map(r=>r.anchors?.map(a=>a.position)));
  assert.deepEqual(rows.map(r=>r.lyricLine),original.map(r=>r.lyricLine));
 }
 assert.equal(JSON.stringify(parsed),before);
 assert.equal(n.projectReaderRows(parsed,source,shift,"en","Bb"),parsed);
 assert.equal(n.projectReaderRows(parsed,source,shift,"roman",""),parsed);
}
assert.equal(n.normalizeMode("invalid"),"en");
assert.equal(n.normalizeMode("roman"),"roman");
assert.equal(fs.readFileSync(require.resolve("../src/chord-notation"),"utf8"),"// Generated from canonical chord-notation.js. Do not edit.\n"+fs.readFileSync(require.resolve("../../chord-notation"),"utf8"));
console.log("Public notation: 25 shifts, exact anchors, no mutation, missing-key fallback and shared adapter verified.");

// The original G tonic is invariant when capo 3 uses E shapes.
const capoSource="(G)Una (C)frase (Bm)más (D)aquí (Am)hoy";
for(const shift of [-3,0,2,9]){
 const rows=n.projectReaderRows(parseSong(capoSource,shift,true),capoSource,shift,"roman","G");
 assert.deepEqual(rows.flatMap(r=>(r.anchors||[]).map(a=>a.chord)),["I","IV","iii","V","ii"]);
}

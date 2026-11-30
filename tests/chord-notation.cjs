"use strict";
const assert=require("node:assert/strict"),n=require("../chord-notation.js"),chords=require("../song-chords.js");
let checked=0;
function eq(a,b){assert.equal(a,b);checked++;}
for(const [canonical,spanish,roman] of [["C","Do","I"],["Dm","Rem","ii"],["Em","Mim","iii"],["F","Fa","IV"],["G7","Sol7","V7"],["Am","Lam","vi"],["Bdim","Sidim","viidim"],["Bb","Sib","bVII"],["G/B","Sol/Si","V/VII"],["F#m7","Fa#m7","#iv7"],["Cmaj7","Domaj7","Imaj7"],["Ammaj7","Lammaj7","vimaj7"]]){
 eq(n.format(canonical,"es"),spanish);eq(n.toCanonical(spanish,"es"),canonical);
 eq(n.format(canonical,"roman","C"),roman);eq(n.toCanonical(roman,"roman","C"),canonical);
}
for(const [key,roman,canonical] of [["G","V","D"],["F","IV","Bb"],["Bb","ii","Cm"],["D","vi","Bm"],["Eb","V7","Bb7"],["Am","bIII","C"],["F#","VII","E#"],["C#","VII","B#"],["Sol","I","G"]])eq(n.toCanonical(roman,"roman",key),canonical);
eq(n.toCanonical("Sib","es"),"Bb");eq(n.toCanonical("Fa♯m","es"),"F#m");eq(n.format("Bb","roman",""),"Bb");
assert.throws(()=>n.toCanonical("V","roman",""),/tono/);checked++;
assert.throws(()=>n.toCanonical("IX","roman","C"));checked++;
const source="  C    G\nUna frase\n(Am)Otra (F)línea";
const raw=chords.parseRows(source,c=>c,true),display=chords.parseRows(source,c=>n.format(c,"roman","C"),true);
eq(JSON.stringify(raw.map(r=>r.anchors?.map(a=>a.position))),JSON.stringify(display.map(r=>r.anchors?.map(a=>a.position))));
eq(raw[0].lyricLine,display[0].lyricLine);
eq(chords.editChord("Una frase",{type:"add",row:0,position:4,chord:n.toCanonical("vi","roman","C")}),"Una (Am)frase");
eq(chords.editChord("(Bb)Una frase",{type:"replace",row:0,anchor:0,position:0,chord:n.toCanonical("Sib","es")}),"(Bb)Una frase");
console.log("SHALOM chord notation: "+checked+" assertions; storage and anchor positions unchanged.");

// Web editor supplies the original tonic, never the alternative capo figures.
const webSource=require("node:fs").readFileSync(require("node:path").join(__dirname,"../admin-pro.js"),"utf8");
assert.ok(webSource.includes("key:ap$('[name=\"tone\"]')?.value||\"\""));
assert.deepEqual(["G","C","Bm","D","Am"].map(c=>n.format(c,"roman","G")),["I","IV","iii","V","ii"]);

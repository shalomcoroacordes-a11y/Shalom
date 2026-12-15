"use strict";
const {parseSong,transposeOne}=require("./chords");
const {readingRows}=require("./personal-reader-core");
const {sectionsOf}=require("./section-reader-core");
const cues=require("./studio-reader-cues");
const sample=[
 ["Entrada","Una sola voz","C","[Estrofa]\n(C)Hoy nos reúne (G)la esperanza,\n(Am)hoy caminamos (F)junto a ti.\n\n[Coro]\n(F)Una sola (G)voz, un solo (C)corazón."],
 ["Comunión","Pan de vida","G","[Coro]\n(G)Pan que nos (D)une,\n(Em)mesa para (C)todos.\n\n[Estrofa]\n(C)Tu amor nos (D)llama a compar(G)tir."],
 ["Salida","Caminamos","D","[Coro]\n(D)Caminamos (A)hacia el día,\n(G)llevaremos (A)tu ale(D)gría."]
];
const demo=Object.freeze({id:"rehearsal-demo",title:"Misa de práctica",parts:sample.map(([moment],i)=>({id:String(i),songId:"demo-"+i,moment,shift:0}))});
const demoSongs=sample.map(([,title,tone,lyrics],i)=>({id:"demo-"+i,title,tone,lyrics}));
const names=["Do","Do♯","Re","Re♯","Mi","Fa","Fa♯","Sol","Sol♯","La","La♯","Si"];
const pitch=n=>({C:0,D:2,E:4,F:5,G:7,A:9,B:11})[n[0]]+(n[1]==="#"?1:n[1]==="b"?-1:0);
function notes(symbol){
 const m=/^([A-G][#b]?)(m7|maj7|7|m|sus2|sus4|dim|aug|add9|6|m6|9|m9|maj9|m7b5)?(?:\/([A-G][#b]?))?$/.exec(symbol);
 if(!m)return null;
 const intervals=({"":[0,4,7],m:[0,3,7],m7:[0,3,7,10],maj7:[0,4,7,11],"7":[0,4,7,10],sus2:[0,2,7],sus4:[0,5,7],dim:[0,3,6],aug:[0,4,8],add9:[0,4,7,14],"6":[0,4,7,9],m6:[0,3,7,9],"9":[0,4,7,10,14],m9:[0,3,7,10,14],maj9:[0,4,7,11,14],m7b5:[0,3,6,10]})[m[2]||""];
 const keys=intervals.map(i=>(pitch(m[1])+i+12)%12);
 const bass=(pitch(m[3]||m[1])+12)%12;
 return {keys,bass,description:keys.map(i=>names[i]).join(" · "),bassName:names[bass]};
}
function project(row,mode){
 const {part,song,shift,selection,resolved}=row;
 const text=resolved.lyrics||resolved.error||"Falta la letra";
 const delta=mode==="Guitarra"?row.scoreShift:shift;
 const parsed=parseSong(text,delta,true);
 const sections=sectionsOf(cues.decorateCollection(parseSong(text,0),song&&song.lyrics===text?song._studio:null,part.cueOverride,parsed));
 const chords=[...new Set(parsed.flatMap(r=>r.anchors?.map(a=>a.chord)||(r.kind==="chordsOnly"?r.text.split(/\s+/).filter(Boolean):[])))];
 return {sections,chords,capo:selection.chosen.position,figure:song?.tone?transposeOne(song.tone,delta):""};
}
function plan(entry,songs,shift){
 return readingRows(entry,new Map((entry===demo?demoSongs:songs).map(s=>[String(s.id),s])),shift);
}
module.exports={notes,plan,project,demo};

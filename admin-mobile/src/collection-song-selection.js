/* Shared Admin collection picker; never substitute another song's musical data. */
(function(root){
"use strict";
const normalize=value=>String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function summary(song){
 if(!song)return "Canto no disponible";
 const artists=(song._artists||[]).map(a=>a.name||a.artist?.name||a.artists?.name).filter(Boolean);
 return [[...new Set(artists)].join(" · "),song.tone?"Tono "+song.tone:"Sin tono",Number(song.capo_position)>0?"Capo "+song.capo_position+(song.capo_key?" · Figuras en "+song.capo_key:""):"Sin capo"].filter(Boolean).join(" · ");
}
function matches(song,query){return normalize([song.title,summary(song)].join(" ")).includes(normalize(String(query||"").trim()));}
function replaceSong(entry,song,medley){
 if(!song?.id)throw Error("Selecciona un canto disponible.");
 if(String(entry.song_id)===String(song.id))return entry;
 const next={...entry,song_id:song.id};
 for(const key of ["capo_id","cue_override","section_index","section_title","song_title","tone","lyrics","title","shift"])delete next[key];
 if(medley)Object.assign(next,{song_title:song.title,title:song.title,tone:song.tone||"",lyrics:song.lyrics||"",shift:0});
 return next;
}
const api=Object.freeze({summary,matches,replaceSong});
if(typeof module==="object"&&module.exports)module.exports=api;else root.ShalomCollectionSongSelection=api;
})(typeof globalThis!=="undefined"?globalThis:this);

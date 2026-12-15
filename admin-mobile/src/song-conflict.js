"use strict";
const {fromServer}=require("./model");
const groups=[
 ["Identidad",["title","song_type","difficulty"]],
 ["Letra y acordes",["lyrics"]],
 ["Tonalidad y capo",["tone","capo_position","capo_key","capos"]],
 ["Artista y colaboradores",["artist_id","collaborator_ids"]],
 ["Clasificación",["category_ids","album_id"]],
 ["Enlaces",["links"]]
];
function comparison(draft,lists){
 const saved=lists.songs?.find(x=>x.id===draft.id);
 if(!saved?.updated_at||saved.updated_at===draft.expected_updated||draft.body._musical_version)return null;
 const current=fromServer("songs",saved,lists);
 const changes=groups.filter(([,fields])=>fields.some(key=>JSON.stringify(current[key]??"")!==JSON.stringify(draft.body[key]??"")));
 return {current,changes,revision:saved.updated_at};
}
function combine(draft,review,choices){
 const body={...review.current};
 for(const [name,fields] of review.changes){
  if(!["local","catalog"].includes(choices[name]))throw Error("Elige una versión para "+name);
  if(choices[name]==="local")for(const key of fields)body[key]=draft.body[key];
 }
 return {...draft,body,status:"draft",expected_updated:review.revision,error:null};
}
module.exports={comparison,combine};

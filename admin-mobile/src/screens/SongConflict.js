"use strict";
const {createElement:h,useState}=require("react");
const {View}=require("react-native");
const {txt,button,chip}=require("../components/Controls");
const {S}=require("../styles");
const {combine}=require("../song-conflict");
function describe(record,fields){
 return fields.map(key=>record[key]).flat().map(v=>v&&typeof v==="object"?v.title||v.label||v.url||v.name:v).filter(v=>v&&v!=="0").join(" · ")||"Vacío";
}
function SongConflict({draft,review,begin,refresh}){
 const [choices,update]=useState({});
 if(!review)return h(View,{style:{gap:9}},txt("Actualiza el catálogo para obtener la revisión vigente. Tu borrador sigue aquí.",S.note),button("Actualizar catálogo",refresh,"secondary"));
 const ready=review.changes.every(([key])=>!!choices[key]);
 return h(View,{style:{gap:13}},
  txt("Compara las versiones. El resultado se abrirá en el editor para que lo revises.",S.note),
  ...review.changes.map(([name,fields])=>h(View,{key:name,style:{gap:9}},
   txt(name,S.label),txt("EN ESTE TELÉFONO",S.kicker),txt(describe(draft.body,fields),S.itemTitle),
   txt("EN EL CATÁLOGO",S.kicker),txt(describe(review.current,fields),S.note),
   h(View,{style:[S.row,{flexWrap:"wrap"}]},chip("Mi versión",choices[name]==="local",()=>update({...choices,[name]:"local"})),chip("Catálogo",choices[name]==="catalog",()=>update({...choices,[name]:"catalog"}))))),
  button("Revisar en el editor",()=>begin("songs",null,combine(draft,review,choices)),null,!ready));
}
module.exports=SongConflict;

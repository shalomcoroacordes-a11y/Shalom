"use strict";
const React=require("react");
const {View,Alert}=require("react-native");
const {S}=require("../styles");
const {TITLES,displayTitle}=require("../model");
const {effective,canEdit,mapped}=require("../permissions");
const {txt,heading,button,input,itemRow}=require("../components/Controls");
const h=React.createElement;
function CatalogScreen({type,lists,search,setSearch,begin,beginVersion,access,offline,confirmRemove}){
  const [source,setSource]=React.useState(null),[name,setName]=React.useState(""),[tone,setTone]=React.useState(""),[copy,setCopy]=React.useState(true);
  const rows=(lists[type]||[]).filter(x=>displayTitle(type,x).toLowerCase().includes(search.toLowerCase()));
  return h(View,{style:{gap:13}},
   h(View,{style:S.apart},heading(TITLES[type]),type==="contact_messages"?null:button("+ Nuevo",()=>begin(type),null,!canEdit(access,type)&&!offline)),
   input("Buscar "+TITLES[type],search,setSearch),
   rows.map(r=>h(View,{key:String(r.id||r.content_key),style:S.item},
    itemRow(displayTitle(type,r),(r.tone?"Tono "+r.tone:"")+(r.song_type?" · "+r.song_type:""),()=>begin(type,r)),
    type==="songs"&&beginVersion&&(canEdit(access,type)||offline)?button("Crear versión",()=>{setSource(r);setName("");setTone(r.tone||"");setCopy(true);},"secondary"):null,
    type==="songs"&&source?.id===r.id?h(View,{style:{gap:8}},
     txt("Nuevo arreglo independiente",S.label),input("Nombre de la versión",name,setName),input("Tonalidad (D, Bb, Em)",tone,setTone),
     button(copy?"✓ Copiar letra y acordes":"Copiar letra y acordes",()=>setCopy(v=>!v),"secondary"),
     txt("Se crea un borrador nuevo. El canto original no cambia.",S.note),
     button("Continuar al editor",()=>{try{beginVersion(r,{label:name,tone,copy});setSource(null);}catch(error){Alert.alert("No se pudo crear",error.message);}},null,!name.trim()||!tone.trim()),
     button("Cancelar",()=>setSource(null),"secondary")):null,
    !!access&&effective(access,mapped(type)+".delete")?button("Eliminar",()=>confirmRemove(type,r),"danger"):null
   )),
   !rows.length&&txt("No hay registros descargados. Conéctate y pulsa Actualizar para consultar el catálogo.",S.note)
  );
 }
module.exports=CatalogScreen;

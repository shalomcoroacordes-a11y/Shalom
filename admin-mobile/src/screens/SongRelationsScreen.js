"use strict";
const React=require("react");
const {View,Alert}=require("react-native");
const {S}=require("../styles");
const {txt,button,input,wrapChips,itemRow}=require("../components/Controls");
const {KINDS,describeRelation}=require("../song-relations");
const h=React.createElement;
const norm=value=>String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function SongRelationsScreen({songId,songs,owner,service,canWrite,offline}){
 const [state,setState]=React.useState(null),[error,setError]=React.useState(""),[query,setQuery]=React.useState(""),[target,setTarget]=React.useState(null),[kind,setKind]=React.useState("version"),[label,setLabel]=React.useState(""),[notes,setNotes]=React.useState(""),[busy,setBusy]=React.useState(false);
 const alive=React.useRef(false),running=React.useRef(false);
 React.useEffect(()=>{
  alive.current=true;
  if(!offline&&service)refresh();
  return()=>{alive.current=false;};
 },[songId,owner,offline,service]);
 async function refresh(){
  if(running.current)return;
  running.current=true;setBusy(true);setError("");
  try{const result=await service.read(owner,songId);if(alive.current){setState(result);if(!result.typed)setKind("version");}}
  catch(e){if(alive.current){setState(null);setError(e.message);}}
  finally{running.current=false;if(alive.current)setBusy(false);}
 }
 async function change(action){
  if(running.current||!canWrite||offline||!state)return;
  running.current=true;setBusy(true);setError("");
  try{await action();if(alive.current){setTarget(null);setQuery("");setLabel("");setNotes("");setState(await service.read(owner,songId));}}
  catch(e){if(alive.current)setError(e.message);}
  finally{running.current=false;if(alive.current)setBusy(false);}
 }
 const rows=state?.rows||[],byId=new Map(songs.map(song=>[String(song.id),song]));
 const linked=new Set(rows.flatMap(row=>[row.parent_song_id,row.version_song_id]));
 const results=query.trim().length>=2?songs.filter(song=>String(song.id)!==String(songId)&&!linked.has(song.id)&&norm([song.title,song.tone].join(" ")).includes(norm(query.trim()))).slice(0,12):[];
 return h(View,{style:{gap:10}},
  txt("Versiones y cantos relacionados",S.section),
  txt("Solo las versiones de la misma obra se agrupan. Los cantos relacionados conservan su título independiente.",S.note),
  offline?txt("Conéctate para consultar y editar las relaciones.",S.note):null,
  error?txt(error,S.error):null,
  !offline?button(busy?"Consultando…":"Actualizar relaciones",refresh,"secondary",busy):null,
  ...rows.map(row=>{const other=byId.get(row.parent_song_id===songId?row.version_song_id:row.parent_song_id);return h(View,{key:row.id,style:{gap:4}},txt(other?.title||"Canto no descargado",S.itemTitle),txt([describeRelation(row,songId),row.label,other?.tone?"Tono "+other.tone:"",Number(other?.capo_position)>0?"Capo "+other.capo_position:"Sin capo"].filter(Boolean).join(" · "),S.note),row.notes?txt(row.notes,S.note):null,canWrite&&!offline?button("Quitar relación",()=>Alert.alert("Quitar relación","Los dos cantos se conservan.",[{text:"Cancelar"},{text:"Quitar",style:"destructive",onPress:()=>change(()=>service.remove(owner,songId,row.id))}]),"secondary",busy):null);}),
  state&&!rows.length?txt("No hay relaciones registradas.",S.note):null,
  state&&canWrite&&!offline?h(View,{style:{gap:9}},
   txt("Vincular canto existente",S.kicker),
   wrapChips(state.typed?KINDS:KINDS.slice(0,1),kind,setKind),
   !state.typed?txt("El servidor todavía no admite cantos relacionados ni fragmentos.",S.note):null,
   kind==="contains_fragment"?txt("El canto seleccionado contiene parte del canto que estás editando.",S.note):null,
   input("Buscar canto",query,value=>{setQuery(value);setTarget(null)}),
   ...results.map(song=>itemRow(song.title,"Tono "+(song.tone||"—"),()=>setTarget(song),target?.id===song.id?"✓":"›")),
   target?txt("Seleccionado: "+target.title,S.note):null,
   input("Nombre o etiqueta de relación",label,setLabel),
   input("Notas (opcional)",notes,setNotes),
   button("Agregar relación",()=>change(()=>service.add(owner,songId,String(target.id),kind,label,notes)),null,busy||!target)):null);
}
module.exports=SongRelationsScreen;

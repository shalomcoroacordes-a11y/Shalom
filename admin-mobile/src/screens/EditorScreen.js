"use strict";
const React=require("react");
const {View}=require("react-native");
const {S}=require("../styles");
const {TITLES,FIELDS}=require("../model");
const {canPublish}=require("../permissions");
const ScorePreview=require("../components/ScorePreview");
const {txt,button,wrapChips}=require("../components/Controls");
const {Field}=require("../components/EditorFields");
const StudioHistory=require("./StudioHistory");
const SongRelationsScreen=require("./SongRelationsScreen");
const h=React.createElement;
function EditorScreen({preview,form,selectedType,section,update,adminBack,setSection,lists,localId,editing,studioStatus,openStudio,openLyricCues,listStudioHistory,chooseStudioHistory,historyOwner,editorSaving,saveDraft,access,offline,relationService}){
  if(!form)return null;
  const specs=FIELDS[selectedType]||[];
  const song=selectedType==="songs";
  const available= song && section==="Datos"?specs.filter(x=>!["lyrics","links","capos","collaborator_ids"].includes(x[0])):
    song&&section==="Colaboradores"?specs.filter(x=>x[0]==="collaborator_ids"):
    song&&section==="Letra"?specs.filter(x=>x[0]==="lyrics"):
    song&&section==="Capos"?specs.filter(x=>x[0]==="capos"):
    song&&section==="Enlaces"?specs.filter(x=>x[0]==="links"):song?[]:specs;
  const lyricPublication=studioStatus?.arrangement?.k==="lyrics",musicalArrangement=(studioStatus?.draft||studioStatus?.arrangement),hasMusic=!!musicalArrangement&&musicalArrangement.k!=="lyrics";
  return h(View,{style:{gap:14}},
   h(View,{style:S.apart},h(View,null,txt("Editar "+(TITLES[selectedType]||selectedType),S.kicker),txt(form.title||form.name||"Nuevo contenido",S.section)),button("Volver",adminBack,"secondary")),
   song?wrapChips(["Datos","Colaboradores","Letra","Capos","Enlaces",...(editing?.expected?["Versiones"]:[]),"Vista previa"].map(x=>[x,x]),section,setSection):null,
   section==="Versiones"&&song&&editing?.expected?h(SongRelationsScreen,{key:JSON.stringify([historyOwner,editing.id,offline]),songId:editing.id,songs:lists.songs||[],owner:historyOwner,service:relationService,canWrite:canPublish(access,"songs"),offline}):section==="Vista previa"&&song?h(View,{style:S.preview},
    txt(form.title||"Canto sin título",S.section),
    txt("TONO "+(form.tone||"—")+" · CAPO "+(form.capo_position||0),S.caption),
    h(ScorePreview,{value:form.lyrics,embedded:true})
   ):h(View,{style:{gap:12}},available.map(spec=>h(Field,{key:spec[0],spec,form,onChange:update,lists,createId:localId,onOpenCues:openLyricCues}))),
   song&&editing?.expected?h(View,{style:{gap:6}},txt("SHALOM Studio",S.kicker),txt(studioStatus?.id!==editing.id?"Consultando acompañamiento…":studioStatus.error?"No se pudo consultar el estado":studioStatus.draft?(studioStatus.arrangement?"Borrador local · hay una versión publicada":"Borrador local · todavía no publicado"):studioStatus.arrangement?(lyricPublication?(studioStatus.checked?"✓ Indicaciones publicadas · sin acompañamiento":"Indicaciones guardadas en caché · sin conexión"):(studioStatus.checked?"✓ Acompañamiento publicado":"Acompañamiento guardado en caché · sin conexión")):(studioStatus.checked?"Sin acompañamiento publicado":"Sin información local · sin conexión"),S.note),button(studioStatus?.id===editing.id&&hasMusic?"Abrir acompañamiento de guitarra":"Configurar acompañamiento de guitarra",openStudio,"secondary")):null,
   song&&editing?.expected&&!offline&&canPublish(access,"songs")?h(StudioHistory,{key:JSON.stringify([historyOwner,editing.id,editing.expected]),revision:editing.expected,onList:listStudioHistory,onChoose:chooseStudioHistory}):null,
   song&&form._musical_version?txt("Versión: "+form._musical_version.label+" · Borrador independiente. Se publica únicamente con su vínculo confirmado; si el servidor no está preparado, el borrador se conserva.",S.note):null,
   h(View,{style:S.divider}),
   h(View,{style:{gap:9}},button(editorSaving?"Guardando…":"Guardar borrador local",()=>saveDraft(false),"secondary",editorSaving),
    button(preview?"Aplicar en la práctica":"Enviar a publicación",()=>saveDraft(true),null,editorSaving||(!canPublish(access,selectedType)&&!offline))),
   txt(preview?"La práctica no modifica el catálogo público.":"Sin internet se guarda localmente. La publicación se confirma solo después de verificar sesión y permisos en Supabase.",S.note)
  );
 }
module.exports=EditorScreen;

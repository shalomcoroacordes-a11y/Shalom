"use strict";
const React=require("react");
const {View}=require("react-native");
const {S}=require("../styles");
const {txt,button}=require("../components/Controls");
const h=React.createElement;
function HomeScreen({onPending,onUnclassified,preview,lists,drafts,begin,onRepertoires,busy,refresh,offline,session,access,logout}){
  const tagged=new Set((lists.song_categories||[]).map(x=>x.song_id));
  const missing=(lists.songs||[]).filter(song=>!tagged.has(song.id)&&!song.category_id);
  const count=status=>drafts.filter(d=>d.status===status).length;
  return h(View,{style:{gap:15}},
   txt(preview?"PRUEBA LOCAL    /    0.2.0":"ADMINISTRACIÓN",S.kicker),txt("Tu cancionero",S.title),
   txt(preview?"Edita los ejemplos con libertad. Todo se guarda en este teléfono.":"Prepara el repertorio y revisa los cambios pendientes.",S.subtitle),
   h(View,{style:S.row},...[["Cantos",(lists.songs||[]).length],["Artistas",(lists.artists||[]).length],["Pendientes",drafts.length]].map(([label,value])=>h(View,{key:label,style:S.metric},txt(value,S.metricNumber),txt(label,S.caption)))),
   h(View,{style:S.card},txt("Por revisar",S.section),
    txt(count("draft")+" borradores   ·   "+count("queued")+" en cola   ·   "+count("error")+" errores",S.note),
    button(count("conflict")?"Comparar conflictos  ·  "+count("conflict"):"Ver pendientes",onPending),
    missing.length?button("Sin categoría  ·  "+missing.length,()=>onUnclassified(missing),"secondary"):null),
   h(View,{style:S.card},txt("Captura rápida",S.section),txt("Guarda un título o una frase sin conexión. Completa la letra antes de enviar.",S.note),button("+ Crear canto",()=>begin("songs"))),
   h(View,{style:S.card},txt("Misa y repertorios",S.section),txt("Prepara las celebraciones y ensayos de SHALOM.",S.note),button("Administrar repertorios",onRepertoires,"secondary")),
   !preview&&button(busy?"Actualizando...":"↻ Actualizar y sincronizar",refresh,"secondary",busy||offline),
   txt("Sesión: "+(session?.email||"")+(access?.owner?" · Superadministrador":""),S.note),
   button(preview?"Salir de la práctica":"Cerrar sesión",logout,"secondary")
  );
 }
module.exports=HomeScreen;

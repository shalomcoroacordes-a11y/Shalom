"use strict";
const React=require("react");
const {View,Alert}=require("react-native");
const {S,C}=require("../styles");
const {TITLES,displayTitle}=require("../model");
const {txt,heading,button}=require("../components/Controls");
const h=React.createElement;
const STATUS_LABELS={draft:"Borrador",queued:"En cola",error:"Error de envío",conflict:"Conflicto"};
function PendingScreen({preview,renderComparison,busy,offline,sendQueue,drafts,begin,onTransition,onDelete}){
  return h(View,{style:{gap:14}},heading("Guardados en este teléfono"),
   txt(preview?"Los cambios de la práctica solo afectan tu catálogo de ejemplo.":"Los borradores no salen de tu dispositivo hasta que pulses Enviar a publicación. La cola se reintenta con internet.",S.subtitle),
   button(busy?"Sincronizando...":"Sincronizar pendientes",sendQueue,null,busy||offline),
   drafts.map(d=>h(View,{key:d.id,style:S.card},
    h(View,{style:{gap:5}},txt(displayTitle(d.type,d.body),S.itemTitle),txt(STATUS_LABELS[d.status]||"Pendiente",{color:d.status==="conflict"||d.status==="error"?C.danger:C.green,fontSize:11,fontWeight:"800"})),
    txt(TITLES[d.type]||d.type,S.itemSub),d.error?txt(d.error,S.error):null,
    d.status==="conflict"&&d.type==="songs"&&renderComparison?renderComparison(d):null,
    h(View,{style:[S.row,{flexWrap:"wrap"}]},
     d.status!=="conflict"||d.type!=="songs"?button("Editar",()=>begin(d.type,null,d),"secondary"):null,
     d.status!=="conflict"&&button(d.status==="queued"?"Volver a borrador":"Enviar",()=>onTransition(d),"secondary",false),
     button("Borrar",()=>Alert.alert("Eliminar borrador local","No podrás recuperar los cambios sin publicar.",[
      {text:"Cancelar"},{text:"Eliminar",style:"destructive",onPress:()=>onDelete(d)}
     ]),"danger")))),
   !drafts.length&&txt("No hay borradores pendientes.",S.note)
  );
 }
module.exports=PendingScreen;

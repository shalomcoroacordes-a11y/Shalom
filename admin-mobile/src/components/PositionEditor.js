"use strict";
const React=require("react");
const {View,Text,Pressable}=require("react-native");
const {S,C}=require("../styles");
const ScorePreview=require("./ScorePreview");
const {applyPosition,describePosition}=require("../position-edit");
const h=React.createElement;
function action(label,onPress){return h(Pressable,{style:S.lyricTool,onPress,accessibilityRole:"button"},h(Text,{style:{color:C.text,fontWeight:"700",fontSize:12}},label));}
function PositionEditor({value,font,fitWidth,viewRevision,onZoom,onChange}){
 const [pending,setPending]=React.useState(null),[error,setError]=React.useState("");
 const [undo,setUndo]=React.useState(null);
 const [selection,setSelection]=React.useState(null),[ready,setReady]=React.useState(false),[attempt,setAttempt]=React.useState(0);
 React.useEffect(()=>{if(ready)return;const timeout=setTimeout(()=>{setReady("timeout");setError("No se conectaron los controles del editor. Pulsa Reintentar.");},4500);return()=>clearTimeout(timeout);},[ready,attempt]);
 const active=pending?.before===value?pending:null;
 const chosen=selection?.source===value?selection:null;
 function propose(message){
  if(active)return;
  try{
   const next=applyPosition(value,message);setError("");
   if(next!==value)setPending({before:value,next,target:describePosition(value,message)});
  }catch(e){setError(e.message);}
 }
 function confirm(){
  if(!active)return;
  setUndo({before:active.before,after:active.next});
  setPending(null);setSelection(null);onChange(active.next);
 }
 function revert(){if(undo?.after===value){onChange(undo.before);setUndo(null);setPending(null);}}
 return h(View,{style:{flex:1,gap:8}},
  h(Text,{style:S.note},active?active.target+" · Comprueba antes de confirmar.":"Toca un acorde y luego la letra, o deslízalo. También puedes colocarlo después de la frase."),
  h(ScorePreview,{key:attempt,value:active?.next??value,font,fitWidth,viewRevision,onZoom,onPosition:active?undefined:propose,onSelection:message=>setSelection({...message,source:value}),onReady:available=>{setReady(available?true:"timeout");setError(available?"":"No se pudo conectar el lector proporcional. Pulsa Reintentar.");}}),
  !active&&chosen?h(View,{style:{flexDirection:"row",alignItems:"center",gap:8,justifyContent:"space-between"}},h(Text,{style:S.note},"Acorde: "+chosen.chord+" · "+describePosition(value,chosen)),action("←",()=>propose({...chosen,type:"chord-position",position:Math.max(0,chosen.position-1)})),action("→",()=>propose({...chosen,type:"chord-position",position:chosen.position+1}))):null,
  !ready&&!active?h(Text,{style:S.note},"Preparando controles del editor visual…"):null,
  error?h(Text,{style:S.error},error):null,
  ready==="timeout"&&!active?action("Reintentar",()=>{setSelection(null);setReady(false);setError("");setAttempt(n=>n+1);}):null,
  h(View,{style:{flexDirection:"row",gap:8,justifyContent:"space-between"}},
   active?action("Cancelar",()=>setPending(null)):undo?.after===value?action("Deshacer",revert):null,
   active?action("Confirmar posición",confirm):null));
}
module.exports=PositionEditor;

"use strict";
const React=require("react");
const {View,Text,Pressable,TextInput}=require("react-native");
const {S,C}=require("../styles");
const ScorePreview=require("./ScorePreview");
const {sourceRows,applyPosition,editChord,describePosition}=require("../position-edit");
const notation=require("../chord-notation");
const {pastedRows,applyPastedPositions}=require("../pasted-score");
const h=React.createElement;
function action(label,onPress,{selected=false,disabled=false}={}){return h(Pressable,{key:label,style:[S.lyricTool,selected?{borderColor:C.text}:null,disabled?{opacity:.45}:null],onPress,disabled,accessibilityRole:"button",accessibilityState:{selected,disabled}},h(Text,{style:{color:C.text,fontWeight:"700",fontSize:12}},label));}
function PositionEditor({value,font,fitWidth,viewRevision,onZoom,onChange,embedded=false,musicalKey="",notationMode="en",onNotationChange}){
 const [pending,setPending]=React.useState(null),[error,setError]=React.useState("");
 const [undo,setUndo]=React.useState(null),[symbol,setSymbol]=React.useState("");
 const [selection,setSelection]=React.useState(null),[ready,setReady]=React.useState(false),[attempt,setAttempt]=React.useState(0);
 React.useEffect(()=>{if(ready)return;const timeout=setTimeout(()=>{setReady("timeout");setError("No se conectaron los controles del editor. Pulsa Reintentar.");},7000);return()=>clearTimeout(timeout);},[ready,attempt]);
 const [pasteRequest,setPasteRequest]=React.useState(null);
 const pasteSequence=React.useRef(0);
 React.useEffect(()=>{
  if(!pasteRequest||pasteRequest.before!==value)return;
  const timer=setTimeout(()=>{setPasteRequest(null);setError("No se pudo medir el texto. Vuelve a intentar.");},3500);
  return()=>clearTimeout(timer);
 },[pasteRequest,value]);
 const active=pending?.before===value?pending:null;
 const chosen=selection?.source===value?selection:null;
 const isChord=chosen?.type==="chord-selected";
 const hasKey=notation.hasKey(musicalKey),mode=notationMode==="roman"&&!hasKey?"en":notationMode;
 function switchMode(next){if(active||next===mode||next==="roman"&&!hasKey)return;setSelection(null);setSymbol("");setError("");setReady(false);onNotationChange?.(next);}
 React.useEffect(()=>{setSelection(null);setSymbol("");},[mode,musicalKey]);
 function select(message){setReady(true);setSelection({...message,source:value});setSymbol(message.chord||"");setError("");}
 function propose(message){
  if(active)return;
  try{
   if(["add","replace"].includes(message.type)){const original=message.type==="replace"?sourceRows(value)[message.row]?.row.anchors?.[message.anchor]?.chord:null;message={...message,chord:notation.editSymbol(message.chord,mode,musicalKey,original)};}
   const next=message.type==="chord-position"?applyPosition(value,message):editChord(value,message);setError("");
   if(next!==value)setPending({before:value,next,target:describePosition(value,message)});
  }catch(e){setError(e.message);}
 }
 function reviewPaste(){
  if(active||pasteRequest?.before===value)return;
  const rows=pastedRows(value);
  if(!rows.length){setError("No encontré líneas de acordes pegados para alinear.");return;}
  setError("");setPasteRequest({id:++pasteSequence.current,before:value,rows});
 }
 function receivePaste(message){
  if(!pasteRequest||message.id!==pasteRequest.id||pasteRequest.before!==value)return;
  setPasteRequest(null);
  try{
   const next=applyPastedPositions(value,pasteRequest.rows,message.positions);
   if(next===value){setError("No encontré posiciones que ajustar.");return;}
   setSelection(null);
   setPending({before:value,next,target:"Alineación de texto pegado"});
  }catch(e){setError(e.message);}
 }
 function confirm(){
  if(!active)return;
  setUndo({before:active.before,after:active.next});
  setPending(null);setSelection(null);onChange(active.next);
 }
 function revert(){if(undo?.after===value){onChange(undo.before);setUndo(null);setPending(null);}}
 return h(View,{style:{...(embedded?{}:{flex:1}),gap:8}},
  h(Text,{style:S.note},active?active.target+" · Comprueba antes de confirmar.":"Toca una letra para agregar un acorde. Selecciona uno existente para cambiarlo, moverlo o eliminarlo."),
  h(View,{style:{flexDirection:"row",flexWrap:"wrap",gap:7}},...[["en","Inglés"],["es","Español"],["roman","Romano"]].map(([id,label])=>action(label,()=>switchMode(id),{selected:mode===id,disabled:!!active||id==="roman"&&!hasKey}))),
  mode==="roman"||!hasKey?h(Text,{style:S.note},hasKey?"Grados respecto al tono original "+musicalKey+" (escala mayor de referencia). / indica el bajo.":"Indica el tono original para usar grados romanos."):null,
  !active?action(pasteRequest?.before===value?"Midiendo texto…":"Alinear texto pegado",reviewPaste,{disabled:pasteRequest?.before===value||ready!==true}):null,
  h(ScorePreview,{pasteRequest:pasteRequest?.before===value?pasteRequest:null,onPastedPositions:receivePaste,key:attempt,value:active?.next??value,font,fitWidth,viewRevision,onZoom,embedded,notationMode:mode,musicalKey,onPosition:active?undefined:propose,onSelection:select,onReady:available=>{setReady(available?true:"timeout");setError(available?"":"No se pudo conectar el lector proporcional. Pulsa Reintentar.");}}),
  !active&&chosen?h(View,{style:{gap:7}},
   h(Text,{style:S.note},(isChord?"Acorde: "+chosen.chord+" · ":"")+describePosition(value,chosen)),
   h(TextInput,{value:symbol,onChangeText:setSymbol,placeholder:mode==="es"?"Ej. Mim, Sib, Sol/Si":mode==="roman"?"Ej. ii, V7, vi":"Ej. Em, Bb, G/B",placeholderTextColor:C.muted,autoCorrect:false,autoCapitalize:"none",style:S.input,accessibilityLabel:"Nombre del acorde"}),
   h(View,{style:{flexDirection:"row",flexWrap:"wrap",gap:8}},
    action("＋ Acorde",()=>propose({...chosen,type:"add",chord:symbol.trim()})),
    isChord?action("Cambiar",()=>propose({...chosen,type:"replace",chord:symbol.trim()})):null,
    isChord?action("Eliminar",()=>propose({...chosen,type:"remove"})):null,
    isChord?action("←",()=>propose({...chosen,type:"chord-position",position:Math.max(0,chosen.position-1)})):null,
    isChord?action("→",()=>propose({...chosen,type:"chord-position",position:chosen.position+1})):null,
    action("Seleccionar letra",()=>{setSelection(null);setSymbol("");setAttempt(n=>n+1);setReady(false);}))):null,
  !ready&&!active?h(Text,{style:S.note},"Preparando controles del editor visual…"):null,
  error?h(Text,{style:S.error},error):null,
  ready==="timeout"&&!active?action("Reintentar",()=>{setSelection(null);setReady(false);setError("");setAttempt(n=>n+1);}):null,
  h(View,{style:{flexDirection:"row",gap:8,justifyContent:"space-between"}},
   active?action("Cancelar",()=>{setPending(null);setSelection(null);setSymbol("");}):undo?.after===value?action("Deshacer",revert):null,
   active?action("Confirmar posición",confirm):null));
}
module.exports=PositionEditor;

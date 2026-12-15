"use strict";
const {createElement:h,useState,useEffect,useRef}=require("react");
const {View,Text,Pressable,ScrollView,Modal,AppState}=require("react-native");
const {SafeAreaView}=require("react-native-safe-area-context");
const AlignedScore=require("./aligned-score-ui");
const {visibleShapes}=require("./guitar-diagram");
const {notes,project,plan,demo}=require("./rehearsal");
const {preparation}=require("./collection-exchange");
const C=require("./palette");
const mint="#7EE2B2",panel="#1D2C2B";
const txt=(s,size=14,color=C.text,weight="500")=>h(Text,{style:{color,fontSize:size,fontWeight:weight,flexShrink:1}},s);
const row={flexDirection:"row",alignItems:"center",gap:8,flexWrap:"wrap"};
function btn(s,onPress,active=false,disabled=false){
 return h(Pressable,{key:s,accessibilityRole:"button",accessibilityLabel:s,accessibilityState:{selected:active,disabled},disabled,onPress,style:{paddingHorizontal:13,minHeight:43,justifyContent:"center",borderRadius:12,backgroundColor:active?mint:C.panel,opacity:disabled?.45:1}},txt(s,13,active?"#0B3023":C.text,"700"));
}
function Pulse(){
 const [bpm,setBpm]=useState(90),[beats,setBeats]=useState(4),[running,start]=useState(false),[beat,setBeat]=useState(0);
 useEffect(()=>{
  if(!running)return;
  const epoch=Date.now(),tick=60000/bpm;
  const timer=setInterval(()=>setBeat(Math.floor((Date.now()-epoch)/tick)%beats),28);
  const listener=AppState.addEventListener("change",state=>{if(state!=="active")start(false)});
  return ()=>{clearInterval(timer);listener.remove()};
 },[running,bpm,beats]);
 return h(View,{style:{gap:10}},txt("Pulso visual  ·  "+bpm+" BPM",15,mint),
  h(View,{style:row},...Array.from({length:beats},(_,i)=>h(View,{key:i,style:{height:12,borderRadius:6,flex:1,backgroundColor:running&&beat===i?mint:"#385049"}}))),
  h(View,{style:row},btn("−5",()=>setBpm(Math.max(40,bpm-5))),btn(running?"Pausa":"Iniciar",()=>start(!running),true),btn("+5",()=>setBpm(Math.min(220,bpm+5))),btn(beats+" tiempos",()=>setBeats(beats===4?6:beats===6?2:beats+1))));
}
function Keyboard({symbol}){
 const n=notes(symbol);
 if(!n)return txt("Acorde sin diagrama disponible",13,C.muted);
 return h(View,{style:{gap:8}},txt(symbol+"   ·   "+n.description+"   /   Bajo "+n.bassName,14,mint),
  h(View,{style:{height:88,flexDirection:"row"}},...[0,2,4,5,7,9,11].map(i=>h(View,{key:i,style:{flex:1,marginHorizontal:1,backgroundColor:n.keys.includes(i)?mint:"#E7EEEE",borderRadius:4}})),
   ...[[1,1],[3,2],[6,4],[8,5],[10,6]].map(([i,x])=>h(View,{key:i,style:{position:"absolute",left:(100*x/7-4)+"%",width:"8%",height:55,backgroundColor:n.keys.includes(i)?"#14AD7C":"#14201F",borderRadius:3}}))));
}
function Rehearsal({entry,songs,onClose,onRemember,initial}){
 const [index,choose]=useState(Math.max(0,entry.parts.findIndex(p=>p.id===initial?.partId)));
 const [mode,setMode]=useState(initial?.mode||"Voz"),[shift,transpose]=useState(initial?.shift||0),[size,zoom]=useState(18);
 const [section,setSection]=useState(initial?.section??-1),[selected,select]=useState(null);
 const scroller=useRef(null);
 const rows=plan(entry,songs,shift),current=rows[index],next=rows[index+1];
 const music=project(current,mode),at=section>=music.sections.length?-1:section;
 const lines=(at<0?music.sections:[music.sections[at]]).flatMap(s=>s.rows);
 const shapes=visibleShapes(lines,lines);
 const voice=mode==="Voz"||mode==="Percusión";
 useEffect(()=>{scroller.current?.scrollTo({y:0,animated:false});select(null)},[index,section,mode,shift]);
 useEffect(()=>{onRemember?.({entryId:entry.id,partId:current.part.id,shift,section:at,mode})},[index,at,shift,mode]);
 function move(i){choose(i);setSection(-1)}
 return h(Modal,{visible:true,onRequestClose:onClose,animationType:"slide"},
  h(SafeAreaView,{style:{flex:1,backgroundColor:C.bg,paddingHorizontal:17,paddingVertical:8,gap:10}},
   h(View,{style:{...row,justifyContent:"space-between"}},txt((index+1)+" / "+rows.length+"    "+(current.part.moment||entry.title),14,mint,"700"),btn("Cerrar",onClose)),
   h(ScrollView,{ref:scroller,contentContainerStyle:{gap:14,paddingBottom:22}},
    txt(current.song?.title||current.part.fragmentTitle||"Canto pendiente",24,C.text,"700"),
    txt([current.tone?"Tono "+current.tone:"Tono sin definir",mode==="Guitarra"&&music.capo?"Capo "+music.capo+" · Figuras en "+music.figure:null,current.part.notes].filter(Boolean).join("  ·  "),14,C.muted),
    h(View,{style:row},...["Voz","Guitarra","Teclado","Bajo","Percusión"].map(s=>btn(s,()=>setMode(s),s===mode))),
    h(View,{style:row},btn("T−",()=>transpose(shift-1),false,shift<=-11),btn(shift?((shift>0?"+":"")+shift):"Original",()=>transpose(0)),btn("T+",()=>transpose(shift+1),false,shift>=11),btn("A−",()=>zoom(Math.max(13,size-1))),btn("A+",()=>zoom(Math.min(32,size+1)))),
    mode==="Percusión"?h(Pulse):null,
    mode==="Guitarra"?txt("Toca un acorde para ver la posición.",13,C.muted):null,
    mode==="Teclado"&&music.chords.length?h(View,{style:{gap:10}},h(View,{style:row},...music.chords.map(s=>btn(s,()=>select(s),s===(selected||music.chords[0])))),h(Keyboard,{symbol:selected||music.chords[0]})):null,
    mode==="Bajo"?txt(music.chords.map(s=>s+" · "+(notes(s)?.bassName||"—")).join("     "),15,mint):null,
    music.sections.length>1?h(View,{style:row},btn("Todo",()=>setSection(-1),at<0),...music.sections.map((s,i)=>btn((i+1)+" "+s.title,()=>setSection(i),at===i))):null,
    voice?h(View,{style:{gap:10}},...lines.map((l,i)=>h(Text,{key:i,style:{color:l.kind==="section"?mint:C.text,fontSize:l.kind==="section"?15:size,lineHeight:size*1.45,fontWeight:l.kind==="section"?"700":"400"}},l.kind==="chordsOnly"?"":l.lyricLine??l.text??""))):
    h(AlignedScore,{rows:lines,fontSize:size,onFontSizeChange:zoom,chordDiagrams:mode==="Guitarra"?{shapes,capo:music.capo}:null})),
   txt(next?"Sigue · "+[next.part.moment,next.song?.title||next.part.fragmentTitle,next.tone].filter(Boolean).join(" / "):"Último canto  ·  "+entry.title,13,mint),
   h(View,{style:{...row,justifyContent:"space-between"}},btn("‹ Anterior",()=>move(index-1),false,index===0),btn(next?"Siguiente canto ›":"Terminar",next?()=>move(index+1):onClose,true))));
}
function RehearsalHome({personal,songs,onStart,onReceive}){
 const pinned=personal.collections.flatMap(f=>f.entries).find(x=>x.pinned&&x.parts.length);
 const entry=pinned||demo,check=pinned?preparation(entry,songs):null;
 return h(View,{style:{backgroundColor:panel,borderRadius:18,padding:16,gap:9}},
  txt(pinned?"FIJADO EN INICIO":"ENSAYO GUIADO   ·   0.5.0",11,mint,"700"),txt(entry.title,22,C.text,"700"),
  txt(pinned?entry.parts.length+" cantos · "+(check.ready?"Lista sin conexión":"Revisar pendientes"): "Prueba las cinco vistas con tres cantos de ejemplo.",13,"#BBCFC9"),
  h(View,{style:row},btn("Interpretar",()=>onStart(entry),true),btn("Recibir código",onReceive)));
}
module.exports={Rehearsal,RehearsalHome};

"use strict";
const {createElement:h,useState,useRef}=require("react");
const {Modal,Pressable,ScrollView,StyleSheet,Text,View}=require("react-native");
const {STRINGS,FINGERS,diagramFor,diagramTitle,windowPosition}=require("./guitar-diagram");
const mint="#A6E7BD",panel="#222C26",muted="#B9C9BF";
const fretGap=16;
function Fretboard({shape,width}){
 const spaces=Math.max(3,Math.max(...shape.frets)-shape.firstFret+1);
 const x0=40,right=width-8,w=right-x0,cell=w/spaces;
 const yy=i=>26+(5-i)*fretGap;
 const marks=[];
 const place=(key,x,y,body,style)=>h(View,{key,style:[S.mark,{left:x-9,top:y-8},style]},h(Text,{style:style===S.dot?S.digit:S.small},body));
 for(let j=0;j<spaces;j++){
  const fret=shape.firstFret+j;
  if(shape.frets.includes(fret))marks.push(h(View,{key:"wash"+j,style:[S.wash,{left:x0+j*cell,width:cell}]}));
  marks.push(place("fret"+j,x0+(j+.5)*cell,9,String(fret)));
 }
 for(let j=0;j<=spaces;j++)marks.push(h(View,{key:"v"+j,style:[S.vertical,{left:x0+j*cell,width:j===0&&shape.firstFret===1?3:1}]}));
 for(let i=0;i<6;i++)marks.push(h(View,{key:"h"+i,style:[S.string,{left:x0,top:yy(i),width:w,height:1+i*.15}]}));
 if(shape.barre){
  const {first,last,fret}=shape.barre;
  marks.push(h(View,{key:"barre",style:[S.barre,{left:x0+(fret-shape.firstFret+.5)*cell-4,top:yy(last)-3,height:yy(first)-yy(last)+6}]}));
 }
 for(let i=0;i<6;i++){
  const fret=shape.frets[i];
  marks.push(place("name"+i,8,yy(i),STRINGS[i]));
  if(fret<=0)marks.push(place("open"+i,26,yy(i),fret<0?"×":"○"));
  else marks.push(place("pos"+i,x0+(fret-shape.firstFret+.5)*cell,yy(i),String(shape.fingers[i]),S.dot));
 }
 return h(View,{accessible:false,importantForAccessibility:"no-hide-descendants",style:{height:116,width}},...marks);
}
function GuitarDiagram({selection,onClose}){
 const root=useRef(null);
 const [bounds,setBounds]=useState(null);
 const [height,setHeight]=useState(0);
 const [expanded,setExpanded]=useState(false);
 const width=Math.max(0,Math.min(330,(bounds?.width||0)-16));
 const shape=diagramFor(selection.symbol);
 const title=diagramTitle(selection.symbol);
 const anchor={...selection.anchor,x:selection.anchor.x-(bounds?.x||0),y:selection.anchor.y-(bounds?.y||0)};
 const isVisible=!!bounds&&width>100&&height>0;
 const position=isVisible?windowPosition(anchor,width,height,bounds.width,bounds.height):{left:8,top:8,arrow:20,below:true};
 const maxHeight=bounds?bounds.height-20:300;
 const instructions=shape?.fingers.flatMap((finger,i)=>finger?[{finger,i,fret:shape.frets[i]}]:[])
  .sort((a,b)=>a.finger-b.finger||a.i-b.i)||[];
 const stringName=i=>STRINGS[i]==="e"?"Mi aguda":STRINGS[i]==="E"?"Mi grave":STRINGS[i];
 const accessibleSummary=shape?STRINGS.map((_,i)=>stringName(i)+": "+(shape.frets[i]<0?"no tocar":shape.frets[i]===0?"al aire":FINGERS[shape.fingers[i]]+", traste "+shape.frets[i])).join(". "):"No hay digitación disponible.";
 return h(Modal,{visible:true,transparent:true,animationType:"none",onRequestClose:onClose},
  h(View,{ref:root,collapsable:false,style:S.root,onLayout:event=>{
   const {width,height}=event.nativeEvent.layout;
   root.current?.measureInWindow((x,y)=>setBounds({x,y,width,height}));
  }},
   h(Pressable,{style:StyleSheet.absoluteFill,onPress:onClose,accessible:false,importantForAccessibility:"no"}),
   width>100?h(View,{accessibilityViewIsModal:true,style:[S.card,{width,left:position.left,top:position.top,opacity:isVisible?1:0}],onLayout:e=>setHeight(e.nativeEvent.layout.height)},
    h(View,{pointerEvents:"none",style:[S.point,{left:position.arrow-5,[position.below?"top":"bottom"]:-5}]}),
    h(ScrollView,{style:{maxHeight},bounces:false,keyboardShouldPersistTaps:"handled",contentContainerStyle:S.body},
     h(View,{style:S.header},
      h(Text,{accessibilityRole:"header",style:S.label,numberOfLines:1},selection.label),
      h(Text,{style:S.name},title),
      h(Pressable,{onPress:onClose,accessibilityRole:"button",accessibilityLabel:"Cerrar digitación",style:S.close},h(Text,{style:S.closeText},"×"))),
     selection.capo>0?h(Text,{style:S.capo},"Capo "+selection.capo+" · trastes desde el capo"):null,
     shape?h(View,null,
      h(View,{accessible:true,accessibilityLabel:accessibleSummary},h(Fretboard,{shape,width:width-28})),
      h(Text,{style:S.legend},"○ Al aire    × No tocar"),
      h(Pressable,{style:S.details,accessibilityRole:"button",accessibilityState:{expanded},onPress:()=>setExpanded(v=>!v)},
       h(Text,{style:S.detailsLabel},"Cómo poner los dedos"),h(Text,{style:S.chevron},expanded?"⌃":"⌄")),
      expanded?h(View,{style:S.instructions},
       shape.barre?h(Text,{style:S.instruction},"Índice: cejilla en el traste "+shape.barre.fret+"."):null,
       ...instructions.filter(p=>!shape.barre||p.finger!==1).map(p=>h(Text,{key:p.i,style:S.instruction},p.finger+" "+FINGERS[p.finger]+": "+stringName(p.i)+" · traste "+p.fret))):null
     ):h(Text,{style:S.instruction},"Aún no tenemos una digitación para este acorde.")
    )):null));
}
const S=StyleSheet.create({
 root:{flex:1},
 card:{position:"absolute",backgroundColor:panel,borderRadius:18,borderWidth:1,borderColor:"#3D5546",elevation:8},
 point:{position:"absolute",width:10,height:10,backgroundColor:panel,transform:[{rotate:"45deg"}]},
 body:{paddingHorizontal:14,paddingBottom:10},
 header:{flexDirection:"row",alignItems:"center",gap:9,minHeight:44},
 label:{color:"#F3F5F7",fontSize:21,fontWeight:"800",flexShrink:1},
 name:{color:muted,fontSize:14,flex:1},
 close:{minWidth:44,minHeight:44,alignItems:"center",justifyContent:"center",marginRight:-9},
 closeText:{color:muted,fontSize:25},
 capo:{color:mint,fontSize:12,marginBottom:5},
 small:{color:muted,fontSize:11,fontWeight:"600"},
 mark:{position:"absolute",width:18,height:16,alignItems:"center",justifyContent:"center"},
 dot:{backgroundColor:mint,borderRadius:9,width:17},
 digit:{color:"#15271D",fontSize:11,fontWeight:"800"},
 wash:{position:"absolute",height:95,top:18,backgroundColor:"#304638",borderRadius:5},
 vertical:{position:"absolute",top:26,height:81,backgroundColor:"#73877A"},
 string:{position:"absolute",backgroundColor:"#73877A"},
 barre:{position:"absolute",width:8,borderRadius:4,opacity:.65,backgroundColor:mint},
 legend:{color:muted,fontSize:12,textAlign:"center",paddingBottom:6},
 details:{minHeight:44,borderTopWidth:1,borderColor:"#40574A",alignItems:"center",flexDirection:"row",justifyContent:"space-between"},
 detailsLabel:{color:"#E5F1E9",fontSize:14,fontWeight:"700"},
 chevron:{color:mint,fontSize:20},
 instructions:{gap:3,paddingBottom:3},
 instruction:{color:muted,fontSize:13}
});
module.exports=GuitarDiagram;

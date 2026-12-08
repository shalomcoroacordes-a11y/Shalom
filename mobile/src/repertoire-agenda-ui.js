"use strict";
const h=require("react").createElement;
const {View,Text,Pressable,StyleSheet}=require("react-native");
const C=require("./palette");
const {localDay,monthTitle,dayTitle,moveMonth,monthWeeks,buildAgenda}=require("./repertoire-agenda");
const DAYS=["Lu","Ma","Mi","Ju","Vi","Sá","Do"];
const KINDS={misa:"Misa",ensayo:"Ensayo",otras:"Celebración"};
function RepertoireAgenda({repertoires,dateState,setDateState,onOpen,downloaded}){
 const today=localDay();
 const month=dateState?.month||today.slice(0,7),day=dateState?.day||null;
 const {groups,byDay,nextDay,lastDay}=buildAgenda(repertoires,month,today);
 const displayed=day?groups.filter(g=>g.date===day):groups;
 const change=(nextMonth,nextDay=null)=>setDateState({month:nextMonth,day:nextDay});
 const control=(title,onPress,accessible=title)=>h(Pressable,{onPress,accessibilityRole:"button",accessibilityLabel:accessible,style:s.control},h(Text,{style:s.text},title));
 return h(View,{style:s.container},
  h(View,{style:s.panel},
   h(View,{style:s.header},
    control("‹",()=>change(moveMonth(month,-1)),"Mes anterior"),
    h(Text,{style:s.title,accessibilityRole:"header"},monthTitle(month)),
    control("›",()=>change(moveMonth(month,1)),"Mes siguiente")),
   h(View,{style:s.week,accessible:false},
    ...DAYS.map(name=>h(Text,{key:name,style:[s.cell,s.weekday],importantForAccessibility:"no"},name))),
   ...monthWeeks(month).map((week,i)=>h(View,{key:i,style:s.week},...week.map((date,j)=>{
    if(!date)return h(View,{key:j,style:s.cell});
    const count=byDay.get(date)?.length||0,selected=date===day;
    return h(Pressable,{key:date,style:[s.cell,s.day,date===today&&s.today,selected&&s.selected],
     onPress:()=>change(month,selected?null:date),accessibilityRole:"button",accessibilityState:{selected},
     accessibilityLabel:dayTitle(date)+(date===today?", hoy":"")+", "+(count===1?"1 evento":count+" eventos")},
     h(Text,{style:[s.text,selected&&s.selectedText]},String(Number(date.slice(-2)))),
     count?h(View,{style:[s.dot,selected&&s.selectedDot],importantForAccessibility:"no"}):null);
   }))),
   h(View,{style:s.actions},
    control("Hoy",()=>change(today.slice(0,7),today)),
    nextDay?control("Próxima fecha",()=>change(nextDay.slice(0,7),nextDay)):
     lastDay?control("Última fecha",()=>change(lastDay.slice(0,7),lastDay)):null,
    day?control("Ver todo el mes",()=>change(month)):null)),
  !downloaded?h(Text,{style:s.hint},"Descarga el cancionero para ver las fechas publicadas."):null,
  downloaded&&!displayed.length?h(Text,{style:s.hint},day?"No hay eventos publicados para este día.":"No hay eventos publicados este mes."):null,
  ...displayed.map(group=>h(View,{key:group.date,style:s.group},
   h(Text,{style:s.heading,accessibilityRole:"header"},dayTitle(group.date)+(group.date===today?" · Hoy":"")),
   ...group.entries.map(({rep,kind})=>{
    const title=rep.title||"Repertorio",count=Array.isArray(rep.items)?rep.items.length:0;
    const detail=[KINDS[kind],rep.location,count===1?"1 canto":count+" cantos"].filter(Boolean).join(" · ");
    return h(Pressable,{key:String(rep.id),style:s.card,accessibilityRole:"button",accessibilityLabel:title+", "+detail+", abrir repertorio",onPress:()=>onOpen(rep)},
     h(View,{style:s.info},h(Text,{style:s.heading},title),h(Text,{style:s.hint},detail)),
     h(Text,{style:s.text,importantForAccessibility:"no"},"›"));
   }))));
}
const s=StyleSheet.create({
 container:{gap:12},panel:{backgroundColor:C.panel,borderColor:C.border,borderWidth:1,borderRadius:16,padding:6,gap:4},
 header:{flexDirection:"row",alignItems:"center",gap:4},title:{flex:1,textAlign:"center",fontWeight:"800",fontSize:16,color:C.text},
 week:{flexDirection:"row"},cell:{flex:1,minWidth:0,minHeight:44},weekday:{textAlign:"center",minHeight:22,color:C.muted,fontSize:11},
 day:{alignItems:"center",justifyContent:"center",borderRadius:9,borderWidth:1,borderColor:"transparent"},
 today:{borderColor:C.green},selected:{backgroundColor:C.green},selectedText:{color:C.bg},
 dot:{width:4,height:4,borderRadius:2,backgroundColor:C.green},selectedDot:{backgroundColor:C.bg},
 control:{minWidth:44,minHeight:44,paddingHorizontal:6,justifyContent:"center",alignItems:"center"},
 actions:{flexDirection:"row",flexWrap:"wrap",gap:4},text:{color:C.text,fontSize:13,fontWeight:"700"},
 group:{gap:8},heading:{color:C.text,fontSize:15,fontWeight:"800"},hint:{color:C.muted,fontSize:13},
 card:{flexDirection:"row",alignItems:"center",gap:8,padding:12,backgroundColor:C.panel,borderColor:C.border,borderWidth:1,borderRadius:12,minHeight:50},
 info:{flex:1,minWidth:0,gap:4}
});
module.exports=RepertoireAgenda;

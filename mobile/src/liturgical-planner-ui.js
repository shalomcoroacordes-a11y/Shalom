"use strict";
const React=require("react");
const {createElement:h,useMemo,useState}=React;
const {View,Text,Pressable,TextInput,StyleSheet}=require("react-native");
const C=require("./palette");
const {SOURCE,FIRST,LAST,liturgicalDay,moveDay,nextSunday,massChoices,initialChoices}=require("./liturgical-calendar");
const {localDay}=require("./home-spotlight");
const dateLabel=day=>day.split("-").reverse().join("/");
function LiturgicalPlanner({model,likedIds,onSave,onSource,downloaded}){
 const today=localDay();
 const [date,setDate]=useState(today);
 const [editingDate,setEditingDate]=useState(today);
 const [prepared,setPrepared]=useState(false);
 const [choices,setChoices]=useState({});
 const lit=useMemo(()=>liturgicalDay(date),[date]);
 const slots=useMemo(()=>prepared?massChoices(lit,model,likedIds):[],[prepared,lit,model,likedIds]);
 const [saving,setSaving]=useState(false);
 const move=value=>{setDate(value);setEditingDate(value);setPrepared(false);setChoices({});};
 const text=(value,style=s.body)=>h(Text,{style},value);
 const button=(label,fn,disabled=false,selected=false)=>h(Pressable,{style:[s.button,selected&&s.selected,disabled&&s.disabled],accessibilityRole:"button",accessibilityState:{disabled,selected},disabled,onPress:fn},text(label,selected?s.selectedText:s.buttonText));
 const hasChoices=slots.some(slot=>slot.candidates.some(c=>c.id===choices[slot.moment]));
 function prepare(){setChoices(initialChoices(massChoices(lit,model,likedIds)));setPrepared(true);}
 async function save(){
  if(saving||!hasChoices)return;
  setSaving(true);
  try{await onSave(lit,slots,choices);}finally{setSaving(false);}
 }
 return h(View,{style:s.page},
  h(Text,{style:s.title,accessibilityRole:"header"},"Calendario litúrgico"),
  text("México · Rito romano · "+dateLabel(FIRST)+" al "+dateLabel(LAST)),
  h(View,{style:s.wrap},
   button("Hoy",()=>move(today)),button("Próximo domingo",()=>move(nextSunday(today)))),
  h(View,{style:s.wrap},
   button("Día anterior",()=>move(moveDay(date,-1))),
   button("Día siguiente",()=>move(moveDay(date,1)))),
  h(View,{style:s.wrap},
   h(TextInput,{style:s.input,value:editingDate,onChangeText:setEditingDate,placeholder:"AAAA-MM-DD",placeholderTextColor:C.muted,autoCorrect:false,accessibilityLabel:"Fecha de la misa, año mes día",maxLength:10,onSubmitEditing:()=>move(editingDate.trim())}),
   button("Ver fecha",()=>move(editingDate.trim()))),
  !lit?text("No hay datos confirmados para esa fecha. Usa AAAA-MM-DD dentro del periodo indicado."):
   h(View,{style:s.card},
    h(Text,{style:s.heading,accessibilityRole:"header"},lit.label+(lit.week?" · Semana "+lit.week:"")),
    text(dateLabel(date)+" · Ciclo dominical "+lit.cycle),
    lit.observance?text(lit.observance,s.heading):null,
    text("Tiempo general. Confirma fiestas propias, celebraciones locales y vigilias con tu parroquia."),
    !downloaded?text("Descarga el cancionero para ver propuestas de cantos."):
     !lit.canDraft?text(lit.observance?"Esta fecha requiere revisión de la celebración. El borrador automático es solo para domingos sin celebración especial identificada.":"La primera versión prepara borradores para domingos."):
     !prepared?button("Preparar misa",prepare):null),
  prepared&&lit?.canDraft?
   h(View,{style:s.group},
    text("Propuesta para revisar. Salmo y versículo del Evangelio se confirman con las lecturas; no se eligen automáticamente."),
    lit.season==="adviento"||lit.season==="cuaresma"?text("No se propone Gloria para este domingo."):null,
    lit.season==="cuaresma"?text("No se propone Aleluya durante la Cuaresma."):null,
    ...slots.map(({moment,candidates})=>h(View,{key:moment,style:s.card},
     h(Text,{style:s.heading,accessibilityRole:"header"},moment),
     !candidates.length?text("Pendiente · no hay un canto identificado para este momento."):null,
     ...candidates.map(c=>{
      const active=choices[moment]===c.id;
      const other=Object.entries(choices).some(([k,id])=>k!==moment&&id===c.id);
      return h(Pressable,{key:c.id,disabled:other,accessibilityRole:"button",accessibilityState:{selected:active,disabled:other},
       onPress:()=>setChoices(old=>({...old,[moment]:active?null:c.id})),style:[s.option,active&&s.selected,other&&s.disabled]},
       text(c.title,active?s.selectedText:s.buttonText),text(other?"Ya elegido en otro momento":c.reason,active?s.selectedText:s.body));
     }),
     candidates.length?button("Dejar pendiente",()=>setChoices(old=>({...old,[moment]:null})),!choices[moment]):null)),
    text("Solo se guardan los cantos seleccionados. Los pendientes no se rellenan con otros."),
    button(saving?"Guardando…":"Guardar borrador en Mis creaciones",save,!hasChoices||saving)):null,
  h(Pressable,{style:s.button,onPress:()=>onSource(SOURCE),accessibilityRole:"link"},text("Fuente: Arquidiócesis de León",s.buttonText)));
}
const s=StyleSheet.create({
 page:{gap:10,paddingTop:12},wrap:{flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:8},group:{gap:10},
 title:{fontSize:24,fontWeight:"800",color:C.text},heading:{fontSize:17,fontWeight:"800",color:C.text},body:{fontSize:14,color:C.muted},
 card:{gap:8,padding:12,borderRadius:14,borderColor:C.border,borderWidth:1,backgroundColor:C.panel},
 button:{minHeight:44,justifyContent:"center",paddingHorizontal:10,paddingVertical:6,borderRadius:9,borderColor:C.border,borderWidth:1},
 option:{minHeight:44,paddingHorizontal:10,paddingVertical:8,borderRadius:9,borderColor:C.border,borderWidth:1,gap:3},
 buttonText:{fontSize:14,color:C.text,fontWeight:"700"},input:{color:C.text,backgroundColor:C.panel,minHeight:44,minWidth:135,paddingHorizontal:10,borderColor:C.border,borderWidth:1,borderRadius:9},
 selected:{backgroundColor:C.green,borderColor:C.green},selectedText:{fontSize:14,color:C.bg,fontWeight:"700"},disabled:{opacity:.55}
});
module.exports=LiturgicalPlanner;

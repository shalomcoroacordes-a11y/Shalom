"use strict";
const {createElement:h}=require("react");
const {View,Text,Pressable}=require("react-native");
const {modes,normalizeMode}=require("./reader-notation");
function ReaderNotationControl({mode,onChange,style,textStyle}){
 if(!onChange)return null;
 return h(View,{style:{gap:4}},
  h(View,{style:{flexDirection:"row",flexWrap:"wrap",gap:6}},...modes.map(([id,label])=>h(Pressable,{key:id,onPress:()=>onChange(id),accessibilityRole:"button",accessibilityLabel:"Notación "+label,accessibilityState:{selected:normalizeMode(mode)===id},style:[style,normalizeMode(mode)===id&&{borderColor:"#27c98b",borderWidth:1}]},h(Text,{style:textStyle},label)))),
  mode==="roman"?h(Text,{style:[textStyle,{fontWeight:"400",opacity:.75}]},"Grados respecto al tono original; sin tono definido se muestran los acordes en inglés. / indica el bajo."):null);
}
module.exports=ReaderNotationControl;

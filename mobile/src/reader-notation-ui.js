"use strict";
const {createElement:h}=require("react");
const {View,Text,Pressable}=require("react-native");
const {modes,normalizeMode}=require("./reader-notation");
const C=require("./palette");
const optionStyle={minHeight:38,justifyContent:"center",paddingVertical:9,paddingHorizontal:12,borderRadius:10,borderWidth:1,borderColor:C.border,backgroundColor:C.panel};
function ReaderNotationControl({mode,onChange,style,textStyle}){
 if(!onChange)return null;
 return h(View,{style:{gap:4}},
  h(View,{style:{flexDirection:"row",flexWrap:"wrap",gap:6}},...modes.map(([id,label])=>h(Pressable,{key:id,onPress:()=>onChange(id),accessibilityRole:"button",accessibilityLabel:"Notación "+label,accessibilityState:{selected:normalizeMode(mode)===id},style:[style,optionStyle,normalizeMode(mode)===id&&{borderColor:C.text}]},h(Text,{style:[textStyle,{color:C.text,fontWeight:"700"}]},label)))),
  mode==="roman"?h(Text,{style:[textStyle,{fontWeight:"400",opacity:.75}]},"Grados respecto al tono original; sin tono definido se muestran los acordes en inglés. / indica el bajo."):null);
}
module.exports=ReaderNotationControl;

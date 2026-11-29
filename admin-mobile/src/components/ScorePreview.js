"use strict";
const React=require("react");
const {useState}=React;
const {View,Text,ScrollView,useWindowDimensions}=require("react-native");
const {S,C}=require("../styles");
const {renderLines}=require("../score");
const {parseSong}=require("../chords");
const {WebView}=require("react-native-webview");
const {scoreHtml}=require("../web-score-html");
const scoreAssets=require("../score-reader-assets");
const {editorDocument,script:positionScript}=require("../position-edit");
const h=React.createElement;
function ScorePreview({value,font=15,embedded=false,fitWidth=true,onPosition,onSelection,onReady}){
 const [failed,setFailed]=useState(false);
 const web=React.useRef(null);
 const {height}=useWindowDimensions();
 const frameStyle=embedded?{height:Math.max(320,Math.round(height*.55))}:{flex:1};
 const html=React.useMemo(()=>scoreHtml(parseSong(value,0,true),font,{scrollDocument:true,mode:fitWidth?"width":"manual"},scoreAssets),[value,font,fitWidth]);
 const interactive=!!onPosition;
 const source=React.useMemo(()=>({html:interactive?editorDocument(html):html}),[html,interactive]);
 React.useEffect(()=>setFailed(false),[html]);
 function receive(event){
  if(!onPosition)return;
  try{const message=JSON.parse(event.nativeEvent.data);if(message.type==="chord-position")onPosition(message);else if(message.type==="chord-selected")onSelection?.(message);else if(message.type==="position-editor-ready")onReady?.(message.available===true);}catch(_){}
 }
 if(failed)return h(View,{style:frameStyle},h(Text,{style:S.note},"Vista previa simplificada: no permite verificar la alineación exacta."),h(ScrollView,{horizontal:true,nestedScrollEnabled:true},
  h(ScrollView,{contentContainerStyle:{padding:4}},renderLines(value).map((line,i)=>h(Text,{key:i,style:[line.type==="chords"?S.chords:line.type==="section"?S.kicker:S.lyrics,{fontSize:font,lineHeight:font*1.6}]},line.text)))));
 return h(WebView,{ref:web,source,originWhitelist:["*"],javaScriptEnabled:true,domStorageEnabled:false,
  allowFileAccess:false,mixedContentMode:"never",setSupportMultipleWindows:false,
  javaScriptCanOpenWindowsAutomatically:false,textZoom:100,onError:()=>setFailed(true),
  onContentProcessDidTerminate:()=>setFailed(true),nestedScrollEnabled:true,style:[frameStyle,{backgroundColor:C.bg}],
  ...(onPosition?{onMessage:receive,onLoadEnd:()=>web.current?.injectJavaScript(positionScript)}:{}),
  accessibilityLabel:onPosition?"Editor visual de posición de acordes":"Vista previa de letra y acordes"});
}
module.exports=ScorePreview;

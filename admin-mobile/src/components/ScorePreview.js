"use strict";
const React=require("react");
const {useState}=React;
const {View,Text,ScrollView,useWindowDimensions}=require("react-native");
const {S,C}=require("../styles");
const {renderLines}=require("../score");
const {sourceRows}=require("../chords");
const notation=require("../chord-notation");
const {WebView}=require("react-native-webview");
const {scoreHtml}=require("../web-score-html");
const scoreAssets=require("../score-reader-assets");
const {editorDocument,script:positionScript}=require("../position-edit");
const {requestViewport,receiveViewport}=require("../score-preview-viewport");
const {measurePastedRequest}=require("../pasted-score");
const h=React.createElement;
function ScorePreview({value,font=15,embedded=false,fitWidth=true,viewRevision=0,onZoom,onPosition,onSelection,onReady,pasteRequest,onPastedPositions,notationMode="en",musicalKey=""}){
 const [failed,setFailed]=useState(false);
 const web=React.useRef(null);
 const {height}=useWindowDimensions();
 const frameStyle=embedded?{height:Math.max(320,Math.round(height*.55)),flex:0,width:"100%"}:{flex:1,minHeight:160,width:"100%"};
 const interactive=!!onPosition;
 const request=React.useMemo(()=>({font,fitWidth,viewRevision}),[font,fitWidth,viewRevision]);
 const viewport=React.useRef(null);
 const html=React.useMemo(()=>{
  viewport.current=requestViewport(viewport.current,request);
  const current=viewport.current;
  return scoreHtml(notation.displayRows(sourceRows(value).map(entry=>entry.row),notationMode,musicalKey),current.font,{scrollDocument:true,mode:current.fitWidth?"width":"manual"},scoreAssets);
 },[value,request,interactive,notationMode,musicalKey]);
 const source=React.useMemo(()=>({html:interactive?editorDocument(html):html}),[html,interactive]);
 const latestSource=React.useRef(source);
 React.useLayoutEffect(()=>{latestSource.current=source;return()=>{latestSource.current=null;};},[source]);
 React.useEffect(()=>setFailed(false),[source]);
 React.useEffect(()=>{if(pasteRequest)web.current?.injectJavaScript(measurePastedRequest(pasteRequest));},[pasteRequest]);
 function fail(){if(latestSource.current!==source)return;setFailed(true);onReady?.(false);}
 function receive(event){
  if(latestSource.current!==source)return;
  try{
   const message=JSON.parse(event.nativeEvent.data);
   const previous=viewport.current;
   viewport.current=receiveViewport(previous,message);
   if(previous!==viewport.current)onZoom?.(viewport.current.font);
   if(message.type==="pasted-score-positions"){onPastedPositions?.(message);return;}
   if(!onPosition)return;
   if(message.type==="chord-position")onPosition(message);else if(message.type==="chord-selected"||message.type==="lyric-selected")onSelection?.(message);else if(message.type==="position-editor-ready")onReady?.(message.available===true);
  }catch(_){}
 }
 if(failed)return h(View,{style:frameStyle},h(Text,{style:S.note},"Vista previa simplificada en inglés: no permite verificar la alineación exacta."),h(ScrollView,{horizontal:true,nestedScrollEnabled:true},
  h(ScrollView,{contentContainerStyle:{padding:4}},renderLines(value).map((line,i)=>h(Text,{key:i,style:[line.type==="chords"?S.chords:line.type==="section"?S.kicker:S.lyrics,{fontSize:font,lineHeight:font*1.6}]},line.text)))));
 return h(WebView,{key:JSON.stringify([value,request,interactive,notationMode,musicalKey]),ref:web,source,originWhitelist:["*"],javaScriptEnabled:true,domStorageEnabled:false,
  allowFileAccess:false,mixedContentMode:"never",setSupportMultipleWindows:false,
  javaScriptCanOpenWindowsAutomatically:false,textZoom:100,onError:fail,
  onContentProcessDidTerminate:fail,onRenderProcessGone:fail,nestedScrollEnabled:true,style:[frameStyle,{backgroundColor:C.bg}],containerStyle:frameStyle,
  onMessage:receive,
  ...(onPosition?{onLoadEnd:()=>{if(latestSource.current===source)web.current?.injectJavaScript(positionScript);}}:{}),
  accessibilityLabel:onPosition?"Editor visual de posición de acordes":"Vista previa de letra y acordes"});
}
module.exports=ScorePreview;

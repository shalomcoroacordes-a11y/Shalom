const palette=require("./palette");
const React=require("react");
const {useMemo,useState,useEffect,useRef,useLayoutEffect}=React;
const {View,Text,StyleSheet}=require("react-native");
const {WebView}=require("react-native-webview");
const {scoreHtml,estimateScoreHeight}=require("./web-score-html");
const scoreAssets=require("./score-reader-assets");
const {clampReaderFont}=require("./score-zoom");
const LegacyScore=require("./aligned-score-legacy-ui");
const chordTapSource=require("./score-chord-tap");
const GuitarDiagram=require("./guitar-diagram-ui");
const h=React.createElement;

// Se renderiza solo el contenido de los cantos en un motor Chromium local.
// El contenido no procede de una URL: sigue disponible sin internet.
// En Android, RN Text aplica tratamientos de espacios/fuentes distintos de
// los de la vista del editor web, incluso con 'monospace' y espaciado cero.
function AlignedScore({rows=[],fontSize=15,variant="default",onFontSizeChange,fitMode="manual",fitHeight=0,onFitFont,chordDiagrams=null}){
 const safeFont=clampReaderFont(fontSize);
 const serialized=JSON.stringify(rows);
 const diagramsEnabled=!!chordDiagrams;
 const html=useMemo(()=>scoreHtml(rows,safeFont,{mode:fitMode,height:fitHeight,chordTapSource:diagramsEnabled?chordTapSource:null},scoreAssets),[serialized,safeFont,fitMode,fitHeight,diagramsEnabled]);
 // Native height events must not construct a new document source.
 const source=useMemo(()=>({html}),[html]);
 // A new score document owns its own native surface. Late bridge events
 // from a replaced notation must not change the current height or zoom.
 const documentKey=JSON.stringify([serialized,safeFont,fitMode,fitHeight,diagramsEnabled]);
 const latestSource=useRef(source);
 useLayoutEffect(()=>{latestSource.current=source;return()=>{latestSource.current=null;};},[source]);
 const [height,setHeight]=useState(()=>estimateScoreHeight(rows,safeFont));
 const [failed,setFailed]=useState(false);
 const [selection,setSelection]=useState(null);
 const scoreView=useRef(null);
 useEffect(()=>{
  setFailed(false);setSelection(null);
 },[source]);
 const onHeight=e=>{
  if(latestSource.current!==source)return;
  let value;
  try{value=JSON.parse(e.nativeEvent.data);}catch(_){return;}
  if(value?.type==="chord-tap"){
   const {label,x,y,width,height}=value;
   if(!chordDiagrams||typeof label!=="string"||!Object.hasOwn(chordDiagrams.shapes,label)||
    ![x,y,width,height].every(Number.isFinite)||width<=0||height<=0)return;
   scoreView.current?.measureInWindow((left,top)=>{
    if(latestSource.current!==source)return;
    setSelection({label,symbol:chordDiagrams.shapes[label],capo:chordDiagrams.capo,
     anchor:{x:left+x,y:top+y,width,height}});
   });
   return;
  }
  // La WebView avisa solo al terminar el pellizco: no se reinicia en cada movimiento.
  if(value?.type==="score-fit"){
   if(Number.isFinite(value.fontSize)&&onFitFont)onFitFont(clampReaderFont(value.fontSize));
   return;
  }
  if(value?.type==="score-zoom"){
   if(Number.isFinite(value.fontSize)&&onFontSizeChange){
    const next=clampReaderFont(value.fontSize);
    if(fitMode!=="manual"||Math.abs(next-safeFont)>=0.05)onFontSizeChange(next);
   }
   return;
  }
  if(value?.type!=="score-height"||!Number.isFinite(value.height))return;
  const next=Math.ceil(value.height);
  if(next<20||next>150000)return;
  setHeight(previous=>Math.abs(previous-next)<2?previous:next);
 };
 if(failed)return h(View,null,
  h(Text,{style:S.fallback},"Este teléfono está usando el lector alternativo."),
  h(LegacyScore,{rows,fontSize:safeFont,variant}));
 return h(View,{style:S.container,ref:scoreView,collapsable:false},
  h(WebView,{
   // El contenido está generado localmente y la política CSP impide enlaces,
   // peticiones remotas o scripts externos. No carga el sitio de SHALOM.
   key:documentKey,
   source,
   originWhitelist:["*"],
   javaScriptEnabled:true,
   // Explicit reader sizes, not a second Android system text scale.
   textZoom:100,
   domStorageEnabled:false,
   allowFileAccess:false,
   mixedContentMode:"never",
   setSupportMultipleWindows:false,
   javaScriptCanOpenWindowsAutomatically:false,
   scrollEnabled:false,
   bounces:false,
   overScrollMode:"never",
   androidLayerType:"hardware",
   showsHorizontalScrollIndicator:false,
   showsVerticalScrollIndicator:false,
   onMessage:onHeight,
   onError:()=>{if(latestSource.current===source)setFailed(true);},
   onContentProcessDidTerminate:()=>{if(latestSource.current===source)setFailed(true);},
   style:[S.web,{height}],
   containerStyle:{height,flex:0},
   accessibilityLabel:"Letra y acordes de SHALOM"
  }),selection?h(GuitarDiagram,{selection,onClose:()=>setSelection(null)}):null);
}
const S=StyleSheet.create({
 // La WebView se funde con el fondo del lector: la letra ya no va dentro de una caja.
 container:{width:"100%",backgroundColor:palette.bg,flex:0},
 web:{width:"100%",flex:0,backgroundColor:palette.bg},
 fallback:{fontSize:11,color:palette.muted,paddingVertical:6}
});
module.exports=AlignedScore;

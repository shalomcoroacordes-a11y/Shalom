const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const h=(type,props,...children)=>({type,props:props||{},children});
const noop=()=>{};
const A={id:"a",title:"Canto A",tone:"D",lyrics:"D\nVerso A",capo_position:2,capo_key:"C"};
const B={id:"b",title:"Canto B",tone:"G",lyrics:"G\nVerso B",capo_position:2,capo_key:"F"};
const V={id:"v",title:"Otra versión",tone:"C",lyrics:"C\nVerso V"};
const catalog={songs:[A,B,V],song_capo_versions:[{id:"alternate",song_id:"b",capo_position:3,capo_key:"E"}],song_versions:[
 {id:"ab",parent_song_id:"a",version_song_id:"b",relation_kind:"related"},
 {id:"av",parent_song_id:"a",version_song_id:"v",label:"Coral"},
]};

// Native shell, persistence and print service are stubs; App, navigation,
// reader presentation, catalog, chords and the print builder are real.
let cursor=0,onHardwareBack,scheduled=[];
const hooks=[];
function changed(a,b){return !a||!b||a.length!==b.length||b.some((value,i)=>!Object.is(value,a[i]));}
const react={
 createElement:h,
 useState(initial){
  const i=cursor++;
  hooks[i]??={value:initial};
  return [hooks[i].value,change=>{hooks[i].value=typeof change==="function"?change(hooks[i].value):change;}];
 },
 useRef(initial){const i=cursor++;return hooks[i]??={current:initial};},
 useMemo(calculate,deps){
  const i=cursor++;
  if(changed(hooks[i]?.deps,deps))hooks[i]={deps,value:calculate()};
  return hooks[i].value;
 },
 useCallback(callback,deps){return react.useMemo(()=>callback,deps);},
 useEffect(effect,deps){
  const i=cursor++;
  if(changed(hooks[i]?.deps,deps))scheduled.push(()=>{
   hooks[i]?.cleanup?.();
   hooks[i]={deps,cleanup:effect()};
  });
 }
};
const listener={remove:noop};
const native={
 View:"View",Text:"Text",Pressable:"Pressable",ScrollView:"ScrollView",StatusBar:{currentHeight:0},
 Image:"Image",ActivityIndicator:"ActivityIndicator",Alert:{alert:noop},Platform:{OS:"android"},
 AppState:{addEventListener:()=>listener},
 BackHandler:{addEventListener(event,callback){
  assert.equal(event,"hardwareBackPress");onHardwareBack=callback;
  return {remove:()=>{onHardwareBack=null;}};
 }}
};
function load(file,resolve){
 const module={exports:{}};
 vm.runInNewContext(fs.readFileSync(file,"utf8"),{module,require:resolve},{filename:file});
 return module.exports;
}
const src=name=>require("../src/"+name.slice(6));
const pure=new Set("sync-controller chords reader-notation studio-reader-cues score-zoom catalog favorites personal-backup-controller personal-edit-controller song-actions-core personal-workflows personal-store song-print song-reader-actions song-capo-core profile-core personal-collections palette navigation-core library-selectors studio-queue studio-collections".split(" "));
const section={ReaderViewport:{Provider:"Viewport"},ReaderScroll:{Provider:"ReaderScroll"}};
const readers=load("src/music-readers-ui.js",name=>{
 if(name==="react")return {createElement:h,useState:initial=>[initial,noop]};
 if(name==="react-native")return native;
 if(name==="./section-reader-ui")return section;
 if(name==="./repertoire-ui")return {repertoireType:()=>"misa"};
 return require("../src/"+name.slice(2));
});
const prints=[];
const app=load("App.js",name=>{
 if(name==="react")return react;
 if(name==="react-native")return native;
 if(name==="expo-print")return {printAsync:async ({html})=>prints.push(html)};
 if(name==="react-native-safe-area-context")return {SafeAreaProvider:"Provider",SafeAreaView:"SafeAreaView",useSafeAreaInsets:()=>({})};
 if(name==="@react-native-community/netinfo")return {default:{addEventListener:()=>noop}};
 if(name==="./src/database")return {getCatalog:async()=>({data:catalog}),setMetadata:async()=>{},getMetadataBatch:async defaults=>defaults};
 if(name==="./src/sync")return {networkState:async()=>({online:false,wifi:false})};
 if(name==="./src/music-readers-ui")return readers;
 if(name==="./src/section-reader-ui")return section;
 if(name==="./src/app-styles")return ()=>({});
 if(name==="./src/app-components")return ()=>({
  label:text=>h("Text",null,text),type:()=>"General",Chip:"Chip"
 });
 if(name==="./src/motion-ui")return {MotionProvider:"MotionProvider",MotionPressable:"MotionPressable"};
 if(name==="./src/catalog-screens-ui")return {SongsScreen:"SongsScreen"};
 if(name==="./src/aligned-score-ui")return "AlignedScore";
 if(pure.has(name.slice(6)))return src(name);
 return name;
});
const AppScreen=app().children[0].children[0].type;
function render(){
 cursor=0;scheduled=[];
 const tree=AppScreen();
 for(const effect of scheduled)effect();
 return tree;
}
function find(node,predicate){
 if(!node||typeof node!=="object")return null;
 if(predicate(node))return node;
 for(const child of node.children){const result=find(child,predicate);if(result)return result;}
 return null;
}
const get=(tree,predicate)=>{const n=find(tree,predicate);assert.ok(n);return n;};
const props=tree=>get(tree,node=>node.type===readers.SongReader).props;
const reader=()=>readers.SongReader(props(render()));
const label=text=>node=>node.props.accessibilityLabel===text;
const textButton=title=>node=>node.type==="Pressable"&&node.children.some(child=>child?.children?.[0]===title);
function shift(amount){
 for(let i=0;i<Math.abs(amount);i++){
  get(reader(),label(amount>0?"Subir un semitono":"Bajar un semitono")).props.onPress();
 }
}
function chooseCapo(position){
 get(reader(),label("Seleccionar capo")).props.onPress();
 get(reader(),node=>node.type==="Chip"&&node.props.text.startsWith("Capo "+position)).props.onPress();
}
function current(id,tone,capo){
 const p=props(render());
 assert.equal(p.song.id,id);
 assert.equal(p.transpose,tone,"El tono pertenece a la visita que acaba de restaurarse");
 assert.equal(p.capo,capo,"El capo pertenece a la visita que acaba de restaurarse");
}
function expectText(text){get(reader(),node=>node.children.includes(text));}
function expectChord(chord){
 const rows=get(reader(),node=>node.type==="AlignedScore").props.rows;
 assert.equal(rows.find(row=>row.kind==="chords").anchors[0].chord,chord);
}
function readRelated(title){get(reader(),textButton(title)).props.onPress();}
function systemBack(){render();assert.equal(onHardwareBack(),true);}
async function verifyPrint(chord){
 let tree=render();
 get(tree,label("Opciones de canción")).props.onPress();
 tree=render();
 await get(tree,node=>node.type==="./src/song-actions-ui").props.onPrint();
 assert.ok(prints.at(-1).includes('<pre class="chords">'+chord+"</pre>"),"La vista de impresión usa las figuras restauradas");
 systemBack(); // dismiss song options, not its reader
}
async function run(){
 render();
 await new Promise(resolve=>setImmediate(resolve));
 const home=get(render(),node=>node.type==="./src/home-screen-ui");
 home.props.goTab("Canciones");
 const list=()=>get(render(),node=>node.type==="SongsScreen").props;

 list().setQuery("Canto");
 list().selectSong(A);
 shift(2);chooseCapo(2);
 current("a",2,"main");
 expectText("Capo 2 · Figuras en D");

 readRelated("Canto B");
 current("b",0,"none");
 shift(5);chooseCapo(3);
 expectText("Capo 3 · Figuras en A");
 props(render()).onToggleFullscreen();
 systemBack();
 assert.equal(props(render()).immersiveActive,false);
 current("b",5,"alternate");

 // Hardware back closes the capo chooser before navigating.
 get(reader(),label("Seleccionar capo")).props.onPress();
 systemBack();
 current("b",5,"alternate");
 assert.equal(props(render()).capoExpanded,false);

 // A second visit to the same ID is independent of the earlier visit.
 readRelated("Canto A");
 current("a",0,"none");
 shift(-1);
 get(render(),label("Volver a las canciones")).props.onPress();
 current("b",5,"alternate");
 expectChord("A");
 await verifyPrint("A");
 systemBack();
 current("a",2,"main");
 expectText("Capo 2 · Figuras en D");
 expectChord("D");
 await verifyPrint("D");

 props(render()).onSelectVersion(V);
 current("v",0,"none");
 systemBack(); // changing variant replaces the current route
 assert.equal(list().query,"Canto");
 list().selectSong(A);
 current("a",0,"none");
 console.log("SHALOM: Atrás del lector y del sistema restauran tono, capo y vista de impresión por visita.");
}
run().catch(error=>{console.error(error);process.exitCode=1;});

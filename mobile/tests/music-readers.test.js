const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const moduleForTest={exports:{}};
const h=(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity).filter(Boolean)});
const calls=[];let hookState=[],hookIndex=0;
const useState=initial=>{const i=hookIndex++;if(!(i in hookState))hookState[i]=initial;return [hookState[i],value=>{hookState[i]=typeof value==="function"?value(hookState[i]):value}]};
const render=fn=>{hookIndex=0;return fn()};
const reset=()=>{hookState=[];hookIndex=0};
const chords=require("../src/chords"),core=require("../src/studio-core"),codec=require("../src/studio-codec"),readerCues=require("../src/studio-reader-cues");
const song={id:"s",title:"Gloria",tone:"C",lyrics:"[Coro]\nC\nGloria",song_type:"catolico",capo_position:2,capo_key:"A",_links:[{title:"Video",url:"https://example.test"}]};
const anchors=core.anchorsFromRows(chords.parseSong(song.lyrics));
song._studio=codec.encode(anchors,core.setCues(core.draft(anchors),[{index:0,ticks:0,action:"start",audience:"choir",text:"Entrada del coro"}]));
const rep={id:"r",title:"Misa",items:[{song_id:"s",moment:"Entrada"}]};
const medley={id:"m",title:"Alabanza",base_tone:"C",parts:[{song_id:"s",lyrics:"Fragmento",shift:2}]};
const plan={entries:[{ready:true,payload:{id:"practice"}}],ready:[{}],total:1};
vm.runInNewContext(fs.readFileSync("src/music-readers-ui.js","utf8"),{module:moduleForTest,require(name){
  if(name==="./song-versions-core")return require("../src/song-versions-core");
 if(name==="react")return{createElement:h,useState};
 if(name==="react-native")return {View:"View",Text:"Text",Pressable:"Pressable",Image:"Image",Alert:{alert:(...args)=>calls.push(["alert",...args])}};
 if(name==="./chords")return{parseSong:(lyrics,shift,includeAnchors)=>{calls.push(["parse",lyrics,shift]);return chords.parseSong(lyrics,shift,includeAnchors)},transposeOne:chords.transposeOne};
 if(name==="./reader-notation")return require("../src/reader-notation");
 if(name==="./guitar-diagram")return require("../src/guitar-diagram");
 if(name==="./catalog")return{names:()=>"Coro",safeWebUrl:url=>url};
 if(name==="./favorites")return{hasFavorite:()=>true};
 if(name==="./song-capo-core")return require("../src/song-capo-core");
 if(name==="./score-zoom")return{clampReaderFont:v=>v};
 if(name==="./repertoire-ui")return{repertoireType:()=>"misa"};
 if(name==="./studio-reader-cues")return readerCues;
 if(name==="./section-reader-ui")return Object.assign(function SectionReader(){},{useCollectionSections:(entries)=>({enabled:false,entries}),CollectionSectionControls:"CollectionSectionControls",CollectionSectionScore:"CollectionSectionScore"});
 if(name==="./studio-collections")return{plan:()=>plan,sequencePlan:()=>({id:"sequence"})};
 throw Error(name);
}});
const {SongReader,RepertoireReader,MedleyReader,CollectionCapoControl}=moduleForTest.exports;
const props={collectionScoreRows:(lyrics,delta,song,override)=>readerCues.decorateCollection(chords.parseSong(lyrics),song?.lyrics===lyrics?song._studio:null,override,chords.parseSong(lyrics,delta)),S:{},HOME_IMAGES:{},label:text=>h("Label",{text}),type:x=>x||"General",Chip:"Chip",SectionEmpty:"SectionEmpty",song,rep,medley,model:{songs:[song]},transpose:3,capo:"main",likedIds:["s"],readerFont:15,capoExpanded:true,immersiveActive:false,renderMultiReadingControls:()=>h("Controls"),renderStudioCollectionAction:()=>h("Studio"),renderMultiReadingScore:(...args)=>{calls.push(["multi",...args]);return h("Score")},renderToneStepper:()=>h("Tone"),renderAlignedScoreRows:(...args)=>{calls.push(["aligned",...args]);return h("Score")}};
for(const key of ["setShowReaderCues","toggleLike","setReaderFont","setCapoExpanded","setCapo","openStudioPart","selectSong","setStudioQueue","setStudioPayload","openWeb"])props[key]=(...args)=>calls.push([key,...args]);
function find(node,predicate){if(!node||typeof node!=="object")return null;if(predicate(node))return node;for(const child of node.children||[]){const found=find(child,predicate);if(found)return found}return null}
let tree=SongReader(props);assert.ok(calls.some(x=>x[0]==="parse"&&x[2]===0));assert.ok(calls.some(x=>x[0]==="aligned"&&x[2]===15));find(tree,n=>n.props.accessibilityLabel==="Quitar Me gusta").props.onPress();assert.equal(calls.at(-1)[0],"toggleLike");find(tree,n=>n.type==="Chip"&&n.props.text==="Sin capo").props.onPress();assert.equal(calls.at(-2)[1],"none");
const visible=calls.filter(x=>x[0]==="aligned").at(-1)[1];
assert.ok(visible.some(r=>r.kind==="cue"&&r.text.includes("Entrada del coro")));
const cueButton=find(tree,n=>n.type==="Pressable"&&n.children.some(c=>c.props?.text==="Ocultar indicaciones"));
assert.ok(cueButton);cueButton.props.onPress();assert.equal(calls.at(-1)[0],"setShowReaderCues");assert.equal(calls.at(-1)[1](true),false);
SongReader({...props,showReaderCues:false});
const hidden=calls.filter(x=>x[0]==="aligned").at(-1)[1];
assert.deepEqual(hidden,visible.filter(r=>r.kind!=="cue"));
assert.equal(hidden.find(r=>r.kind==="chords").chordLine,"C");
const plain=SongReader({...props,song:{...song,_studio:null}});
assert.equal(find(plain,n=>n.type==="Pressable"&&n.children.some(c=>c.props?.text==="Ocultar indicaciones")),null);
reset();tree=render(()=>RepertoireReader(props));assert.ok(calls.some(x=>x[0]==="multi"&&x[1]===song.lyrics&&x[2]===3));find(tree,n=>n.props.accessibilityLabel==="Abrir Gloria como canto individual").props.onPress();assert.equal(calls.at(-1)[0],"selectSong");
reset();tree=render(()=>MedleyReader(props));assert.ok(calls.some(x=>x[0]==="multi"&&x[1]==="Fragmento"&&x[2]===5));find(tree,n=>n.props.accessibilityLabel==="Abrir Video").props.onPress();assert.equal(calls.at(-1)[1],"https://example.test");
reset();assert.ok(!find(render(()=>MedleyReader({...props,immersiveActive:true})),n=>n.type==="Studio"));
console.log("Music readers: canonical parser inputs, capo offset, fragment shifts, favorites, original links and immersive controls verified.");

reset();const double={...rep,items:[{song_id:"s"},{song_id:"s"}]};
const first=render(()=>RepertoireReader({...props,rep:double}));const controls=first.children.flatMap(function walk(n){return n&&typeof n==="object"?[n,...(n.children||[]).flatMap(walk)]:[]}).filter(n=>n.type===CollectionCapoControl);
assert.equal(controls.length,2);controls[1].props.onSelect("main");calls.length=0;render(()=>RepertoireReader({...props,rep:double}));assert.deepEqual(calls.filter(x=>x[0]==="multi").map(x=>x[2]),[3,0]);assert.equal(double.items[1].capo_id,undefined);

reset();tree=render(()=>SongReader(props));find(tree,n=>n.type==="Pressable"&&n.children.some(c=>c.props?.text==="Lectura por secciones")).props.onPress();tree=render(()=>SongReader(props));const sectionReader=find(tree,n=>n.type?.name==="SectionReader");assert.ok(sectionReader);assert.equal(sectionReader.props.fitMode,"auto");assert.ok(sectionReader.props.rows.some(r=>r.kind==="cue"));sectionReader.props.onManualFont(21);tree=render(()=>SongReader(props));assert.equal(find(tree,n=>n.type?.name==="SectionReader").props.fitMode,"manual");assert.equal(find(tree,n=>n.type?.name==="SectionReader").props.fitFont,21);

reset();let fullscreenCalls=0;const fullscreenProps={...props,onToggleFullscreen:()=>fullscreenCalls++};
tree=render(()=>SongReader(fullscreenProps));find(tree,n=>n.type==="Pressable"&&n.children.some(c=>c.props?.text==="Lectura por secciones")).props.onPress();
tree=render(()=>SongReader(fullscreenProps));let fitted=find(tree,n=>n.type?.name==="SectionReader");fitted.props.setSectionIndex(1);fitted.props.onManualFont(21);
tree=render(()=>SongReader(fullscreenProps));find(tree,n=>n.type==="Pressable"&&n.children.some(c=>c.props?.text==="⛶ Pantalla completa")).props.onPress();assert.equal(fullscreenCalls,1);
tree=render(()=>SongReader({...fullscreenProps,immersiveActive:true}));fitted=find(tree,n=>n.type?.name==="SectionReader");assert.equal(fitted.props.sectionIndex,1);assert.equal(fitted.props.fitFont,21);assert.equal(fitted.props.fitMode,"manual");
find(tree,n=>n.type==="Pressable"&&n.children.some(c=>c.props?.text==="Salir de pantalla completa")).props.onPress();assert.equal(fullscreenCalls,2);

reset();const romanProps={...props,notationMode:"roman",renderNotationControl:()=>h("Notation")};tree=render(()=>SongReader(romanProps));assert.ok(find(tree,n=>n.type==="Notation"));const romanRows=calls.filter(x=>x[0]==="aligned").at(-1)[1];assert.equal(romanRows.find(r=>r.kind==="chords").anchors[0].chord,"I");assert.equal(calls.filter(x=>x[0]==="aligned").at(-1)[4].chordDiagrams.shapes.I,"C");assert.ok(romanRows.some(r=>r.kind==="cue"));find(tree,n=>n.type==="Pressable"&&n.children.some(c=>c.props?.text==="Lectura por secciones")).props.onPress();tree=render(()=>SongReader({...romanProps,immersiveActive:true}));assert.equal(find(tree,n=>n.type?.name==="SectionReader").props.rows.find(r=>r.kind==="chords").anchors[0].chord,"I");

// Continuous score fits by default. Manual buttons start from the measured
// font, not the default preference, and pinch can opt out of automatic fit.
reset();tree=render(()=>SongReader(props));
let continuous=calls.filter(x=>x[0]==="aligned").at(-1)[4];
assert.equal(continuous.fitMode,"width");continuous.onFitFont(12.4);
tree=render(()=>SongReader(props));find(tree,n=>n.props.accessibilityLabel==="Aumentar tamaño de letra").props.onPress();
tree=render(()=>SongReader(props));let scoreCall=calls.filter(x=>x[0]==="aligned").at(-1);assert.equal(scoreCall[2],13.4);assert.equal(scoreCall[4].fitMode,"manual");
find(tree,n=>n.type==="Pressable"&&n.children.some(c=>c.props?.text==="Ajustar al ancho")).props.onPress();
tree=render(()=>SongReader({...props,notationMode:"es"}));continuous=calls.filter(x=>x[0]==="aligned").at(-1)[4];assert.equal(continuous.fitMode,"width");
continuous.onFontSizeChange(20);tree=render(()=>SongReader({...props,notationMode:"roman"}));scoreCall=calls.filter(x=>x[0]==="aligned").at(-1);assert.equal(scoreCall[2],20);assert.equal(scoreCall[4].fitMode,"manual");


// The capo label must use the same transposition as the score, not the catalog key.
const capoSong={...song,_studio:null,tone:"D",lyrics:"D      A\nCantemos",capo_key:"C",
 _capos:[{id:"alternative",capo_position:4,capo_key:"Bb"}]};
const figureCases=[
 {capo:"main",transpose:0,sounded:"D",label:"Capo 2 · Figuras en C",firstChord:"C"},
 {capo:"main",transpose:2,sounded:"E",label:"Capo 2 · Figuras en D",firstChord:"D"},
 {capo:"main",transpose:-2,sounded:"C",label:"Capo 2 · Figuras en A#",firstChord:"A#"},
 {capo:"alternative",transpose:2,sounded:"E",label:"Capo 4 · Figuras en C",firstChord:"C"},
 {capo:"none",transpose:2,sounded:"E",label:null,firstChord:"E"},
];
for(const {capo,transpose,sounded,label:expectedLabel,firstChord} of figureCases){
 reset();calls.length=0;
 tree=render(()=>SongReader({...props,song:capoSong,capo,transpose}));
 assert.ok(find(tree,n=>n.props.text===sounded));
 assert.equal(find(tree,n=>n.props.text?.includes("Figuras en"))?.props.text??null,expectedLabel);
 assert.equal(calls.filter(x=>x[0]==="aligned").at(-1)[1].find(r=>r.kind==="chords").anchors[0].chord,firstChord);
}
const minor={...capoSong,tone:"Am",capo_key:"G",lyrics:"Am     Em\nCantemos"};
reset();calls.length=0;tree=render(()=>SongReader({...props,song:minor,transpose:0}));
assert.ok(find(tree,n=>n.props.text==="Capo 2 · Figuras en Gm"));
assert.equal(calls.filter(x=>x[0]==="aligned").at(-1)[1].find(r=>r.kind==="chords").anchors[0].chord,"Gm");
reset();tree=render(()=>SongReader({...props,song:{...capoSong,capo_key:""},transpose:2}));
assert.ok(find(tree,n=>n.props.text==="Capo 2"));
assert.equal(find(tree,n=>n.props.text?.includes("Figuras en")),null);

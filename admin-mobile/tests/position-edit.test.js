"use strict";
const assert=require("node:assert/strict");
const {sourceRows,applyPosition,describePosition,script,editorDocument}=require("../src/position-edit");
const source="[Verso]\r\nA   G\r\nUna frase\r\n\r\n[Coro]\r\n(D)Otra (Em)letra";
assert.deepEqual(sourceRows(source).map(x=>x.sourceLine),[0,1,3,4,5]);
const event={type:"chord-position",row:1,anchor:1,position:14};
const next=applyPosition(source,event);
assert.equal(next,"[Verso]\r\n              G\r\n(A)Una frase\r\n\r\n[Coro]\r\n(D)Otra (Em)letra");
assert.equal(applyPosition(source,{...event,position:4}),source);
assert.throws(()=>applyPosition(source,{...event,row:2}),/Selecciona/);
assert.throws(()=>applyPosition(source,{...event,position:-1}),/inválida/);
assert.throws(()=>applyPosition(source,{...event,position:999}),/outside lyric/);
new Function(script);
const doc=editorDocument("<html><body>score</body></html>");
assert.match(doc,/<script>[\s\S]*position-editor-ready[\s\S]*<\/script><\/body><\/html>$/);
assert.ok(doc.startsWith("<html><body>score<script>"));
assert.match(script,/touchstart/);
assert.match(script,/capture:true,passive:false/);
assert.match(script,/chord-selected/);
console.log("Visual position bridge: canonical source mapping and safe draft-only edits.");

// Execute the real browser script with delayed font/bridge readiness, not just syntax.
const handlers={},messages=[],timers=[],overlays=[];
let scoreReady=false,bridgeReady=false;
const docMock={body:{append(el){overlays.push(el);}},head:{append(){}},createElement(){return{};},querySelector(){return scoreReady?{}:null;},addEventListener(type,fn){(handlers[type]||=[]).push(fn);}};
docMock.body.addEventListener=docMock.addEventListener;
const win={document:docMock,addEventListener(){},getComputedStyle(){return{fontSize:"15px"};},setTimeout(fn){timers.push(fn);return timers.length;},clearTimeout(){},get ReactNativeWebView(){return bridgeReady?{postMessage(value){messages.push(JSON.parse(value));}}:undefined;}};
const run=new Function("window","document",script);
run(win,docMock);
assert.equal(messages.length,0);
scoreReady=true;timers.shift()();assert.equal(messages.length,0);
bridgeReady=true;timers.shift()();assert.deepEqual(messages,[{type:"position-editor-ready",available:true}]);
run(win,docMock);assert.equal(handlers.touchstart.length,1,"Reinitialization must not duplicate gestures");
assert.equal(messages.length,2,"Native onLoadEnd can recover missed handshake");
// Real touch selection and drag dispatch over a measurable lyric line.
const textNode={nodeType:3,textContent:"Una frase"};
const lyric={firstChild:textNode,getBoundingClientRect(){return{left:0,top:30,height:18};},append(){}};
docMock.createElement=()=>({style:{},setAttribute(){},getBoundingClientRect(){return{width:5};},remove(){}});
docMock.createRange=()=>({i:0,setStart(n,i){this.i=i;},collapse(){},getBoundingClientRect(){return{left:this.i*10};}});
const score={classList:{contains:n=>n==="score-proportional"},children:[]};
const pair={parentElement:score,querySelector:()=>lyric};score.children.push(pair);
const note={getBoundingClientRect(){return{top:5,bottom:22};},textContent:"G",dataset:{position:"4"},classList:{add(){},remove(){}},closest:()=>pair,parentElement:{children:[]}};note.parentElement.children.push(note);
const touch=(x)=>({target:{closest:n=>n===".score-chord"?note:pair},touches:[{identifier:7,clientX:x,clientY:20}],changedTouches:[{identifier:7,clientX:x,clientY:20}],cancelable:true,preventDefault(){},stopPropagation(){}});
handlers.touchstart[0](touch(40));
assert.deepEqual(messages.at(-1),{type:"chord-selected",row:0,anchor:0,position:4,chord:"G"});
assert.equal(overlays.find(el=>el.className==="position-target").style.left,"40px");
handlers.touchmove[0](touch(60));
assert.equal(overlays.find(el=>el.className==="position-target").style.left,"60px");
assert.equal(overlays.find(el=>el.className==="position-ghost").textContent,"G");
handlers.touchend[0](touch(60));
assert.deepEqual(messages.at(-1),{type:"chord-position",row:0,anchor:0,position:6});
assert.equal(describePosition(source,event),"Posición libre · 5 espacios después de la letra");
assert.equal(describePosition(source,{...event,position:4}),"Letra «f» · posición 5");
assert.equal(describePosition(source,{...event,position:9}),"Final de la frase");
const webParser=require("../../song-chords");
for(const position of [0,1,4,9,14]){
 const request={...event,position};
 assert.equal(applyPosition(source,request),webParser.applyPosition(source,request));
 assert.equal(describePosition(source,request),webParser.describePosition(source,request));
}
// Same gesture implementation mounted directly in a browser panel.
const browserEvents={},browserMessages=[],removed=[];
const panel={addEventListener(type,fn){browserEvents[type]=fn;},removeEventListener(type){removed.push(type);},classList:{add(){},remove(){}}};
const controller=win.ShalomPositionGesture.mount(panel,m=>browserMessages.push(m),docMock.body);
browserEvents.touchstart(touch(40));browserEvents.touchmove(touch(60));browserEvents.touchend(touch(60));
assert.deepEqual(browserMessages,messages.slice(-2));
controller.destroy();assert.ok(removed.includes("touchstart"));assert.ok(removed.includes("pointermove"));
console.log("Visual editor: shared browser/native gesture and exact parser parity executed.");

"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const hooks=[];let cursor=0;
const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
const react={
 createElement:(type,props,...children)=>({type,props:props||{},children}),
 useState(initial){const i=cursor++;if(!(i in hooks))hooks[i]=initial;return [hooks[i],v=>{hooks[i]=typeof v==="function"?v(hooks[i]):v;}]},
 useRef(initial){const i=cursor++;return hooks[i]||(hooks[i]={current:initial});},
 useMemo(fn,deps){const i=cursor++;if(!same(hooks[i]?.deps,deps))hooks[i]={deps,value:fn()};return hooks[i].value;},
 useLayoutEffect(fn,deps){const i=cursor++;if(!same(hooks[i]?.deps,deps)){hooks[i]?.cleanup?.();hooks[i]={deps,cleanup:fn()};}},
 useEffect(fn,deps){react.useLayoutEffect(fn,deps);}
};
const actual=name=>require(path.join(__dirname,"../src",name));
const modules={
 react,"react-native":{View:"View",Text:"Text",ScrollView:"ScrollView",useWindowDimensions:()=>({height:800})},
 "../styles":{S:{},C:{}}, "../score":{renderLines:()=>[]},
 "../chords":{sourceRows:value=>[{row:{kind:"plain",text:value}}]},
 "../chord-notation":{displayRows:r=>r},"react-native-webview":{WebView:"WebView"},
 "../web-score-html":{scoreHtml:rows=>JSON.stringify(rows)},"../score-reader-assets":{},
 "../position-edit":{editorDocument:html=>"editor:"+html,script:"gesture"},
 "../pasted-score":actual("pasted-score"),"../score-preview-viewport":actual("score-preview-viewport")
};
const mod={exports:{}};
new Function("require","module",fs.readFileSync(path.join(__dirname,"../src/components/ScorePreview.js"),"utf8"))(name=>{assert.ok(name in modules,name);return modules[name]},mod);
const events=[],injected=[];
const render=(value,pasteRequest)=>{cursor=0;return mod.exports({value,embedded:true,onPosition:m=>events.push(m.type),onSelection:m=>events.push(m.type),onReady:r=>events.push(r),pasteRequest,onPastedPositions:m=>events.push(m.type)});};
const message=(view,data)=>view.props.onMessage({nativeEvent:{data:JSON.stringify(data)}});
const old=render("G"),current=render("D");
assert.notEqual(old.props.key,current.props.key);
assert.equal(current.props.containerStyle.height,440);
current.props.ref.current={injectJavaScript:s=>injected.push(s)};
old.props.onLoadEnd();old.props.onError();message(old,{type:"position-editor-ready",available:true});
assert.deepEqual(events,[]);assert.deepEqual(injected,[]);
current.props.onLoadEnd();assert.deepEqual(injected,["gesture"]);
message(current,{type:"position-editor-ready",available:true});message(current,{type:"lyric-selected",row:0,position:1});
assert.deepEqual(events,[true,"lyric-selected"]);
const requested=render("D",{id:9,rows:[]});
assert.equal(requested.props.key,current.props.key);
assert.ok(injected[1].includes("measurePastedScore"));
message(requested,{type:"pasted-score-positions",id:9,positions:[]});
assert.deepEqual(events,[true,"lyric-selected","pasted-score-positions"]);
current.props.onRenderProcessGone();assert.deepEqual(events,[true,"lyric-selected","pasted-score-positions",false]);
assert.equal(render("D").type,"View");
console.log("Admin native score preview: bounded layout, stale events isolated, current readiness and fallback verified.");

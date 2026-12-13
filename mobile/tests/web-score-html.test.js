const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const {parseSong,transposeOne}=require("../src/chords");
const {scoreHtml,scoreMarkup,estimateScoreHeight,wrapScoreColumns}=require("../src/web-score-html");

const context={window:{}};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,"../../song-chords.js"),"utf8"),context);
const web=context.window.ShalomChords;
const source=[
 "[Verso 1]",
 "G                  D",
 "Ahí en la Eucaristía",
 "   C       Am     D",
 "Está tu presencia, Señor",
 "G                  D",
 "Ahí en la Eucaristía",
 "     C              Am      D",
 "Está la prueba de que tú vives, Cristo",
 "",
 "[Coro]",
 "G         Em",
 "Tu cuerpo, tu sangre",
 "   C  Am      C  D",
 "Me da vida, Señor, me da vida"
].join("\n");
const decode=s=>s.replace(/&amp;/g,"&").replace(/&lt;/g,"<")
 .replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#039;/g,"'");
const pairs=markup=>[...markup.matchAll(/<span class="chord-line">([\s\S]*?)<\/span><span class="lyric-line">([\s\S]*?)<\/span>/g)]
 .map(m=>({chordLine:decode(m[1]),lyricLine:decode(m[2])}));

for(const shift of [0,2,-3]){
 const rows=parseSong(source,shift);
 const actual=scoreMarkup(rows);
 const website=web.render(source,{transpose:chord=>transposeOne(chord,shift)});
 assert.deepEqual(pairs(actual),pairs(website),
  "Android Chromium must receive exactly the same chord and lyric strings as SHALOM web/admin");
 assert.equal(pairs(actual)[0].chordLine.indexOf(shift===0?"D":shift===2?"E":"B"),19,
  "The second chord must stay at the same saved character column after transposing");
 assert.equal(pairs(actual)[0].lyricLine,"Ahí en la Eucaristía");
 for(const fontSize of [13,15,18,22]){
  const html=scoreHtml(rows,fontSize);
  assert.match(html,new RegExp("font-size:"+fontSize+"px"),"Font-size buttons update one shared CSS font");
  assert.match(html,/font-family:"Courier New",Courier,monospace!important/,
   "The exact same font stack as website/admin");
  assert.match(html,/font-variant-ligatures:none/);
  assert.match(html,/letter-spacing:0!important/);
  assert.match(html,/white-space:pre!important/,"Chord and lyric rows preserve all original spaces");
  assert.match(html,/overflow-x:auto/,"Long lines scroll horizontally without rewrapping");
  assert.match(html,/class="score-scroll"/);
  assert.match(html,/window.ReactNativeWebView.postMessage/,
   "Native container gets actual Chromium layout height");
  assert.ok(estimateScoreHeight(rows,fontSize)>100);
 }
}
const dangerous=parseSong("[Coro]\nG  D\n<tag> & malicioso \"texto\" 'sí'");
const safe=scoreHtml(dangerous,15);
assert.ok(safe.includes("&lt;tag&gt; &amp; malicioso &quot;texto&quot; &#039;sí&#039;"));
assert.ok(!safe.includes("<tag>"));
assert.match(safe,/Content-Security-Policy/,"Embedded offline page forbids remote resources");
assert.match(safe,/default-src &#39;none&#39;/);
const blank=scoreHtml(parseSong(""),15);
assert.ok(estimateScoreHeight(parseSong(""),15)>=80);
assert.doesNotMatch(blank,/<iframe|<img|https?:\/\//i);
const bridge=fs.readFileSync("src/aligned-score-ui.js","utf8");
assert.match(bridge,/const source=useMemo\(\(\)=>\(\{html\}\),\[html\]\)/,"Keep the bundled document source stable on height updates");
assert.match(bridge,/\bsource,\s*originWhitelist/,"Use bundled HTML, never the public URL");
assert.match(bridge,/scrollEnabled:false/,"Native outer screen controls vertical scrolling");
assert.match(bridge,/onError:\(\)=>\{if\(latestSource\.current===source\)setFailed\(true\);\}/,"Keep a fallback for devices without WebView");
assert.match(bridge,/LegacyScore/,"Keep readable native fallback");
assert.match(bridge,/scoreHtml\(rows,safeFont,\{mode:fitMode,height:fitHeight,chordTapSource:diagramsEnabled\?chordTapSource:null\},scoreAssets\)/);
console.log("SHALOM: native offline browser text matches web/admin chords and lyrics at all font sizes.");

const longChords="A              Em A7                Dm        B7",longLyric="Rey coronado de amor, de justicia y de paz eterna";
const wrapped=wrapScoreColumns(longChords,longLyric,20);
assert.ok(wrapped.length>1);
assert.equal(wrapped.map(p=>p.chords).join(""),longChords);
assert.equal(wrapped.map(p=>p.lyric).join(""),longLyric);
assert.ok(wrapped.every(p=>p.chords.length<=20&&p.lyric.length<=20));
for(const [a,b] of [["G     Am7    D","Letra sin espacios"],["  F#maj7", "Un nombre"],["", "Una frase sin acordes"],["A", ""],["", ""]]){
 const chunks=wrapScoreColumns(a,b,8);assert.equal(chunks.map(x=>x.chords).join(""),a);assert.equal(chunks.map(x=>x.lyric).join(""),b);
}
assert.deepEqual(wrapScoreColumns("A        Em A7","Emmanuel, Pan que das vida",15).map(p=>p.chords).join(""),"A        Em A7");
const auto=scoreHtml([{kind:"chords",chordLine:longChords,lyricLine:longLyric}],15,{mode:"auto",height:400});
assert.match(auto,/target.scrollWidth<=width\+1/);
assert.match(auto,/target.scrollLeft=0/);
assert.match(auto,/fitWrapped\(zoom\)/);
assert.match(auto,/-webkit-text-size-adjust:none/);
assert.match(bridge,/textZoom:100/);
console.log("Aligned overflow projection preserves both original rows and measures the actual visible width.");

const localAssets=require("../src/score-reader-assets");
const inter=scoreHtml(parseSong(source,2,true),15,{mode:"auto",height:400},localAssets);
assert.match(inter,/data-chord-anchors=/);
assert.ok(inter.includes("data:font/woff2;base64,"+localAssets.font));
assert.match(inter,/class="score-scroll" style="visibility:hidden"/);
assert.match(inter,/min:12,max:15/);
assert.match(inter,/target.style.visibility="";scheduleMeasure/);
for(const match of inter.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(match[1]);
console.log("Inter: local font, bounded section fit, atomic reveal and safe script syntax.");

assert.match(inter,/if\(interScore\)ShalomScoreReader\.relayout\(interScore\);scheduleMeasure\(\)/,"Manual pinch recalculates exact proportional chord geometry");

const widthDocument=scoreHtml(parseSong(source,0,true),15,{mode:"width"},localAssets);
assert.match(widthDocument,/var fitMode="width";var fitHeight=0/);
assert.match(widthDocument,/result&&!result.fits&&fitMode==="width"/);
assert.match(widthDocument,/min:10,max:12/);
for(const match of widthDocument.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(match[1]);
// Simulate successive native renders; a new notation must get a new
// WebView identity, and messages from its predecessor must be ignored.
const scoreModule={exports:{}},hooks=[];let index=0;
const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
const react={createElement:(type,props,...children)=>({type,props,children}),
 useMemo(fn,deps){const i=index++;if(!same(hooks[i]?.deps,deps))hooks[i]={deps,value:fn()};return hooks[i].value;},
 useRef(value){const i=index++;return hooks[i]||(hooks[i]={current:value});},
 useState(value){const i=index++;if(!(i in hooks))hooks[i]=typeof value==="function"?value():value;return [hooks[i],next=>{hooks[i]=typeof next==="function"?next(hooks[i]):next;}];},
 useLayoutEffect(fn,deps){const i=index++;if(!same(hooks[i]?.deps,deps)){hooks[i]?.cleanup?.();hooks[i]={deps,cleanup:fn()};}},
 useEffect(fn,deps){react.useLayoutEffect(fn,deps);}};
vm.runInNewContext(bridge,{module:scoreModule,require:name=>name==="react"?react:name==="react-native"?{View:"View",Text:"Text",StyleSheet:{create:x=>x}}:name==="react-native-webview"?{WebView:"WebView"}:name==="./aligned-score-legacy-ui"?"Legacy":name==="./guitar-diagram-ui"?"Diagram":require("../src/"+name.slice(2))});
let fitted=[];const renderScore=rows=>{index=0;return scoreModule.exports({rows,fitMode:"width",onFitFont:v=>fitted.push(v)}).children[0].props;};
const oldScore=renderScore(parseSong(source,0,true)),currentScore=renderScore(parseSong(source,2,true));
assert.notEqual(oldScore.key,currentScore.key);
oldScore.onMessage({nativeEvent:{data:JSON.stringify({type:"score-fit",fontSize:11})}});assert.equal(fitted.length,0);
currentScore.onMessage({nativeEvent:{data:JSON.stringify({type:"score-fit",fontSize:13})}});assert.deepEqual(fitted,[13]);
assert.equal(renderScore(parseSong(source,2,true)).key,currentScore.key);

// Errors from a replaced document must not replace the active score.
oldScore.onError();assert.equal(renderScore(parseSong(source,2,true)).key,currentScore.key);
// A current document failure must still offer the readable native fallback.
currentScore.onError();index=0;
const fallback=scoreModule.exports({rows:parseSong(source,2,true),fitMode:"width",onFitFont:v=>fitted.push(v)});
assert.ok(fallback.children.some(child=>child.type==="Legacy"));

// Release Hermes may not expose JavaScript source for functions. Bundled
// documents must not call either helper's runtime toString method.
const {chooseFitFont}=require("../src/section-reader-core");
assert.equal(typeof localAssets.documentHelpers,"string");
const helpers=new Function(localAssets.documentHelpers+"return {chooseFitFont,wrapScoreColumns}")();
assert.equal(helpers.chooseFitFont(12,15,n=>n<=13),13);
assert.deepEqual(helpers.wrapScoreColumns("G  D","Una frase",4),wrapScoreColumns("G  D","Una frase",4));
const originalFit=chooseFitFont.toString,originalWrap=wrapScoreColumns.toString;
try{
 chooseFitFont.toString=wrapScoreColumns.toString=()=>{throw Error("Hermes does not expose source");};
 const nativeDocument=scoreHtml(parseSong(source,0,true),15,{mode:"width"},localAssets);
 assert.ok(nativeDocument.includes(localAssets.documentHelpers));
 for(const match of nativeDocument.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(match[1]);
}finally{chooseFitFont.toString=originalFit;wrapScoreColumns.toString=originalWrap;}
console.log("Release-safe reader: canonical helpers bundled at build time, independent of runtime function serialization.");

"use strict";
const assert=require("node:assert/strict"),vm=require("node:vm");
const {diagramFor,visibleShapes,diagramTitle,windowPosition}=require("../src/guitar-diagram");
const {parseSong}=require("../src/chords");
const {projectReaderRows}=require("../src/reader-notation");
const {scoreHtml}=require("../src/web-score-html");
const tapSource=require("../src/score-chord-tap");

const am=diagramFor("Am");
assert.deepEqual(am.frets,[-1,0,2,2,1,0]);
assert.deepEqual(am.fingers,[0,0,2,3,1,0]);
assert.deepEqual(diagramFor("Lam"),am);
assert.deepEqual(diagramFor("B♭m"),diagramFor("A#m"));
assert.equal(diagramTitle("Am"),"La menor");
assert.equal(diagramTitle("F#"),"Fa sostenido mayor");
assert.equal(diagramFor("C13"),null);
assert.equal(diagramFor("C/D"),null);
am.frets[1]=99;
assert.equal(diagramFor("Am").frets[1],0);

const tuning=[40,45,50,55,59,64],notes=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
for(const [root,n] of notes.map((x,i)=>[x,i]))for(const minor of [false,true]){
 const shape=diagramFor(root+(minor?"m":""));
 const pitches=shape.frets.flatMap((f,i)=>f<0?[]:[(tuning[i]+f)%12]);
 assert.equal(pitches[0],n,"root bass "+root);
 assert.deepEqual([...new Set(pitches)].sort(),[n,(n+(minor?3:4))%12,(n+7)%12].sort());
 assert.ok(shape.frets.every((f,i)=>f<=0?shape.fingers[i]===0:shape.fingers[i]>=1&&shape.fingers[i]<=4));
 if(shape.barre)assert.ok(shape.barre.fret>=1&&shape.barre.first<shape.barre.last);
}
const source="[Verso]\n(G)Una (Am)frase\n(G/B)Otra línea\n\nAm G";
for(const shift of [-3,0,2,9])for(const mode of ["en","es","roman"]){
 const canonical=parseSong(source,shift,true);
 const displayed=projectReaderRows(canonical,source,shift,mode,"G");
 const before=JSON.stringify(displayed);
 const symbols=visibleShapes(displayed,canonical);
 displayed[1].anchors.forEach((a,i)=>assert.equal(symbols[a.chord],canonical[1].anchors[i].chord));
 assert.equal(JSON.stringify(displayed),before);
}
assert.deepEqual(visibleShapes([{kind:"chordsOnly",text:"I I"}],[{kind:"chordsOnly",text:"C D"}]),{I:null});
assert.equal(windowPosition({x:12,y:100,width:15,height:16},304,220,320,720).below,true);
const bottom=windowPosition({x:292,y:661,width:20,height:16},304,220,320,720);
assert.equal(bottom.below,false);
assert.ok(bottom.left>=8&&bottom.left+304<=312);

// A bridge smoke test covers hit-testing, whitespace, and gestures without using the network.
const rows=parseSong(source,0,true);
assert.ok(!scoreHtml(rows,16).includes("chord-tap"));
assert.ok(scoreHtml(rows,16,{chordTapSource:tapSource}).includes("chord-tap"));
const handlers={},messages=[];
const rect={left:20,top:35,right:50,bottom:54,width:30,height:19};
const chord={textContent:"Am",closest:()=>chord,getBoundingClientRect:()=>rect};
const host={addEventListener:(k,f)=>{handlers[k]=f;},querySelectorAll:()=>[]};
vm.runInNewContext(tapSource,{document:{getElementById:()=>host},window:{ReactNativeWebView:{postMessage:s=>messages.push(JSON.parse(s))}},MutationObserver:class{observe(){}}});
handlers.click({target:{closest:()=>null},detail:1});
assert.equal(messages.length,0);
handlers.click({target:chord,detail:1});
assert.deepEqual(messages.pop(),{type:"chord-tap",label:"Am",x:20,y:35,width:30,height:19});
handlers.touchstart({touches:[{},{}]});
handlers.click({target:chord,detail:1});
assert.equal(messages.length,0);
handlers.keydown({target:chord,key:"Enter",preventDefault(){}});
assert.equal(messages.pop().label,"Am");
console.log("Digitación: 24 tonalidades, capo/transposición, notaciones, ficha y gestos comprobados.");

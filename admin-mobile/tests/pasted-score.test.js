"use strict";
const assert=require("node:assert/strict"),vm=require("node:vm");
const {pastedRows,applyPastedPositions,measurePastedRequest}=require("../src/pasted-score");
const {sourceRows}=require("../src/chords");
const verse="Hoy es el día";
const source=["[Verso 1]"," ".repeat(18)+"E",verse,"","[Intro]","E  A","","(B)Ya anclado","\tG","Una línea con tabulador","    D","Una(B) mezcla"].join("\r\n");
const rows=pastedRows(source);
assert.equal(rows.length,1);
assert.equal(rows[0].anchors[0].position,18);
const pixelWidth=s=>Array.from(s).reduce((n,c)=>n+(/\s/.test(c)?9:c==="l"||c==="i"?9:18),0);
let message;
const request=measurePastedRequest({id:1,rows});
vm.runInNewContext(request,{
 document:{createElement:()=>({getContext:()=>({measureText:s=>({width:pixelWidth(s)})})})},
 window:{ReactNativeWebView:{postMessage:s=>{message=JSON.parse(s);}}}
});
assert.equal(message.id,1);
assert.equal(message.type,"pasted-score-positions");
assert.ok(message.positions[0][0]<18);
const converted=applyPastedPositions(source,rows,message.positions);
assert.equal(sourceRows(converted)[1].row.lyricLine,verse);
assert.deepEqual(sourceRows(converted)[1].row.anchors,[{position:message.positions[0][0],chord:"E"}]);
assert.equal(converted.split("\r\n").slice(2).join("\r\n"),source.split("\r\n").slice(3).join("\r\n"));
assert.equal(applyPastedPositions(source,rows,[[18]]),source);
assert.throws(()=>applyPastedPositions(source,rows,[[99]]),/inválida/);
const dual="        C#m                   A\nTe abro de par en par las puertas";
const moved=applyPastedPositions(dual,pastedRows(dual),[[8,22]]);
assert.deepEqual(sourceRows(moved)[0].row.anchors,[{position:8,chord:"C#m"},{position:22,chord:"A"}]);
assert.equal(sourceRows(moved)[0].row.lyricLine,"Te abro de par en par las puertas");
assert.doesNotMatch(measurePastedRequest({id:2,rows:[{lyric:"</script>"}]}),/<\/script>/);
const accented="      G\nMari\u0301a canta";
assert.throws(()=>applyPastedPositions(accented,pastedRows(accented),[[4]]),/inválida/);
assert.equal(applyPastedPositions(accented,pastedRows(accented),[[5]]),"Mari\u0301(G)a canta");
const originalSegmenter=Intl.Segmenter;
try{
 Intl.Segmenter=undefined;
 assert.ok(!pastedRows(accented)[0].stops.includes(4));
}finally{Intl.Segmenter=originalSegmenter;}
console.log("Pasted score preserves lyric text, musical symbols, original inline anchors and line endings.");

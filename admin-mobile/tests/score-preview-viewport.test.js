"use strict";
const assert=require("node:assert/strict");
const {requestViewport,receiveViewport}=require("../src/score-preview-viewport");
const initial={font:15,fitWidth:true,viewRevision:0};
let view=requestViewport(null,initial);
view=receiveViewport(view,{type:"score-fit",fontSize:12.5});
assert.equal(view.font,12.5);assert.equal(view.fitWidth,true);
view=receiveViewport(view,{type:"score-zoom",fontSize:23.4});
assert.equal(view.fitWidth,false);assert.equal(view.font,23.4);
// Repeated document render for pending, confirmation, cancellation and undo.
for(let i=0;i<4;i++){assert.equal(requestViewport(view,initial),view);assert.equal(view.font,23.4);assert.equal(view.fitWidth,false);}
assert.equal(receiveViewport(view,{type:"score-fit",fontSize:12}),view);
assert.equal(receiveViewport(view,{type:"score-height",height:800}),view);
assert.equal(receiveViewport(view,{type:"score-zoom",fontSize:NaN}),view);
view=requestViewport(view,{...initial,viewRevision:1});
assert.equal(view.fitWidth,true);assert.equal(view.font,15);
view=requestViewport(view,{font:25,fitWidth:false,viewRevision:2});
assert.equal(view.font,25);assert.equal(view.fitWidth,false);
console.log("Preview viewport retains pinch zoom across draft edits and explicit controls reset it.");

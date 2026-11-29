"use strict";
const {parseSong,chordRow,moveChord}=require("./chords");
// Display row indices are mapped back to the canonical source line. A stacked
// pair consumes two source lines; section markers and blanks consume one.
function sourceRows(value){
 const lines=String(value??"").replace(/\r\n?/g,"\n").replaceAll("\t","    ").split("\n");
 let line=0;
 return parseSong(value,0,true).map(row=>{
  const index=line;line+=row.kind==="chords"&&chordRow(lines[index])?2:1;
  return {row,sourceLine:index};
 });
}
function applyPosition(value,message){
 if(!message||message.type!=="chord-position"||![message.row,message.anchor,message.position].every(Number.isSafeInteger)||message.row<0||message.anchor<0||message.position<0)throw Error("Selección de acorde inválida.");
 const entry=sourceRows(value)[message.row];
 if(!entry||entry.row.kind!=="chords"||!entry.row.anchors[message.anchor])throw Error("Selecciona un acorde de la letra.");
 return moveChord(value,entry.sourceLine,message.anchor,message.position);
}
// This is an editor-only bridge over the canonical Inter reader. It uses
// measured glyph positions and never modifies the saved song in the WebView.
// Keep the source literal: Hermes may not retain Function.prototype.toString source.
const script=String.raw`(function interaction(){
 const doc=document;
 if(window.ShalomPositionEditor){window.ShalomPositionEditor.report();return;}
 const css=doc.createElement("style");
 css.textContent=".score-proportional .score-pair{padding-right:56px}.score-proportional .score-chord{touch-action:none;pointer-events:auto;cursor:grab;z-index:2}.score-proportional .score-chord.position-selected{outline:2px solid currentColor;outline-offset:3px;border-radius:3px;background:#204535}.score-proportional{user-select:none;-webkit-user-select:none}.score-proportional .score-lyric{min-height:1em}.position-target{position:absolute;pointer-events:none;width:2px;background:#69cba7;z-index:3}";
 doc.head.append(css);
 let selected=null,drag=null;
 const post=value=>{const bridge=window.ReactNativeWebView;if(!bridge||typeof bridge.postMessage!=="function")return false;bridge.postMessage(JSON.stringify(value));return true;};
 const chordNote=e=>e.target.closest?.(".score-chord");
 const pairOf=e=>e.target.closest?.(".score-pair");
 function clear(){if(selected)selected.note.classList.remove("position-selected");selected=null;}
 function choose(note){
  const pair=note.closest(".score-pair"),score=pair?.parentElement;
  if(!score?.classList.contains("score-proportional"))return false;
  clear();
  selected={note,pair,row:Array.from(score.children).indexOf(pair),anchor:Array.from(note.parentElement.children).indexOf(note)};
  note.classList.add("position-selected");
  post({type:"chord-selected",row:selected.row,anchor:selected.anchor,position:Number(note.dataset.position),chord:note.textContent});
  return true;
 }
 function atX(pair,x){
  const lyric=pair.querySelector(".score-lyric"),node=lyric.firstChild;
  if(!node||node.nodeType!==3)return 0;
  const text=node.textContent,range=doc.createRange(),origin=lyric.getBoundingClientRect().left;
  const probe=doc.createElement("span");probe.textContent="\u00a0";probe.style.display="inline-block";lyric.append(probe);
  const space=Math.max(1,probe.getBoundingClientRect().width);probe.remove();
  function point(i){range.setStart(node,i);range.collapse(true);return range.getBoundingClientRect().left;}
  const end=point(text.length);
  if(x>=end)return text.length+Math.min(128,Math.max(0,Math.round((x-end)/space)));
  if(x<=origin)return 0;
  let best=0,distance=Infinity;
  for(let i=0;i<=text.length;i++){
   if(i>0&&i<text.length&&/[\uD800-\uDBFF]/.test(text[i-1])&&/[\uDC00-\uDFFF]/.test(text[i]))continue;
   const d=Math.abs(point(i)-x);if(d<distance){distance=d;best=i;}
  }
  return best;
 }
 function send(x){
  if(!selected)return;
  const {pair,row,anchor}=selected,position=atX(pair,x);
  post({type:"chord-position",row,anchor,position});
 }
 function stop(e){if(e.cancelable)e.preventDefault();e.stopPropagation();}
 // Capture native touch events before the horizontal scroll container.
 // Two-finger zoom remains owned by the common score reader.
 doc.addEventListener("touchstart",e=>{
  if(e.touches.length!==1){drag=null;return;}
  const t=e.changedTouches[0],note=chordNote(e);
  if(note&&choose(note)){drag={id:t.identifier,x:t.clientX,y:t.clientY,tap:false};stop(e);}
  else if(selected&&pairOf(e)===selected.pair)drag={id:t.identifier,x:t.clientX,y:t.clientY,tap:true};
  else drag=null;
 },{capture:true,passive:false});
 doc.addEventListener("touchmove",e=>{
  if(e.touches.length!==1){drag=null;return;}
  if(drag&&!drag.tap)stop(e);
 },{capture:true,passive:false});
 doc.addEventListener("touchend",e=>{
  if(!drag)return;
  const t=Array.from(e.changedTouches).find(t=>t.identifier===drag.id);
  if(!t)return;
  const d=drag;drag=null;
  if(d.tap){if(Math.hypot(t.clientX-d.x,t.clientY-d.y)<9){stop(e);send(t.clientX);}return;}
  stop(e);
  if(selected&&Math.hypot(t.clientX-d.x,t.clientY-d.y)>5)send(t.clientX);
 },{capture:true,passive:false});
 doc.addEventListener("touchcancel",()=>{drag=null;},{capture:true});
 // Mouse / stylus accessibility without duplicating synthesized touch events.
 doc.addEventListener("pointerdown",e=>{
  if(e.pointerType==="touch")return;
  const note=chordNote(e);
  if(note&&choose(note)){drag={id:e.pointerId,x:e.clientX,y:e.clientY};note.setPointerCapture?.(e.pointerId);stop(e);}
  else if(selected&&pairOf(e)===selected.pair)send(e.clientX);
 });
 doc.addEventListener("pointerup",e=>{
  if(e.pointerType==="touch"||!drag||drag.id!==e.pointerId)return;
  const d=drag;drag=null;if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>5)send(e.clientX);
 });
 doc.addEventListener("pointercancel",e=>{if(e.pointerType!=="touch")drag=null;});
 let readinessTimer=null;
 function report(){
  if(readinessTimer!==null)window.clearTimeout(readinessTimer);
  let attempts=0;
  function check(){
   readinessTimer=null;
   const available=!!doc.querySelector(".score-proportional");
   if(available&&post({type:"position-editor-ready",available:true}))return;
   if(++attempts>=30){post({type:"position-editor-ready",available:false});return;}
   readinessTimer=window.setTimeout(check,100);
  }
  check();
 }
 window.ShalomPositionEditor=Object.freeze({report});
 report();
})();true;`;
// The script is static, never constructed from song lyrics. Include it in the
// local HTML itself so it does not depend on WebView on-load injection timing.
function editorDocument(html){
 if(typeof html!=="string"||!html.endsWith("</body></html>"))throw Error("Documento musical inválido.");
 return html.slice(0,-14)+"<script>"+script+"</script></body></html>";
}
module.exports={sourceRows,applyPosition,script,editorDocument};

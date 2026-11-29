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
function interaction(){
 const doc=document;
 const css=doc.createElement("style");
 css.textContent=".score-pair{padding-right:96px}.score-chord{touch-action:none;cursor:grab}.score-chord.position-selected{outline:1px solid currentColor;outline-offset:3px;border-radius:3px}.score-proportional{user-select:none;-webkit-user-select:none}";
 doc.head.append(css);
 let selected=null,drag=null;
 const chordNote=e=>e.target.closest?.(".score-chord");
 const pairOf=e=>e.target.closest?.(".score-pair");
 function clear(){if(selected)selected.note.classList.remove("position-selected");selected=null;}
 function choose(note){
  const pair=note.closest(".score-pair"),score=pair?.parentElement;
  if(!score?.classList.contains("score-proportional"))return;
  clear();
  selected={note,pair,row:Array.from(score.children).indexOf(pair),anchor:Array.from(note.parentElement.children).indexOf(note)};
  note.classList.add("position-selected");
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
  clear();
  window.ReactNativeWebView?.postMessage(JSON.stringify({type:"chord-position",row,anchor,position}));
 }
 doc.addEventListener("pointerdown",e=>{
  const note=chordNote(e);
  if(note){
   choose(note);
   drag={id:e.pointerId,x:e.clientX,y:e.clientY};
   note.setPointerCapture?.(e.pointerId);
   e.preventDefault();
  }else if(selected&&pairOf(e)===selected.pair){
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,tap:true};
  }else{clear();drag=null;}
 });
 doc.addEventListener("pointerup",e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const d=drag;drag=null;
  if(d.tap){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<8)send(e.clientX);return;}
  if(!selected)return;
  const rect=selected.pair.getBoundingClientRect();
  if(Math.abs(e.clientX-d.x)>5&&e.clientY>=rect.top-32&&e.clientY<=rect.bottom+32)send(e.clientX);
 });
 doc.addEventListener("pointercancel",()=>{drag=null;});
}
const script="("+interaction.toString()+")();true;";
module.exports={sourceRows,applyPosition,script};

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
// Describe the exact stored character boundary, independently of screen pixels.
function describePosition(value,message){
 const row=sourceRows(value)[message.row]?.row;
 if(row?.kind!=="chords"||!Number.isSafeInteger(message.position)||message.position<0)throw Error("Posición inválida");
 const lyric=row.lyricLine,p=message.position;
 if(p>=lyric.length)return p===lyric.length?"Final de la frase":"Posición libre · "+(p-lyric.length)+" espacios después de la letra";
 const character=Array.from(lyric.slice(p))[0];
 return character===" "?"Espacio entre palabras · posición "+(p+1):"Letra «"+character+"» · posición "+(p+1);
}
// This is an editor-only bridge over the canonical Inter reader. It uses
// measured glyph positions and never modifies the saved song in the WebView.
// Keep the source literal: Hermes may not retain Function.prototype.toString source.
const script=String.raw`(function interaction(){
 const doc=document;
 if(window.ShalomPositionEditor){window.ShalomPositionEditor.report();return;}
 const css=doc.createElement("style");
 css.textContent=".score-proportional .score-pair{padding-right:56px}.score-proportional .score-chord{touch-action:none;pointer-events:auto;cursor:grab;z-index:2}.score-proportional .score-chord.position-selected{outline:2px solid currentColor;outline-offset:3px;border-radius:3px;background:#204535}.score-proportional{user-select:none;-webkit-user-select:none}.score-proportional .score-lyric{min-height:1em}.position-target{position:fixed;pointer-events:none;z-index:20;background:rgba(105,203,167,.28);border-left:1px solid #69cba7;box-sizing:border-box;border-radius:2px}.position-guide{position:fixed;pointer-events:none;z-index:20;width:1px;background:#69cba7}.position-ghost{position:fixed;pointer-events:none;z-index:21;color:#69cba7;background:#204535;border:1px solid #69cba7;border-radius:4px;padding:1px 3px;font-family:Inter,sans-serif;font-weight:700;white-space:nowrap}";
 doc.head.append(css);
 let selected=null,drag=null,guide=null,target=null,ghost=null,shownPosition=null,showGhost=false;
 function hideGuide(){
  for(const item of [guide,target,ghost])item?.remove();
  guide=target=ghost=null;shownPosition=null;showGhost=false;
 }
 const post=value=>{const bridge=window.ReactNativeWebView;if(!bridge||typeof bridge.postMessage!=="function")return false;bridge.postMessage(JSON.stringify(value));return true;};
 const chordNote=e=>e.target.closest?.(".score-chord");
 const pairOf=e=>e.target.closest?.(".score-pair");
 function clear(){hideGuide();if(selected)selected.note.classList.remove("position-selected");selected=null;}
 function choose(note){
  const pair=note.closest(".score-pair"),score=pair?.parentElement;
  if(!score?.classList.contains("score-proportional"))return false;
  clear();
  selected={note,pair,row:Array.from(score.children).indexOf(pair),anchor:Array.from(note.parentElement.children).indexOf(note)};
  note.classList.add("position-selected");
  drawGuide(Number(note.dataset.position),false);
  post({type:"chord-selected",row:selected.row,anchor:selected.anchor,position:Number(note.dataset.position),chord:note.textContent});
  return true;
 }
 function geometry(pair){
  const lyric=pair.querySelector(".score-lyric"),node=lyric.firstChild;
  if(!node||node.nodeType!==3)return null;
  const text=node.textContent,range=doc.createRange(),origin=lyric.getBoundingClientRect().left;
  const probe=doc.createElement("span");probe.textContent="\u00a0";probe.style.display="inline-block";lyric.append(probe);
  const space=Math.max(1,probe.getBoundingClientRect().width);probe.remove();
  function point(i){range.setStart(node,i);range.collapse(true);return range.getBoundingClientRect().left;}
  const end=point(text.length);
  return {text,point,end,origin,space,lyric};
 }
 function atX(pair,x){
  const g=geometry(pair);if(!g)return 0;
  const {text,point,end,origin,space}=g;
  if(x>=end)return text.length+Math.min(128,Math.max(0,Math.round((x-end)/space)));
  if(x<=origin)return 0;
  let best=0,distance=Infinity;
  for(let i=0;i<=text.length;i++){
   if(i>0&&i<text.length&&/[\uD800-\uDBFF]/.test(text[i-1])&&/[\uDC00-\uDFFF]/.test(text[i]))continue;
   const d=Math.abs(point(i)-x);if(d<distance){distance=d;best=i;}
  }
  return best;
 }
 function drawGuide(position,moving){
  if(!selected)return;
  const g=geometry(selected.pair);if(!g)return;
  const {text,point,end,space,lyric}=g;
  const line=lyric.getBoundingClientRect(),note=selected.note.getBoundingClientRect();
  const x=position>=text.length?end+(position-text.length)*space:point(position);
  const character=Array.from(text.slice(position))[0]||"";
  const width=position<text.length?Math.max(2,point(position+character.length)-x):2;
  function element(current,className){if(current)return current;const el=doc.createElement("span");el.className=className;el.setAttribute("aria-hidden","true");doc.body.append(el);return el;}
  guide=element(guide,"position-guide");target=element(target,"position-target");
  const place=(el,left,top,w,h)=>Object.assign(el.style,{left:left+"px",top:top+"px",width:w+"px",height:h+"px"});
  place(guide,x,note.bottom,1,Math.max(2,line.top-note.bottom));
  place(target,x,line.top,width,line.height);
  if(moving){ghost=element(ghost,"position-ghost");ghost.textContent=selected.note.textContent;Object.assign(ghost.style,{left:x+"px",top:note.top+"px",fontSize:window.getComputedStyle(selected.note).fontSize});}
  else if(ghost){ghost.remove();ghost=null;}
  shownPosition=position;showGhost=moving;
 }
 function redraw(){if(selected&&shownPosition!==null)drawGuide(shownPosition,showGhost);}
 doc.addEventListener("scroll",redraw,true);
 window.addEventListener("resize",redraw);
 function send(x){
  if(!selected)return;
  const {pair,row,anchor}=selected,position=atX(pair,x);
  drawGuide(position,false);
  post({type:"chord-position",row,anchor,position});
 }
 function stop(e){if(e.cancelable)e.preventDefault();e.stopPropagation();}
 // Capture native touch events before the horizontal scroll container.
 // Two-finger zoom remains owned by the common score reader.
 doc.addEventListener("touchstart",e=>{
  if(e.touches.length!==1){drag=null;hideGuide();return;}
  const t=e.changedTouches[0],note=chordNote(e);
  if(note&&choose(note)){drag={id:t.identifier,x:t.clientX,y:t.clientY,tap:false};stop(e);}
  else if(selected&&pairOf(e)===selected.pair)drag={id:t.identifier,x:t.clientX,y:t.clientY,tap:true};
  else drag=null;
 },{capture:true,passive:false});
 doc.addEventListener("touchmove",e=>{
  if(e.touches.length!==1){drag=null;return;}
  if(drag&&!drag.tap){stop(e);drawGuide(atX(selected.pair,e.touches[0].clientX),true);}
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
 doc.addEventListener("touchcancel",()=>{drag=null;hideGuide();},{capture:true});
 // Mouse / stylus accessibility without duplicating synthesized touch events.
 doc.addEventListener("pointerdown",e=>{
  if(e.pointerType==="touch")return;
  const note=chordNote(e);
  if(note&&choose(note)){drag={id:e.pointerId,x:e.clientX,y:e.clientY};note.setPointerCapture?.(e.pointerId);stop(e);}
  else if(selected&&pairOf(e)===selected.pair)send(e.clientX);
 });
 doc.addEventListener("pointermove",e=>{if(e.pointerType!=="touch"&&drag?.id===e.pointerId&&selected)drawGuide(atX(selected.pair,e.clientX),true);});
 doc.addEventListener("pointerup",e=>{
  if(e.pointerType==="touch"||!drag||drag.id!==e.pointerId)return;
  const d=drag;drag=null;if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>5)send(e.clientX);
 });
 doc.addEventListener("pointercancel",e=>{if(e.pointerType!=="touch"){drag=null;hideGuide();}});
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
module.exports={sourceRows,applyPosition,describePosition,script,editorDocument};

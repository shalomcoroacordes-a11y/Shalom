(function(root){
 function mount(scope,post,overlayRoot){
 const doc=root.document;
 const listeners=[];
 function listen(target,type,fn,options){target.addEventListener(type,fn,options);listeners.push(()=>target.removeEventListener?.(type,fn,options));}
 const css=doc.createElement("style");
 css.textContent=".position-edit-scope .score-proportional .score-pair{padding-right:56px}.position-edit-scope .score-proportional .score-chord{touch-action:none;pointer-events:auto;cursor:grab;z-index:2}.position-edit-scope .score-proportional .score-chord.position-selected{outline:2px solid currentColor;outline-offset:3px;border-radius:3px;background:#204535}.position-edit-scope .score-proportional{user-select:none;-webkit-user-select:none}.position-edit-scope .score-proportional .score-lyric{min-height:1em}.position-target{position:fixed;pointer-events:none;z-index:20;background:rgba(105,203,167,.28);border-left:1px solid #69cba7;box-sizing:border-box;border-radius:2px}.position-guide{position:fixed;pointer-events:none;z-index:20;width:1px;background:#69cba7}.position-ghost{position:fixed;pointer-events:none;z-index:21;color:#69cba7;background:#204535;border:1px solid #69cba7;border-radius:4px;padding:1px 3px;font-family:Inter,sans-serif;font-weight:700;white-space:nowrap}";
 doc.head.append(css);scope.classList?.add("position-edit-scope");
 let selected=null,drag=null,guide=null,target=null,ghost=null,shownPosition=null,showGhost=false;
 function hideGuide(){
  for(const item of [guide,target,ghost])item?.remove();
  guide=target=ghost=null;shownPosition=null;showGhost=false;
 }

 const chordNote=e=>e.target.closest?.(".score-chord");
 const pairOf=e=>e.target.closest?.(".score-pair,.score-plain");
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
  const lyric=pair.classList?.contains("score-plain")?pair:pair.querySelector(".score-lyric"),node=lyric?.firstChild;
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
  function element(current,className){if(current)return current;const el=doc.createElement("span");el.className=className;el.setAttribute("aria-hidden","true");overlayRoot.append(el);return el;}
  guide=element(guide,"position-guide");target=element(target,"position-target");
  const place=(el,left,top,w,h)=>Object.assign(el.style,{left:left+"px",top:top+"px",width:w+"px",height:h+"px"});
  place(guide,x,note.bottom,1,Math.max(2,line.top-note.bottom));
  place(target,x,line.top,width,line.height);
  if(moving){ghost=element(ghost,"position-ghost");ghost.textContent=selected.note.textContent;Object.assign(ghost.style,{left:x+"px",top:note.top+"px",fontSize:root.getComputedStyle(selected.note).fontSize});}
  else if(ghost){ghost.remove();ghost=null;}
  shownPosition=position;showGhost=moving;
 }
 function redraw(){if(selected&&shownPosition!==null)drawGuide(shownPosition,showGhost);else if(target)hideGuide();}
 listen(scope,"scroll",redraw,true);
 listen(root,"resize",redraw);
 function send(x){
  if(!selected)return;
  const {pair,row,anchor}=selected,position=atX(pair,x);
  drawGuide(position,false);
  post({type:"chord-position",row,anchor,position});
 }
 function chooseLyric(pair,x){
  if(!pair||!pair.parentElement?.classList.contains("score-proportional"))return;
  const g=geometry(pair);if(!g)return;
  clear();
  const row=Array.from(pair.parentElement.children).indexOf(pair),position=atX(pair,x);
  const px=position>=g.text.length?g.end+(position-g.text.length)*g.space:g.point(position);
  const rect=g.lyric.getBoundingClientRect();
  const next=Array.from(g.text.slice(position))[0]||"";
  target=doc.createElement("span");target.className="position-target";target.setAttribute("aria-hidden","true");
  Object.assign(target.style,{left:px+"px",top:rect.top+"px",width:(next?Math.max(2,g.point(position+next.length)-px):2)+"px",height:rect.height+"px"});overlayRoot.append(target);
  post({type:"lyric-selected",row,position});
 }
 function stop(e){if(e.cancelable)e.preventDefault();e.stopPropagation();}
 // Capture native touch events before the horizontal scroll container.
 // Two-finger zoom remains owned by the common score reader.
 listen(scope,"touchstart",e=>{
  if(e.touches.length!==1){drag=null;hideGuide();return;}
  const t=e.changedTouches[0],note=chordNote(e);
  if(note&&choose(note)){drag={id:t.identifier,x:t.clientX,y:t.clientY,tap:false};stop(e);}
  else if(pairOf(e))drag={id:t.identifier,x:t.clientX,y:t.clientY,tap:true,pair:pairOf(e)};
  else drag=null;
 },{capture:true,passive:false});
 listen(scope,"touchmove",e=>{
  if(e.touches.length!==1){drag=null;return;}
  if(drag&&!drag.tap){stop(e);drawGuide(atX(selected.pair,e.touches[0].clientX),true);}
 },{capture:true,passive:false});
 listen(scope,"touchend",e=>{
  if(!drag)return;
  const t=Array.from(e.changedTouches).find(t=>t.identifier===drag.id);
  if(!t)return;
  const d=drag;drag=null;
  if(d.tap){if(Math.hypot(t.clientX-d.x,t.clientY-d.y)<9){stop(e);if(selected&&d.pair===selected.pair)send(t.clientX);else chooseLyric(d.pair,t.clientX);}return;}
  stop(e);
  if(selected&&Math.hypot(t.clientX-d.x,t.clientY-d.y)>5)send(t.clientX);
 },{capture:true,passive:false});
 listen(scope,"touchcancel",()=>{drag=null;hideGuide();},{capture:true});
 // Mouse / stylus accessibility without duplicating synthesized touch events.
 listen(scope,"pointerdown",e=>{
  if(e.pointerType==="touch")return;
  const note=chordNote(e);
  if(note&&choose(note)){drag={id:e.pointerId,x:e.clientX,y:e.clientY};note.setPointerCapture?.(e.pointerId);stop(e);}
  else if(pairOf(e)){if(selected&&pairOf(e)===selected.pair)send(e.clientX);else chooseLyric(pairOf(e),e.clientX);}
 });
 listen(scope,"pointermove",e=>{if(e.pointerType!=="touch"&&drag?.id===e.pointerId&&selected)drawGuide(atX(selected.pair,e.clientX),true);});
 listen(scope,"pointerup",e=>{
  if(e.pointerType==="touch"||!drag||drag.id!==e.pointerId)return;
  const d=drag;drag=null;if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>5)send(e.clientX);
 });
 listen(scope,"pointercancel",e=>{if(e.pointerType!=="touch"){drag=null;hideGuide();}});
 function destroy(){clear();css.remove?.();scope.classList?.remove("position-edit-scope");for(const remove of listeners)remove();}
 return {clear,destroy};
 }
 root.ShalomPositionGesture=Object.freeze({mount});
})(window);

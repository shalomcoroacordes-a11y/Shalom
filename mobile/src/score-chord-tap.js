"use strict";
// Literal script for the local score document (Hermes cannot serialize a closure).
// No changes to score layout, shared browser assets, or printed notation.
module.exports=String.raw`(function(){
 var score=document.getElementById("score"), bridge=window.ReactNativeWebView;
 if(!score||!bridge)return;
 var start=null,blockedUntil=0;
 score.addEventListener("touchstart",function(e){
  if(e.touches.length!==1){start=null;blockedUntil=Date.now()+600;return;}
  start=e.touches[0];
 },{passive:true});
 score.addEventListener("touchmove",function(e){
  if(e.touches.length!==1||!start||Math.hypot(e.touches[0].clientX-start.clientX,e.touches[0].clientY-start.clientY)>8){
   start=null;blockedUntil=Date.now()+400;
  }
 },{passive:true});
 score.addEventListener("touchcancel",function(){start=null;blockedUntil=Date.now()+400;},{passive:true});
 score.addEventListener("touchend",function(){
  if(!start)blockedUntil=Date.now()+400;
  start=null;
 },{passive:true});
 function fire(label,rect){
  if(!label||label.length>32||!rect.width||!rect.height)return;
  bridge.postMessage(JSON.stringify({type:"chord-tap",label:label,x:rect.left,y:rect.top,width:rect.width,height:rect.height}));
 }
 function decorate(){
  score.querySelectorAll(".score-chord:not([role])").forEach(function(el){
   el.setAttribute("role","button");
   el.tabIndex=0;
   el.setAttribute("aria-label","Ver digitación: "+el.textContent);
  });
 }
 new MutationObserver(decorate).observe(score,{childList:true,subtree:true});decorate();
 score.addEventListener("keydown",function(e){
  var chord=e.target.closest(".score-chord");
  if(chord&&(e.key==="Enter"||e.key===" ")){
   e.preventDefault();fire(chord.textContent,chord.getBoundingClientRect());
  }
 });
 score.addEventListener("click",function(e){
  if(Date.now()<blockedUntil&&e.detail!==0)return;
  var chord=e.target.closest(".score-chord");
  if(chord){fire(chord.textContent,chord.getBoundingClientRect());return;}
  var row=e.target.closest(".chord-line,.song-standalone-chords,.score-instrumental");
  if(!row||!row.firstChild||row.firstChild.nodeType!==3)return;
  // The text range uses the actual rendered glyph position without wrapping a token.
  var value=row.firstChild,range=document.createRange(),m,words=/\S+/g;
  while((m=words.exec(value.textContent))){
   range.setStart(value,m.index);range.setEnd(value,m.index+m[0].length);
   var rect=range.getBoundingClientRect();
   if(e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom){fire(m[0],rect);return;}
  }
 });
})();`;

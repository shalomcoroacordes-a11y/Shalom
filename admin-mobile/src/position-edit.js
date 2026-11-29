"use strict";
const {sourceRows,applyPosition,editChord,describePosition}=require("./chords");
// This is an editor-only bridge over the canonical Inter reader. It uses
// measured glyph positions and never modifies the saved song in the WebView.
// Keep the source literal: Hermes may not retain Function.prototype.toString source.
const script=require("./score-position-gesture-source")+"\n"+String.raw`(function(){if(window.ShalomPositionEditor){window.ShalomPositionEditor.report();return;}
const scope=document.body;
const post=value=>{const bridge=window.ReactNativeWebView;if(!bridge||typeof bridge.postMessage!=="function")return false;bridge.postMessage(JSON.stringify(value));return true;};
window.ShalomPositionGesture.mount(scope,post,scope);
let readinessTimer=null;
function report(){if(readinessTimer!==null)window.clearTimeout(readinessTimer);let attempts=0;function check(){readinessTimer=null;const available=!!document.querySelector(".score-proportional");if(available&&post({type:"position-editor-ready",available:true}))return;if(++attempts>=30){post({type:"position-editor-ready",available:false});return;}readinessTimer=window.setTimeout(check,100);}check();}
window.ShalomPositionEditor=Object.freeze({report});report();
})();true;`;
// The script is static, never constructed from song lyrics. Include it in the
// local HTML itself so it does not depend on WebView on-load injection timing.
function editorDocument(html){
 if(typeof html!=="string"||!html.endsWith("</body></html>"))throw Error("Documento musical inválido.");
 return html.slice(0,-14)+"<script>"+script+"</script></body></html>";
}
module.exports={sourceRows,applyPosition,editChord,describePosition,script,editorDocument};

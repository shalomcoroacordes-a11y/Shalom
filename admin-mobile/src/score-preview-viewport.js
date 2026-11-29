"use strict";
const {clampReaderFont}=require("./score-zoom");
// The native request changes only for an explicit toolbar action. Browser
// gesture messages update the next document's initial viewport without reload.
function requestViewport(previous,request){
 if(previous&&previous.request===request)return previous;
 return {request,font:clampReaderFont(request.font),fitWidth:request.fitWidth===true};
}
function receiveViewport(state,message){
 if(!state||!message||!["score-zoom","score-fit"].includes(message.type)||!Number.isFinite(message.fontSize))return state;
 if(message.type==="score-fit"&&!state.fitWidth)return state;
 return {...state,font:clampReaderFont(message.fontSize),fitWidth:message.type==="score-zoom"?false:state.fitWidth};
}
module.exports={requestViewport,receiveViewport};

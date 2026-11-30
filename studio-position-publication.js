/* Shared publication contract: never substitute or discard an existing arrangement. */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 else root.ShalomPositionPublication=api;
})(globalThis,function(){
 "use strict";
 function conflict(){const error=Error("CONFLICT: el canto cambió. Conservamos tu borrador.");error.code="CONFLICT";return error;}
 function prepare(body,previous,current,sourceRows,rebindPositions){
  const expected=body.p_expected,record=body.p_song;
  if(!expected||!previous||previous.id!==record.id||previous.updated_at!==expected)throw conflict();
  let next=null;
  if(current){
   if(current.song_id!==record.id||current.song_revision!==expected||!current.updated_at||!current.arrangement)throw Error("El acompañamiento requiere revisión desde Studio. Conservamos tu borrador.");
   if(String(previous.tone||"")!==String(record.tone||"")||Number(previous.capo_position||0)!==Number(record.capo_position||0)||String(previous.capo_key||"")!==String(record.capo_key||""))throw Error("Cambió la tonalidad o el capo. Revisa el acompañamiento.");
   // Raw notation is authoritative for Studio; no enharmonic transposition.
   const rows=value=>sourceRows(value||"").map(entry=>entry.row);
   next=rebindPositions(rows(previous.lyrics),rows(record.lyrics),current.arrangement);
  }
  return {...body,p_studio_expected:current?.updated_at??null,p_studio_original:current?.arrangement??null,p_studio_next:next};
 }
 function explain(error){
  if(error?.code==="PGRST202"||error?.code==="42883")return Error("La protección de acompañamientos aún no está instalada. Conservamos tu borrador.");
  return error;
 }
 return Object.freeze({prepare,conflict,explain});
});

/* Browser controller: draft-only edits using the canonical parser and shared gesture. */
(function(root){
 const doc=root.document;
 async function open({source,onApply}){
  const chords=root.ShalomChords,reader=root.ShalomScoreReader,gestures=root.ShalomPositionGesture;
  if(!chords||!reader||!gestures)throw Error("El editor visual no está disponible.");
  if(!await reader.loadFont())throw Error("No se pudo cargar la tipografía del lector.");
  const dialog=doc.createElement("dialog");
  dialog.className="admin-position-dialog";
  dialog.innerHTML='<div class="admin-position-head"><h2>Mover acordes</h2><button type="button" data-close class="song-btn secondary">Listo</button></div><p class="admin-note" data-status aria-live="polite">Selecciona un acorde y toca una letra o arrástralo.</p><div class="admin-position-score"></div><div class="admin-inline-actions"><button type="button" class="song-btn secondary" data-left>←</button><button type="button" class="song-btn secondary" data-right>→</button><button type="button" class="song-btn secondary" data-cancel>Cancelar</button><button type="button" class="song-btn" data-confirm>Confirmar posición</button><button type="button" class="song-btn secondary" data-undo>Deshacer</button></div>';
  doc.body.append(dialog);
  const panel=dialog.querySelector(".admin-position-score"),status=dialog.querySelector("[data-status]"),get=name=>dialog.querySelector("[data-"+name+"]");
  let value=source,pending=null,selection=null,undo=null,controller=null;
  function controls(){get("left").disabled=!selection||!!pending;get("right").disabled=!selection||!!pending;get("cancel").disabled=!pending;get("confirm").disabled=!pending;get("undo").disabled=!undo||!!pending;}
  function render(){controller?.clear();const top=panel.scrollTop,left=panel.scrollLeft;reader.render(panel,pending?.next??value);panel.scrollTop=top;panel.scrollLeft=left;controls();}
  function propose(message){if(pending)return;try{const next=chords.applyPosition(value,message);if(next===value)return;pending={next,target:chords.describePosition(value,message)};status.textContent=pending.target+" · Comprueba antes de confirmar.";render();}catch(error){status.textContent=error.message;}}
  function receive(message){if(pending)return false;if(message.type==="chord-selected"){selection=message;status.textContent="Acorde: "+message.chord+" · "+chords.describePosition(value,message);controls();}else if(message.type==="chord-position")propose(message);return true;}
  get("left").addEventListener("click",()=>selection&&propose({...selection,type:"chord-position",position:Math.max(0,selection.position-1)}));
  get("right").addEventListener("click",()=>selection&&propose({...selection,type:"chord-position",position:selection.position+1}));
  get("cancel").addEventListener("click",()=>{pending=null;selection=null;status.textContent="Movimiento cancelado.";render();});
  get("confirm").addEventListener("click",()=>{if(!pending)return;try{onApply(pending.next,value);undo=value;value=pending.next;pending=null;selection=null;status.textContent="Posición confirmada en el borrador.";render();}catch(error){status.textContent=error.message;}});
  get("undo").addEventListener("click",()=>{if(undo===null||pending)return;try{onApply(undo,value);value=undo;undo=null;selection=null;status.textContent="Movimiento deshecho.";render();}catch(error){status.textContent=error.message;}});
  get("close").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",()=>{controller?.destroy();dialog.remove();},{once:true});
  dialog.showModal();
  controller=gestures.mount(panel,receive,dialog);
  render();
 }
 root.ShalomAdminChordEditor=Object.freeze({open});
})(window);

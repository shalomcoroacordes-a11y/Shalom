/* Browser controller: draft-only edits using the canonical parser and shared gesture. */
(function(root){
 const doc=root.document;
 async function mount(host,{source,onApply,key="",isCurrent=()=>true}){
  const chords=root.ShalomChords,reader=root.ShalomScoreReader,gestures=root.ShalomPositionGesture,notation=root.ShalomChordNotation;
  if(!chords||!reader||!gestures||!notation)throw Error("El editor visual no está disponible.");
  if(!await reader.loadFont())throw Error("No se pudo cargar la tipografía del lector.");
  if(!host.isConnected||!isCurrent())throw Error("El borrador cambió. Vuelve a abrir el editor.");
  const dialog=host;
  dialog.innerHTML='<div class="admin-position-head"><h2>Editor musical</h2><div class="admin-position-head-actions"><button type="button" data-expand class="song-btn secondary" aria-expanded="false">⤢ Ampliar</button><button type="button" data-close class="song-btn secondary">Listo</button></div></div><p class="admin-note" data-status aria-live="polite">Toca una letra para agregar un acorde, o selecciona uno existente para editarlo.</p><label class="admin-note">Notación <select data-notation aria-label="Notación de acordes"><option value="en">Inglés · C D E</option><option value="es">Español · Do Re Mi</option><option value="roman">Romano · I II III</option></select></label><p class="admin-note" data-key hidden></p><div class="admin-position-score"></div><div class="admin-chord-entry"><input data-symbol aria-label="Nombre del acorde" placeholder="Ej. Em, Bb, G/B" autocomplete="off"><button type="button" class="song-btn secondary" data-add>＋ Acorde</button><button type="button" class="song-btn secondary" data-replace>Cambiar</button><button type="button" class="song-btn secondary" data-remove>Eliminar</button><button type="button" class="song-btn secondary" data-clear>Seleccionar letra</button></div><div class="admin-inline-actions"><button type="button" class="song-btn secondary" data-left>←</button><button type="button" class="song-btn secondary" data-right>→</button><button type="button" class="song-btn secondary" data-cancel>Cancelar</button><button type="button" class="song-btn" data-confirm>Confirmar posición</button><button type="button" class="song-btn secondary" data-undo>Deshacer</button></div>';

  const panel=dialog.querySelector(".admin-position-score"),status=dialog.querySelector("[data-status]"),get=name=>dialog.querySelector("[data-"+name+"]");
  let value=source,pending=null,selection=null,undo=null,controller=null,mode="en";
  const notationSelect=get("notation");notationSelect.querySelector('option[value="roman"]').disabled=!notation.hasKey(key);
  get("key").textContent=notation.hasKey(key)?"Grados respecto al tono original "+key+" (escala mayor de referencia). / indica el bajo.":"Indica el tono original para usar grados romanos.";
  if(!notation.hasKey(key))get("key").hidden=false;
  const format=chord=>notation.format(chord,mode,key);
  function controls(){const note=selection?.type==="chord-selected";get("left").disabled=!note||!!pending;get("right").disabled=!note||!!pending;get("add").disabled=!selection||!!pending;get("replace").disabled=!note||!!pending;get("remove").disabled=!note||!!pending;get("symbol").disabled=!!pending;get("clear").disabled=!!pending;get("cancel").disabled=!pending;get("confirm").disabled=!pending;get("undo").disabled=!undo||!!pending;notationSelect.disabled=!!pending;}
  function render(){controller?.clear();const top=panel.scrollTop,left=panel.scrollLeft;reader.render(panel,pending?.next??value,{transpose:format});panel.scrollTop=top;panel.scrollLeft=left;controls();}
  function propose(message){if(pending)return;try{if(["add","replace"].includes(message.type)){const original=chords.sourceRows(value)[message.row]?.row.anchors?.[message.anchor]?.chord;const input=message.chord.trim();message={...message,chord:notation.editSymbol(input,mode,key,message.type==="replace"?original:null)};}const next=message.type==="chord-position"?chords.applyPosition(value,message):chords.editChord(value,message);if(next===value)return;pending={next,target:chords.describePosition(value,message)};status.textContent=pending.target+" · Comprueba antes de confirmar.";render();}catch(error){status.textContent=error.message;}}
  function receive(message){if(pending)return false;if(message.type==="chord-selected"||message.type==="lyric-selected"){selection=message;get("symbol").value=message.chord||"";status.textContent=(message.chord?"Acorde: "+message.chord+" · ":"")+chords.describePosition(value,message);controls();}else if(message.type==="chord-position")propose(message);return true;}
  notationSelect.addEventListener("change",()=>{if(pending)return;mode=notationSelect.value;selection=null;get("symbol").value="";get("symbol").placeholder=mode==="es"?"Ej. Mim, Sib, Sol/Si":mode==="roman"?"Ej. ii, V7, vi":"Ej. Em, Bb, G/B";get("key").hidden=mode!=="roman"&&notation.hasKey(key);status.textContent="Selecciona una letra o un acorde.";render();});
  for(const type of ["add","replace","remove"])get(type).addEventListener("click",()=>selection&&propose({...selection,type,chord:get("symbol").value.trim()}));
  get("symbol").addEventListener("keydown",event=>{if(event.key==="Enter")event.preventDefault();});
  get("clear").addEventListener("click",()=>{controller?.clear();selection=null;get("symbol").value="";status.textContent="Toca una letra para colocar el acorde.";controls();});
  get("left").addEventListener("click",()=>selection&&propose({...selection,type:"chord-position",position:Math.max(0,selection.position-1)}));
  get("right").addEventListener("click",()=>selection&&propose({...selection,type:"chord-position",position:selection.position+1}));
  get("cancel").addEventListener("click",()=>{pending=null;selection=null;status.textContent="Movimiento cancelado.";render();});
  get("confirm").addEventListener("click",()=>{if(!pending)return;try{onApply(pending.next,value);undo=value;value=pending.next;pending=null;selection=null;status.textContent="Posición confirmada en el borrador.";render();}catch(error){status.textContent=error.message;}});
  get("undo").addEventListener("click",()=>{if(undo===null||pending)return;try{onApply(undo,value);value=undo;undo=null;selection=null;status.textContent="Movimiento deshecho.";render();}catch(error){status.textContent=error.message;}});
  // Move the existing host, never duplicate the draft or reset its undo history.
  let expanded=null,placeholder=null,destroyed=false;
  const expand=get("expand");
  function resize(){controller?.clear();reader.relayout(panel.querySelector(".score-proportional"));selection=null;get("symbol").value="";controls();}
  function restore(modal){
    if(!modal||expanded!==modal)return;
    expanded=null;
    if(placeholder?.isConnected)placeholder.replaceWith(host);
    placeholder=null;modal.remove();
    expand.textContent="⤢ Ampliar";expand.setAttribute("aria-expanded","false");
    if(!destroyed&&host.isConnected){resize();expand.focus({preventScroll:true});}
  }
  function enlarge(){
    if(expanded){const modal=expanded;modal.close();restore(modal);return;}
    if(host.tagName==="DIALOG")return;
    placeholder=doc.createComment("editor musical");
    host.before(placeholder);
    expanded=doc.createElement("dialog");expanded.className="admin-position-expanded";expanded.setAttribute("aria-label","Editor musical ampliado");
    doc.body.append(expanded);expanded.append(host);
    const modal=expanded;
    modal.addEventListener("close",()=>restore(modal),{once:true});
    expanded.showModal();expand.textContent="↙ Reducir";expand.setAttribute("aria-expanded","true");resize();
  }
  if(host.tagName==="DIALOG")expand.hidden=true;
  else expand.addEventListener("click",enlarge);
  controller=gestures.mount(panel,receive,dialog);
  render();
  return {destroy(){destroyed=true;if(expanded){const modal=expanded;expanded=null;if(placeholder?.isConnected)placeholder.replaceWith(host);placeholder=null;modal.close();modal.remove();}controller?.destroy();dialog.replaceChildren();}};
 }
 async function open(options){
  const dialog=doc.createElement("dialog");dialog.className="admin-position-dialog";doc.body.append(dialog);
  dialog.showModal();let session;
  try{session=await mount(dialog,options);}catch(error){dialog.close();dialog.remove();throw error;}
  dialog.querySelector("[data-close]").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",()=>{session.destroy();dialog.remove();},{once:true});
 }
 root.ShalomAdminChordEditor=Object.freeze({open,mount});
})(window);

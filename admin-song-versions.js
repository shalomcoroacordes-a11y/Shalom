(() => {
  if (window.__jhdAdminSongVersions) return;
  window.__jhdAdminSongVersions = true;

  const db = window.supabaseClient;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const esc = (value) => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  const norm = (value) => String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  let editingSongId = "";
  let songs = [];
  let versions = [];
  let searchText = "";
  let targetSongId = "";
  let mountedForm = null;
  let generation = 0;
  let requestSequence = 0;
  let loading = false;
  let loaded = false;
  let typedSupported = false;
  let saving = false;
  let loadError = "";

  function isEditingSong() {
    return Boolean($("#songAdminForm") && $("[data-cancel-song]"));
  }

  function clearState() {
    generation++;
    requestSequence++;
    loading = false;
    loaded = false;
    typedSupported = false;
    saving = false;
    loadError = "";
    editingSongId = "";
    songs = [];
    versions = [];
    searchText = "";
    targetSongId = "";
  }

  function kindLabel(row) {
    const kind=row.relation_kind||"version";
    if(kind==="related")return "Canto relacionado";
    if(kind==="contains_fragment")return String(row.parent_song_id)===String(editingSongId)?"Contiene un fragmento de este canto":"Este canto contiene un fragmento de";
    return kind==="version"?"Versión musical":"Relación no reconocida";
  }

  function songLabel(song) {
    return [song.title || "Sin título", song.tone ? `Tono ${song.tone}` : ""].filter(Boolean).join(" · ");
  }

  function selectedSong() {
    return songs.find((song) => String(song.id) === String(targetSongId));
  }

  function currentSong() {
    return songs.find((song) => String(song.id) === String(editingSongId));
  }

  function missingTable(error) {
    return /song_versions|schema cache|relation|PGRST205/i.test(String(error?.message || error?.code || ""));
  }

  function status(message, bad = false) {
    const box = $("#songVersionsAdminStatus");
    if (!box) return;
    box.textContent = message || "";
    box.style.color = bad ? "#ffb4b4" : "";
  }

  function availableSongsHTML() {
    const q = norm(searchText).trim();
    if (q.length < 2) return `<p class="admin-note">Escribe al menos 2 letras para buscar una canción existente.</p>`;
    const existingTargetIds = new Set(versions.map((row) => String(row.parent_song_id) === String(editingSongId) ? String(row.version_song_id) : String(row.parent_song_id)));
    const found = songs.filter((song) => String(song.id) !== String(editingSongId) && !existingTargetIds.has(String(song.id)) && norm(songLabel(song)).includes(q)).slice(0, 12);
    return found.length ? found.map((song) => `<button class="song-btn small-btn secondary" type="button" data-pick-version-song="${esc(song.id)}">${esc(songLabel(song))}</button>`).join("") : `<p class="admin-note">No se encontraron canciones con esa búsqueda.</p>`;
  }

  function selectedHTML() {
    const selected = selectedSong();
    return selected ? `<strong>Seleccionada:</strong> ${esc(songLabel(selected))}` : "";
  }

  function refreshPicker() {
    const results = $("#songVersionResults");
    const selected = $("#songVersionSelected");
    const button = $("#addSongVersion");
    if (results) results.innerHTML = availableSongsHTML();
    if (selected) {
      selected.innerHTML = selectedHTML();
      selected.hidden = !targetSongId;
    }
    if (button) button.disabled = !targetSongId || !loaded || saving;
    bindPickerButtons();
  }

  function panelHTML() {
    const current = currentSong();
    const currentTitle = current?.title || "esta canción";
    return `<div class="admin-resource-draft" id="songVersionsAdmin" data-editing-song="${esc(editingSongId)}"><h4>Versiones y cantos relacionados</h4><p class="admin-note">Relaciona <strong>${esc(currentTitle)}</strong> con otro canto. Solo las versiones de la misma obra se agrupan.</p><label>Tipo de relación<select id="songRelationKind"><option value="version">Versión musical</option><option value="related" ${typedSupported?"":"disabled"}>Canto relacionado</option><option value="contains_fragment" ${typedSupported?"":"disabled"}>Contiene fragmento</option></select></label>${typedSupported?"":`<p class="admin-note">Los tipos adicionales estarán disponibles cuando el servidor sea compatible.</p>`}<p class="admin-note" id="songRelationExplanation">La versión conserva su título, artista y letra independientes.</p><input id="songVersionSearch" value="${esc(searchText)}" placeholder="Buscar canción existente para relacionar" autocomplete="off"><div class="admin-mini-list" id="songVersionResults">${availableSongsHTML()}</div><p class="admin-note" id="songVersionSelected" ${targetSongId ? "" : "hidden"}>${selectedHTML()}</p><div class="admin-form-grid"><label>Etiqueta<input id="songVersionLabel" placeholder="Ejemplo: Versión acústica, En vivo, Ministerio X"></label><label>Notas<input id="songVersionNotes" placeholder="Opcional: diferencia principal"></label></div><div class="admin-actions"><button class="song-btn small-btn" id="addSongVersion" type="button" ${targetSongId ? "" : "disabled"}>Agregar relación</button></div><div class="admin-mini-list" id="songVersionCurrentList">${versions.length ? versions.map((row) => versionRowHTML(row)).join("") : `<p class="admin-note">Todavía no hay versiones relacionadas.</p>`}</div><p class="admin-message" id="songVersionsAdminStatus" aria-live="polite"></p></div>`;
  }

  function versionRowHTML(row) {
    const otherId = String(row.parent_song_id) === String(editingSongId) ? row.version_song_id : row.parent_song_id;
    const song = songs.find((item) => String(item.id) === String(otherId));
    return `<div class="admin-mini-item"><div><strong>${esc(song?.title || "Canción relacionada")}</strong><br><small>${esc([kindLabel(row), row.label, song?.tone ? `Tono ${song.tone}` : ""].filter(Boolean).join(" · "))}</small>${row.notes ? `<br><small>${esc(row.notes)}</small>` : ""}</div><button class="song-btn small-btn secondary" type="button" data-remove-version="${esc(row.id)}">Quitar</button></div>`;
  }

  function insertBox(html) {
    const form = mountedForm;
    if (!form) return;
    const target = form.querySelector(".admin-resource-grid");
    if (!target) return;
    const holder = document.createElement("div");
    holder.innerHTML = html;
    target.insertAdjacentElement("afterend", holder.firstElementChild);
    bindPanel();
  }

  function inject() {
    const form = mountedForm;
    if (!form || form !== $("#songAdminForm")) return;
    const existing = $("#songVersionsAdmin");
    if (!editingSongId || !isEditingSong()) {
      if (existing?.dataset.mode === "new") return;
      existing?.remove();
      insertBox(`<div class="admin-resource-draft" id="songVersionsAdmin" data-mode="new"><h4>Otras versiones de la canción</h4><p class="admin-note">Primero guarda la canción. Después podrás relacionarla con versiones de otros artistas o arreglos.</p></div>`);
      return;
    }
    if (!editingSongId) return;
    if (existing?.dataset.editingSong === String(editingSongId)) return;
    existing?.remove();
    insertBox(panelHTML());
    if (loadError) status(loadError, true);
    else if (loading) status("Cargando versiones…");
  }

  function isCurrent(id, owner) {
    return Boolean(id && owner === generation && id === editingSongId && mountedForm && mountedForm === $("#songAdminForm") && isEditingSong());
  }

  async function loadPanel() {
    const id = editingSongId, owner = generation;
    if (!db || !isCurrent(id, owner)) return false;
    const sequence = ++requestSequence;
    const current = () => isCurrent(id, owner) && sequence === requestSequence;
    loading = true;
    loadError = "";
    status("Cargando versiones…");
    try {
      const [songsRes, parentRes, versionRes, typeRes] = await Promise.all([
        db.from("songs").select("id,title,slug,song_type,tone").order("title", { ascending: true }),
        db.from("song_versions").select("*").eq("parent_song_id", id).order("sort_order", { ascending: true }),
        db.from("song_versions").select("*").eq("version_song_id", id).order("sort_order", { ascending: true }),
        db.from("song_versions").select("relation_kind").limit(1)
      ]);
      if (!current()) return false;
      const error = parentRes.error || versionRes.error || songsRes.error;
      if (error) throw error;
      typedSupported = !typeRes.error;
      songs = songsRes.data || [];
      versions = [...(parentRes.data || []), ...(versionRes.data || [])];
      loaded = true;
      loading = false;
      $("#songVersionsAdmin")?.remove();
      inject();
      return true;
    } catch (error) {
      if (!current()) return false;
      loading = false;
      loaded = false;
      loadError = missingTable(error) ? "Las relaciones musicales no están disponibles en el servidor." : "No se pudieron cargar las versiones.";
      status(loadError, true);
      return false;
    }
  }

  function bindPickerButtons() {
    $$('[data-pick-version-song]').forEach((button) => {
      if (button.dataset.boundVersionPick === "1") return;
      button.dataset.boundVersionPick = "1";
      button.addEventListener("click", () => {
        targetSongId = button.dataset.pickVersionSong;
        refreshPicker();
      });
    });
  }

  function bindPanel() {
    const input = $("#songVersionSearch");
    if (input && input.dataset.boundVersionSearch !== "1") {
      input.dataset.boundVersionSearch = "1";
      input.addEventListener("input", (event) => {
        searchText = event.target.value;
        targetSongId = "";
        refreshPicker();
      });
    }
    bindPickerButtons();
    const kind=$("#songRelationKind");
    if(kind)kind.addEventListener("change",()=>{const help=$("#songRelationExplanation");if(help)help.textContent=kind.value==="contains_fragment"?"El canto seleccionado contiene una parte del canto actual. No se agruparán.":kind.value==="related"?"Ambos cantos conservan su lugar independiente.":"La versión conserva su título, artista y letra independientes.";});
    const add = $("#addSongVersion");
    if (add && add.dataset.boundAddVersion !== "1") {
      add.dataset.boundAddVersion = "1";
      add.addEventListener("click", addVersion);
    }
    $$('[data-remove-version]').forEach((button) => {
      if (button.dataset.boundRemoveVersion === "1") return;
      button.dataset.boundRemoveVersion = "1";
      button.addEventListener("click", () => removeVersion(button.dataset.removeVersion));
    });
  }

  async function addVersion() {
    if (!isEditingSong() || !editingSongId || !targetSongId || !loaded || saving) return;
    const id = editingSongId, owner = generation;
    if (!isCurrent(id, owner)) return;
    const relationKind=$("#songRelationKind")?.value||"version";
    if(!["version","related","contains_fragment"].includes(relationKind)||(!typedSupported&&relationKind!=="version")){
      status("Este tipo de relación todavía no es compatible con el servidor.",true);return;
    }
    saving=true;refreshPicker();
    status("Guardando relación…");
    const label = $("#songVersionLabel")?.value?.trim() || (relationKind==="version"?"Versión alternativa":null);
    const notes = $("#songVersionNotes")?.value?.trim() || null;
    const payload={parent_song_id:id,version_song_id:targetSongId,label,notes,sort_order:versions.length,...(typedSupported?{relation_kind:relationKind}:{})};
    let error;
    try{const result=await db.from("song_versions").insert([payload]);error=result.error;}catch(cause){error=cause;}
    if (!isCurrent(id, owner)) return;
    saving=false;refreshPicker();
    if (error) {
      status(missingTable(error) ? "Las relaciones musicales no están disponibles en el servidor." : `No se pudo agregar: ${error.message}`, true);
      return;
    }
    targetSongId = "";
    searchText = "";
    if (await loadPanel() && isCurrent(id, owner)) status("Relación agregada.");
  }

  async function removeVersion(id) {
    if (!isEditingSong() || !editingSongId || !id || !confirm("¿Quitar esta relación de versión?")) return;
    const songId = editingSongId, owner = generation;
    if (!isCurrent(songId, owner)) return;
    const { error } = await db.from("song_versions").delete().eq("id", id);
    if (!isCurrent(songId, owner)) return;
    if (error) {
      status(`No se pudo quitar: ${error.message}`, true);
      return;
    }
    if (await loadPanel() && isCurrent(songId, owner)) status("Versión quitada.");
  }

  function unmount() {
    if (mountedForm || editingSongId) clearState();
    mountedForm = null;
  }

  function mount(form, songId) {
    if (!form) { unmount(); return; }
    const id = songId == null ? "" : String(songId);
    if (id !== editingSongId) {
      clearState();
      editingSongId = id;
    }
    mountedForm = form;
    inject();
    if (id && !loaded && !loading) return loadPanel();
  }

  window.ShalomAdminSongVersions = { mount, unmount };
})();

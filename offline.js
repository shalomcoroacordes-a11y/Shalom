(() => {
  "use strict";
  // SHALOM Offline: solo datos publicos. No se descargan usuarios, sesiones ni datos de administración.
  const SUPABASE_URL = "https://ehpvsasyzlrlypjjpzuk.supabase.co";
  const PUBLISHABLE_KEY = "sb_publishable_v5IM8FT4I63jqZPLBRO6hQ_eoR_vW6E";
  const TABLES = [
    "songs", "artists", "categories", "albums",
    "song_artists", "song_categories", "album_songs", "song_links", "song_capo_versions", "repertoires"
  ];
  const PAGE_SIZE = 250;
  const DB_NAME = "shalom-offline-cancionero-v1";
  const STORE_NAME = "snapshots";
  const SNAPSHOT_KEY = "complete-public-catalog";
  const WIFI_PREF_KEY = "shalom-offline-auto-wifi-v1";
  const AUTO_INTERVAL_MS = 20 * 60 * 1000;
  const $ = (selector) => document.querySelector(selector);
  const state = { snapshot: null, songs: [], activeId: "", shift: 0, capoChoice: "original", busy: false, limit: 80, lastAuto: 0, autoFailures: 0, summary:null };

  const normalize = (value) => String(value || "").toLocaleLowerCase("es")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const compare = (a, b) => String(a || "").localeCompare(String(b || ""), "es", { sensitivity: "base" });
  const uniq = (rows) => [...new Set(rows.filter(Boolean))];

  function openDB() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) { reject(new Error("Este navegador no admite guardar el catálogo sin conexión.")); return; }
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE_NAME)) {
          request.result.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("No se pudo abrir la memoria del teléfono."));
      request.onblocked = () => reject(new Error("Cierra otras pestañas de SHALOM e inténtalo otra vez."));
    });
  }

  async function getSaved() {
    const db = await openDB();
    try {
      return await new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readonly");
        const request = transaction.objectStore(STORE_NAME).get(SNAPSHOT_KEY);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  }

  async function saveComplete(snapshot, expected) {
    // Una sola escritura atómica: el último catálogo no desaparece ante una descarga parcial.
    const db = await openDB();
    try {
      await new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, "readwrite");
        const store=transaction.objectStore(STORE_NAME);
        const request=store.get(SNAPSHOT_KEY);
        let conflict=false;
        request.onsuccess=()=>{
          if(JSON.stringify(request.result||null)!==JSON.stringify(expected)){conflict=true;transaction.abort();return;}
          store.put(snapshot,SNAPSHOT_KEY);
        };
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(conflict?new Error("Otra pestaña actualizó el cancionero. Vuelve a buscar novedades."):transaction.error || new Error("No hay espacio suficiente para guardar el catálogo."));
        transaction.onerror = () => reject(transaction.error || new Error("No se pudo guardar el catálogo."));
      });
    } finally {
      db.close();
    }
  }

  function setMessage(text, error = false) {
    $("#syncStatus").textContent = text;
    $("#syncStatus").classList.toggle("error", error);
  }

  function connectionType() {
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!connection || !connection.type) return "unknown";
    return String(connection.type).toLowerCase();
  }

  function connectionUI() {
    const online = navigator.onLine;
    const badge = $("#connectionState");
    const type = connectionType();
    badge.textContent = !online ? "Sin internet · lectura disponible"
      : type === "wifi" ? "Conectado a Wi-Fi" : "Con internet";
    badge.className = "connection-state " + (online ? "online" : "offline");
  }

  function savedSummary() {
    const snapshot = state.snapshot;
    const rows = snapshot?.data || {};
    $("#countSongs").textContent = (rows.songs || []).length.toLocaleString("es-MX");
    $("#countNew").textContent=state.summary?.added??"—";
    $("#countUpdated").textContent=state.summary?.updated??"—";
    $("#syncMode").textContent=snapshot?.cursor?"Descarga incremental — Únicamente descarga las novedades.":"La primera sincronización requiere una copia completa.";
    const date = snapshot?.savedAt ? new Date(snapshot.savedAt) : null;
    $("#syncInfo").textContent = date && !Number.isNaN(date.valueOf())
      ? "Última actualización: " + date.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })
      : "Todavía no hay una copia local.";
    $("#syncBadge").textContent = state.summary?"Estás al día":snapshot ? "Disponible offline" : "Sin descargar";
    $("#syncBadge").classList.toggle("done", Boolean(snapshot));
    $("#syncButton").textContent = "Buscar actualizaciones";
  }

  async function fetchAll(table, idField = "id", optional = false, missingValue = []) {
    const records = [];
    let cursor = null;
    for (;;) {
      const url = new URL("/rest/v1/" + table, SUPABASE_URL);
      url.searchParams.set("select", "*");
      url.searchParams.set("order", idField + ".asc");
      url.searchParams.set("limit", String(PAGE_SIZE));
      if (cursor !== null) url.searchParams.set(idField, "gt." + cursor);
      const response = await fetch(url, {
        method: "GET",
        mode: "cors",
        cache: "no-store",
        headers: { "apikey": PUBLISHABLE_KEY, "Accept": "application/json" }
      });
      if (!response.ok) {
        if (optional && cursor === null && response.status === 404) { const body = await response.json().catch(() => null); if (["PGRST205","42P01"].includes(body?.code)) return missingValue; }
        throw new Error("Error consultando " + table + " (HTTP " + response.status + ").");
      }
      const rows = await response.json();
      if (!Array.isArray(rows) || rows.length > PAGE_SIZE) throw new Error("Respuesta inválida de " + table + ".");
      for (const row of rows) { const id = row?.[idField]; if (typeof id !== "string" || !id || (cursor !== null && id <= cursor)) throw new Error("Página duplicada o desordenada de " + table + "."); cursor = id; }
      records.push(...rows);
      if (rows.length < PAGE_SIZE) return records;
    }
  }

  async function catalogRpc(name,args) {
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),30000);
    try{
      const response=await fetch(SUPABASE_URL+"/rest/v1/rpc/"+name,{
        method:"POST",mode:"cors",cache:"no-store",signal:controller.signal,
        headers:{apikey:PUBLISHABLE_KEY,Accept:"application/json","Content-Type":"application/json"},
        body:JSON.stringify(args)
      });
      if(!response.ok){
        const body=await response.json().catch(()=>null);
        const error=Error("No se pudo consultar "+name+" (HTTP "+response.status+").");
        if(name==="shalom_catalog_status"&&response.status===404&&body?.code==="PGRST202")error.code="CATALOG_RPC_MISSING";
        throw error;
      }
      return await response.json();
    }finally{clearTimeout(timeout)}
  }
  async function fetchCatalog(keys,legacy=false){
    const data={},tables=Object.keys(keys);
    $("#syncProgress").max=tables.length;
    for(const [index,table] of tables.entries()){
      setMessage("Descargando "+(index+1)+" de "+tables.length+": "+table.replaceAll("_"," ")+"…");
      data[table]=await fetchAll(table,keys[table],legacy&&["song_studio_arrangements","repertoires"].includes(table));
      $("#syncProgress").value=index+1;
    }
    return data;
  }
  async function downloadCatalog({ manual = false, forceFull = false } = {}) {
    if (state.busy) return;
    if (!navigator.onLine) {
      setMessage("No hay internet. Puedes usar el catálogo ya guardado.", true);
      return;
    }
    if (manual) {
      const network = connectionType();
      if (network !== "wifi" && $("#wifiOnly").checked) {
        const text = network === "cellular"
          ? "Se detectaron datos móviles. ¿Quieres descargar de todos modos?"
          : "Este teléfono no informa si estás conectado a Wi-Fi. Compruébalo en Ajustes. ¿Quieres continuar la descarga?";
        if (!window.confirm(text)) return;
      }
    } else if ($("#wifiOnly").checked && connectionType() !== "wifi") {
      return; // El navegador no puede garantizar Wi-Fi: no usar datos sin autorización.
    }
    state.busy = true;
    $("#syncButton").disabled = true;
    $("#fullSyncButton").disabled = true;
    $("#syncProgress").hidden = false;
    $("#syncProgress").value = 0;
    setMessage("Buscando novedades…");
    state.lastAuto=Date.now();
    try {
      const expected=await getSaved();
      const previous=expected?.source==="ehpvsasyzlrlypjjpzuk"?expected:null;
      const transport=window.ShalomCatalogSync,studio=window.ShalomStudioCatalog;
      if(!transport||!studio)throw Error("Actualiza la página para cargar el nuevo sincronizador.");
      let result;
      try{
        result=await transport.synchronize({
          rpc:catalogRpc,fetchFull:fetchCatalog,
          previous:previous?.cursor?{...previous.cursor,data:previous.data}:null,forceFull,
          onProgress:event=>{if(event.phase==="delta"){setMessage("Descargando novedades · página "+event.page);$("#syncProgress").removeAttribute("value");}}
        });
      }catch(error){
        if(error.code!=="CATALOG_RPC_MISSING"||previous?.cursor)throw error;
        const keys={...Object.fromEntries(TABLES.map(table=>[table,"id"])),song_studio_arrangements:"song_id"};
        result={mode:"legacy",snapshot:{data:await fetchCatalog(keys,true)}};
      }
      const versions=window.ShalomSongVersions;
      if(!versions)throw Error("Actualiza la página para cargar las versiones musicales.");
      // Optional sidecar: never change the deployed incremental table manifest.
      const versionRows=versions.resolveRows(previous?.data.song_versions,await fetchAll("song_versions","id",true,null));
      if(result.mode==="unchanged"&&versions.sameRows(previous?.data.song_versions,versionRows)){
        state.autoFailures=0;
        state.snapshot=previous;
        state.summary=transport.songSummary(previous.data.songs,previous.data.songs);
        prepareData();savedSummary();renderFilters();renderList();
        if(state.activeId){if(state.songs.some(song=>song.id===state.activeId))showSong(state.activeId,false,currentEntry);else backToList();}
        setMessage("Estás al día. No hay novedades.");
        return;
      }
      const data={...result.snapshot.data,song_versions:versionRows};
      data.songs=studio.attachArrangements(data.songs,data.song_studio_arrangements);
      const snapshot = {
        version: 1,
        savedAt: new Date().toISOString(),
        source: "ehpvsasyzlrlypjjpzuk",
        data,
        ...(result.mode==="legacy"?{}:{cursor:{epoch:result.snapshot.epoch,revision:result.snapshot.revision}})
      };
      await saveComplete(snapshot,expected);
      state.autoFailures = 0;
      state.snapshot = snapshot;
      state.summary=result.mode==="legacy"?null:transport.songSummary(previous?.data.songs,data.songs);
      prepareData();
      savedSummary();
      renderFilters();
      renderList();
      if (state.activeId) {if(state.songs.some(song=>song.id===state.activeId))showSong(state.activeId,false,currentEntry);else backToList();}
      setMessage(result.mode==="delta"||result.mode==="unchanged"?"Novedades guardadas. Tus cantos siguen disponibles sin internet.":"Copia completa guardada. Ya puedes desactivar internet y consultar tus cantos.");
      if (manual && navigator.storage && typeof navigator.storage.persist === "function") {
        try { await navigator.storage.persist(); } catch (_) { /* No todos los navegadores permiten persistencia. */ }
      }
    } catch (error) {
      state.summary=null;
      if (!manual) state.autoFailures = Math.min(state.autoFailures + 1, 5);
      setMessage("No se completó la actualización: " + (error?.message || "error desconocido") +
        ". La copia anterior se conserva.", true);
    } finally {
      state.busy = false;
      $("#syncButton").disabled = false;
      $("#fullSyncButton").disabled = false;
      $("#syncProgress").hidden = true;
      savedSummary();
    }
  }

  function prepareData() {
    const data = state.snapshot?.data || {};
    const artistsById = new Map((data.artists || []).map((item) => [item.id, item]));
    const categoriesById = new Map((data.categories || []).map((item) => [item.id, item]));
    const albumsById = new Map((data.albums || []).map((item) => [item.id, item]));
    const artistLinks = new Map();
    const categoryLinks = new Map();
    const albumLinks = new Map();
    const capos = new Map();
    const links = new Map();
    function add(map, songId, value) {
      if (!songId || !value) return;
      if (!map.has(songId)) map.set(songId, []);
      map.get(songId).push(value);
    }
    for (const row of data.song_artists || []) {
      add(artistLinks, row.song_id, artistsById.get(row.artist_id));
    }
    for (const row of data.song_categories || []) {
      add(categoryLinks, row.song_id, categoriesById.get(row.category_id));
    }
    for (const row of data.album_songs || []) {
      add(albumLinks, row.song_id, albumsById.get(row.album_id));
    }
    for (const row of data.song_links || []) add(links, row.song_id, row);
    for (const row of data.song_capo_versions || []) add(capos, row.song_id, row);

    function categoryPath(item) {
      const items = [];
      const seen = new Set();
      let parent = item;
      while (parent && !seen.has(parent.id)) {
        seen.add(parent.id);
        items.unshift(parent.name || "Categoría");
        parent = categoriesById.get(parent.parent_id);
      }
      const root = item?.song_type || categoriesById.get(item?.parent_id)?.song_type || "";
      const type = { catolico: "Católico", cristiano: "Cristiano", mixto: "Mixto" }[root] || "General";
      return [type, ...items].join(" › ");
    }

    state.categoryPath = categoryPath;
    state.categories = categoriesById;
    state.songs = (data.songs || []).map((song) => ({
      ...song,
      _artists: artistLinks.get(song.id) || (song.artist_id ? [artistsById.get(song.artist_id)].filter(Boolean) : []),
      _categories: categoryLinks.get(song.id) || (song.category_id ? [categoriesById.get(song.category_id)].filter(Boolean) : []),
      _albums: albumLinks.get(song.id) || [],
      _links: (links.get(song.id) || []).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)),
      _capos: (capos.get(song.id) || []).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
    })).sort((a, b) => compare(a.title, b.title));
    state.versionsForSong=window.ShalomSongVersions?.buildFamilies(state.songs,data.song_versions)||(()=>[]);
    state.relatedForSong=window.ShalomSongVersions?.buildRelated(state.songs,data.song_versions)||(()=>[]);
  }

  function makeOption(select, id, label) {
    const option = document.createElement("option");
    option.value = id;
    option.textContent = label;
    select.append(option);
  }

  function renderFilters() {
    renderRepertoires();
    const categories = $("#categoryFilter");
    const artists = $("#artistFilter");
    const previousCat = categories.value, previousArtist = artists.value;
    categories.replaceChildren();
    artists.replaceChildren();
    makeOption(categories, "", "Todas las categorías");
    makeOption(artists, "", "Todos los artistas");
    const data = state.snapshot?.data || {};
    for (const item of (data.categories || []).slice().sort((a, b) => compare(state.categoryPath(a), state.categoryPath(b)))) {
      makeOption(categories, item.id, state.categoryPath(item));
    }
    for (const item of (data.artists || []).slice().sort((a, b) => compare(a.name, b.name))) {
      makeOption(artists, item.id, item.name || "Artista");
    }
    if ([...categories.options].some((item) => item.value === previousCat)) categories.value = previousCat;
    if ([...artists.options].some((item) => item.value === previousArtist)) artists.value = previousArtist;
  }

  function descendantIds(categoryId) {
    const ids = new Set([categoryId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const row of state.snapshot?.data?.categories || []) {
        if (row.parent_id && ids.has(row.parent_id) && !ids.has(row.id)) {
          ids.add(row.id);
          changed = true;
        }
      }
    }
    return ids;
  }

  function filteredSongs() {
    const query = normalize($("#songSearch").value.trim());
    const type = $("#typeFilter").value;
    const artist = $("#artistFilter").value;
    const category = $("#categoryFilter").value;
    const categoryIds = category ? descendantIds(category) : null;
    return state.songs.filter((song) => {
      if (type && song.song_type !== type) return false;
      if (artist && !song._artists.some((row) => row.id === artist)) return false;
      if (categoryIds && !song._categories.some((row) => categoryIds.has(row.id))) return false;
      if (!query) return true;
      const searchable = [song.title, song.lyrics, song.tone,
        state.versionsForSong(song.id).find(option=>String(option.song.id)===String(song.id))?.label,
        ...song._artists.map((item) => item.name),
        ...song._categories.map((item) => item.name)].join(" ");
      return normalize(searchable).includes(query);
    });
  }

  function renderList() {
    const list = $("#songList");
    list.replaceChildren();
    const matched = filteredSongs();
    const individual=Boolean($("#songSearch").value.trim()||$("#artistFilter").value);
    const results=individual?matched.map(song=>({song,count:1,artists:""})):window.ShalomSongVersions.groupLibrary(matched,state.versionsForSong);
    $("#resultCount").textContent = results.length + (results.length === 1 ? " resultado" : " resultados");
    if (!state.snapshot) {
      list.append(simple("div", "empty", "Primero descarga el cancionero conectado a internet."));
      return;
    }
    if (!results.length) {
      list.append(simple("div", "empty", "No encontramos canciones con estos filtros."));
      return;
    }
    for (const {song,count,ids,artists} of results.slice(0, state.limit)) {
      const btn = simple("button", "song-item");
      btn.type = "button";
      const content = simple("span");
      content.append(simple("strong", "", song.title || "Sin título"));
      const option=state.versionsForSong(song.id).find(item=>String(item.song.id)===String(song.id));
      const meta = count>1?[artists,count+" versiones musicales"].filter(Boolean):uniq([...song._artists.map((row) => row.name),option?.label,song.tone ? "Tono " + song.tone : ""]);
      content.append(simple("small", "", meta.join(" · ") || "Ver letra y acordes"));
      btn.append(content, simple("span", "arrow", "›"));
      btn.addEventListener("click", () => count>1?showVersionFamily(song,ids):showSong(song.id));
      list.append(btn);
    }
    if (results.length > state.limit) {
      const more = simple("button", "small-btn", "Mostrar más cantos");
      more.type = "button";
      more.addEventListener("click", () => { state.limit += 80; renderList(); });
      list.append(more);
    }
  }

  function showVersionFamily(song,ids) {
    const list=$("#songList");
    list.replaceChildren();
    const back=simple("button","small-btn","‹ Biblioteca de cantos");
    back.type="button";back.addEventListener("click",renderList);
    list.append(back,simple("h2","",song.title));
    const allowed=new Set(ids.map(String));
    const options=state.versionsForSong(song.id).filter(item=>allowed.has(String(item.song.id)));
    for(const option of options){
      const item=option.song,btn=simple("button","song-item");
      btn.type="button";
      const content=simple("span");
      content.append(simple("strong","",item.title),simple("small","",[...item._artists.map(row=>row.name),window.ShalomSongVersions.optionLabel(option)].filter(Boolean).join(" · ")));
      btn.append(content,simple("span","arrow","›"));
      btn.addEventListener("click",()=>showSong(item.id));
      list.append(btn);
    }
    $("#resultCount").textContent=options.length+" versiones musicales";
  }

  function renderMusicalRelations(song) {
    const meta=$("#readerMeta");
    let section=$("#offlineMusicalRelations");
    if(section)section.remove();
    const options=state.versionsForSong(song.id),related=state.relatedForSong(song.id);
    if(options.length<2&&!related.length)return;
    section=simple("div","");section.id="offlineMusicalRelations";
    if(options.length>1){
      const label=simple("label","","Versión musical");
      const select=simple("select","");select.setAttribute("aria-label","Versión musical");
      for(const option of options){
        const item=simple("option","",option.song.title+" · "+window.ShalomSongVersions.optionLabel(option));
        item.value=String(option.song.id);select.append(item);
      }
      select.value=String(song.id);select.addEventListener("change",()=>showSong(select.value));
      label.append(select);section.append(label);
    }
    if(related.length){
      section.append(simple("h3","","Cantos relacionados"));
      for(const item of related){
        const button=simple("button","song-item");button.type="button";
        const content=simple("span");
        content.append(simple("strong","",item.song.title),simple("small","",[item.label,item.notes].filter(Boolean).join(" · ")));
        button.append(content,simple("span","arrow","›"));
        button.addEventListener("click",()=>showSong(item.song.id));section.append(button);
      }
    }
    meta.insertAdjacentElement("afterend",section);
  }

  function simple(tag, className = "", content = "") {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (content) el.textContent = content;
    return el;
  }

  const NOTES = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
  const FLATS = { Db:"C#", Eb:"D#", Gb:"F#", Ab:"G#", Bb:"A#" };
  function transposeChord(chord, offset) {
    const shift = (name) => {
      const i = NOTES.indexOf(FLATS[name] || name);
      return i === -1 ? name : NOTES[(i + offset + 120) % 12];
    };
    return String(chord || "").replace(/^([A-G](?:#|b)?)(.*)$/, (_all, root, suffix) => {
      return shift(root) + suffix.replace(/\/([A-G](?:#|b)?)/g, (_all2, bass) => "/" + shift(bass));
    });
  }
  function selectedCapo(song) {
    const options = window.ShalomOfflineCapo?.optionsForSong(song) || [];
    return options.find((item) => item.id === state.capoChoice)
      || { id:"original", label:"Sin capo", offset:0 };
  }

  function renderCapoControls(song) {
    const options = window.ShalomOfflineCapo?.optionsForSong(song) || [];
    const panel = $("#capoPanel");
    const choices = $("#capoChoices");
    choices.replaceChildren();
    panel.hidden = options.length < 2;
    if (panel.hidden) {
      state.capoChoice = "original";
      return;
    }
    if (!options.some((item) => item.id === state.capoChoice)) state.capoChoice = "original";
    for (const item of options) {
      const button = simple("button", "capo-btn", item.label);
      button.type = "button";
      const active = item.id === state.capoChoice;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
      button.addEventListener("click", () => {
        state.capoChoice = item.id;
        for (const other of choices.querySelectorAll("button")) {
          const pressed = other === button;
          other.classList.toggle("active", pressed);
          other.setAttribute("aria-pressed", String(pressed));
        }
        renderLyrics(song);
      });
      choices.append(button);
    }
  }

  let readerCuesVisible=true;
  function renderLyrics(song) {
    const target = $("#offlineLyrics");
    const capo = selectedCapo(song);
    const shift = state.shift + capo.offset;
    if (window.ShalomChords?.render) {
      target.innerHTML = window.ShalomChords.render(song.lyrics || "Sin letra.", {
        arrangement:song._studio,cueOverride:currentEntry?.item.cue_override,includeAnchors:!!window.ShalomScoreReader,
        transpose: (value) => String(value || "").split(/(\s+)/).map((token) =>
          /^[A-G](?:#|b)?/.test(token) ? transposeChord(token, shift) : token).join("")
      });
    } else {
      target.textContent = song.lyrics || "Sin letra.";
    }
    window.ShalomReaderCueControls?.mount(target,readerCuesVisible,value=>{readerCuesVisible=value;renderLyrics(song);});
    const mountSections=()=>window.ShalomSectionReaderWeb?.mount(target,String(song.id),{sticky:()=>document.querySelector(".app-header")});
    mountSections();
    window.ShalomScoreReader?.upgrade(target).then(changed=>{if(changed&&state.activeId===song.id)mountSections();});
    const tone = state.shift === 0 ? "Tono original"
      : (state.shift > 0 ? "+" : "") + state.shift + (Math.abs(state.shift) === 1 ? " semitono" : " semitonos");
    $("#transposeLabel").textContent = ($("#capoPanel").hidden ? tone : tone + " · " + capo.label);
  }

  const repertoireLink = location.pathname.endsWith("/repertorios.html");
  const requested = repertoireLink ? new URLSearchParams(location.search).get("id") : null;
  let currentEntry = null;
  let followedLink = false;

  function renderRepertoires() {
    const container = $("#offlineRepertoires");
    const records = (state.snapshot?.data?.repertoires || [])
      .filter(rep => rep.is_published === true && Array.isArray(rep.items))
      .sort((a,b) => String(a.event_date || "9999").localeCompare(b.event_date || "9999"));
    const songs = new Map(state.songs.map(song => [String(song.id), song]));
    const available = records.some(rep => String(rep.id) === requested);
    container.replaceChildren();
    container.hidden = !records.length && !repertoireLink;
    if (container.hidden) return;
    container.append(simple("h2", "", "Repertorios descargados"));
    if (!records.length || (requested && !available)) {
      container.append(simple("p", "status", "Este repertorio no está en tu copia. Actualiza el catálogo cuando tengas conexión."));
    }
    if (requested && available) records.sort((a,b) => Number(String(b.id) === requested) - Number(String(a.id) === requested));
    for (const rep of records) {
      const details = simple("details");
      details.open = String(rep.id) === requested || currentEntry?.rep.id === rep.id;
      const name = rep.title || "Repertorio";
      details.append(simple("summary", "", [name, rep.event_date, rep.items.length + " cantos"].filter(Boolean).join(" · ")));
      if (rep.notes) details.append(simple("p", "status", rep.notes));
      const entries = rep.items.map((item,index) => ({item, index, rep, song:songs.get(String(item?.song_id)), details}));
      for (const entry of entries) {
        const {item,index,song} = entry;
        const row = simple("button", "song-item");
        row.type = "button";
        row.disabled = !song;
        const copy = simple("span");
        copy.append(simple("strong", "", [index + 1, item?.moment, song?.title || "Canto sin descargar"].filter(Boolean).join(" · ")));
        if (item?.notes) copy.append(simple("small", "", item.notes));
        row.append(copy);
        row.addEventListener("click", () => playEntry(entries, index));
        details.append(row);
      }
      container.append(details);
    }
    if (repertoireLink && !followedLink) {
      followedLink = true;
      requestAnimationFrame(() => container.scrollIntoView({block:"start"}));
    }
  }

  function playEntry(entries,index) {
    const entry = entries[index];
    if (!entry?.song) return;
    const {song,item,rep} = entry;
    const capo = item.capo_id;
    const desired = capo === "main" ? capo : "version:" + capo;
    const options = window.ShalomOfflineCapo.optionsForSong(song);
    const selected = options.find(option => option.id === desired);
    state.capoChoice = selected?.id || "original";
    state.shift = Number.isInteger(item.shift) && Math.abs(item.shift) <= 11 ? item.shift : 0;
    currentEntry = entry;
    const nav = $("#repertoireSteps");
    const label = [rep.title, (index + 1) + " de " + entries.length, item.moment, item.notes];
    if (capo && capo !== "none" && !selected) label.push("Capo no disponible en esta copia");
    nav.replaceChildren(simple("p", "", label.filter(Boolean).join(" · ")));
    for (const delta of [-1,1]) {
      let next = index + delta;
      while (entries[next] && !entries[next].song) next += delta;
      const button = simple("button", "small-btn", delta < 0 ? "Anterior" : "Siguiente");
      button.type = "button";
      button.disabled = !entries[next];
      button.addEventListener("click", () => playEntry(entries, next));
      nav.append(button);
    }
    showSong(song.id, true, entry);
  }

  function showSong(id, scroll = true, entry = null) {
    const song = state.songs.find((row) => row.id === id);
    if (!song) return;
    const leaveRepertoire = currentEntry && !entry;
    currentEntry = entry;
    $("#repertoireSteps").hidden = !entry;
    $("#backButton").textContent = entry ? "← Volver al repertorio" : "← Regresar a mis cantos";
    if (!entry && (state.activeId !== id || leaveRepertoire)) {
      state.shift = 0;
      state.capoChoice = "original";
    }
    state.activeId = id;
    $("#browseSection").hidden = true;
    $("#mainIntro").hidden = true;
    document.querySelector(".sync-card").hidden = true;
    $("#songReader").hidden = false;
    $("#readerTitle").textContent = song.title || "Canción";
    $("#readerType").textContent = ({catolico:"Canto católico",cristiano:"Canto cristiano",mixto:"Canto mixto"})[song.song_type] || "Canto";
    $("#readerMeta").textContent = [
      ...(song._artists || []).map((person) => person.name),
      song.tone ? "Tono " + song.tone : "",
      song.difficulty,
      ...song._categories.map((category) => state.categoryPath(category))
    ].filter(Boolean).join(" · ");
    renderMusicalRelations(song);
    renderCapoControls(song);
    renderLyrics(song);
    const more = $("#readerAdditional");
    more.replaceChildren();
    const practice = window.ShalomStudioCollections?.resolve(song);
    const toolbar = $(".reader-toolbar");
    toolbar?.querySelector("#offlineStudio")?.remove();
    if (practice?.ready && toolbar && window.ShalomStudioEntry) {
      const b = simple("button", "small-btn", "♫ Practicar con guitarra");
      b.id = "offlineStudio"; b.type = "button";
      b.addEventListener("click", async () => {
        b.disabled = true;
        try {
          const capo = selectedCapo(song);
          const payload = window.ShalomStudioCollections.resolve(song, {shift:state.shift + capo.offset,capo:Number(capo.position)||0}).payload;
          if (!payload) throw Error("Tono o capo inválido.");
          await window.ShalomStudioEntry.open({song,arrangement:payload.arrangement,shift:payload.shift,capo:payload.capo});
        } catch (e) { window.alert(e.message || "No se pudo abrir Studio. Actualiza la copia con internet."); }
        finally { b.disabled = false; }
      });
      toolbar.append(b);
    }
    if (song._albums.length) more.append(simple("p", "", "Álbumes: " + song._albums.map((item) => item.title).join(" · ")));
    if (song._links.length) {
      more.append(simple("p", "", "Recursos externos (necesitan internet):"));
      for (const item of song._links) {
        try {
          const url = new URL(item.url);
          if (!["https:", "http:"].includes(url.protocol)) continue;
          const link = simple("a", "", item.title || item.platform || "Abrir recurso");
          link.href = url.href;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          more.append(link, simple("span", "", " · "));
        } catch (_) { /* Ignorar enlaces inválidos. */ }
      }
    }
    if (scroll) window.scrollTo({ top: 0, behavior: "instant" });
  }

  function backToList() {
    $("#songReader").hidden = true;
    $("#browseSection").hidden = false;
    $("#mainIntro").hidden = false;
    document.querySelector(".sync-card").hidden = false;
    state.activeId = "";
    state.capoChoice = "original";
    if (currentEntry) {
      const target = currentEntry.details;
      currentEntry = null;
      if (target.isConnected) { target.open = true; target.scrollIntoView({block:"center"}); return; }
      $("#offlineRepertoires").scrollIntoView();
      return;
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function tryAuto(force = false) {
    if (!navigator.onLine || state.busy || !state.snapshot) return;
    const wait = AUTO_INTERVAL_MS * Math.pow(2, state.autoFailures);
    if ((!force || state.autoFailures > 0) && Date.now() - state.lastAuto < wait) return;
    if ($("#wifiOnly").checked && connectionType() !== "wifi") return;
    state.lastAuto = Date.now();
    downloadCatalog();
  }

  async function main() {
    $("#wifiOnly").checked = localStorage.getItem(WIFI_PREF_KEY) !== "false";
    $("#wifiOnly").addEventListener("change", (event) => {
      localStorage.setItem(WIFI_PREF_KEY, event.target.checked ? "true" : "false");
      tryAuto(true);
    });
    $("#syncButton").addEventListener("click", () => downloadCatalog({manual:true}));
    $("#fullSyncButton").addEventListener("click",()=>{if(!state.busy&&window.confirm("¿Descargar todo el catálogo? La copia anterior se conserva hasta que termine."))downloadCatalog({manual:true,forceFull:true});});
    $("#backButton").addEventListener("click", backToList);
    $("#transposeDown").addEventListener("click", () => { state.shift = Math.max(-11, state.shift - 1); const song = state.songs.find((item) => item.id === state.activeId); if (song) renderLyrics(song); });
    $("#transposeUp").addEventListener("click", () => { state.shift = Math.min(11, state.shift + 1); const song = state.songs.find((item) => item.id === state.activeId); if (song) renderLyrics(song); });
    $("#transposeReset").addEventListener("click", () => { state.shift = 0; const song = state.songs.find((item) => item.id === state.activeId); if (song) renderLyrics(song); });
    for (const field of ["#songSearch","#typeFilter","#categoryFilter","#artistFilter"]) {
      $(field).addEventListener("input", () => { state.limit = 80; renderList(); });
    }
    connectionUI();
    window.addEventListener("offline", () => { connectionUI(); setMessage("Sin internet. Tus cantos guardados siguen disponibles."); });
    window.addEventListener("online", () => { connectionUI(); tryAuto(true); });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") { connectionUI(); tryAuto(); }
    });
    const net = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    net?.addEventListener?.("change", () => { connectionUI(); tryAuto(true); });
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./offline-sw.js", {scope:"./"}).catch(() => {
        setMessage("No se pudo preparar la aplicación para abrirla sin conexión. Comprueba que estás usando HTTPS.", true);
      });
    }
    try {
      state.snapshot = await getSaved();
      if (state.snapshot?.source && state.snapshot.source !== "ehpvsasyzlrlypjjpzuk") {
        state.snapshot = null; // Nunca mezclar otro Supabase en la copia.
      }
      if (state.snapshot) prepareData();
      savedSummary();
      renderFilters();
      renderList();
      if (state.snapshot) {
        setMessage("Puedes consultar el cancionero descargado aunque no haya internet.");
        tryAuto();
      }
    } catch (error) {
      setMessage("No se pudo leer la copia local: " + (error.message || "error desconocido"), true);
    }
  }

  document.addEventListener("DOMContentLoaded", main);
})();

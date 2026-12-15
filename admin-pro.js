const AdminPro = window.supabaseClient;
const ap$ = (selector, root = document) => root.querySelector(selector);
const ap$$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const apEsc = (value) => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
const apNorm = (value) => String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const apSlug = (value) => apNorm(value).replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "");
const apId = (value) => String(value || "");
const apType = (value) => ({ catolico: "Católico", cristiano: "Cristiano", mixto: "Mixto" }[apNorm(value)] || "General");

const AP = {
  tab: "songs",
  visualForms: {},
  user: null,
  artists: [],
  categories: [],
  albums: [],
  songs: [],
  donation: null,
  edits: { artist: null, category: null, album: null, song: null },
  filters: { artists: "", categories: "", albums: "", albumArtist: "", songs: "", songArtist: "", songCategory: "", songAlbum: "" },
  limits: { artists: 8, categories: 8, albums: 8, songs: 8 },
  draft: null,
  songEdit: null,
  songSaving: false,
  recovery: null,
  dirty: false,
  collaboratorsOpen: false,
  links: [],
  capos: []
};

// La edición conserva el cursor y desplazamiento de cada canto durante la sesión.
const apEditorPosition = window.ShalomAdminEditorPosition.create(() => sessionStorage);
function apRememberEditorPosition() {
  apEditorPosition.remember(ap$("#songLyricsField"));
}
function apRestoreEditorPosition() {
  apEditorPosition.restore(ap$("#songLyricsField"));
}

function apNote(text, bad = false) {
  const box = ap$("#adminMessage");
  if (!box) return;
  box.textContent = text || "";
  box.style.color = bad ? "#ffb4b4" : "";
  const inline = ap$("#songFormMessage");
  if (inline) {
    inline.textContent = text || "";
    inline.style.color = bad ? "#ffb4b4" : "";
  }
}
function apSetTheme() {
  const theme = ap$("#themeToggle");
  const light = localStorage.getItem("jhd-theme") === "light";
  document.body.classList.toggle("light-mode", light);
  if (theme) theme.textContent = light ? "☀️" : "🌙";
}
function apNav() {
  ap$("#menuToggle")?.addEventListener("click", () => ap$("#navMenu")?.classList.toggle("open"));
  apSetTheme();
  ap$("#themeToggle")?.addEventListener("click", () => {
    const on = !document.body.classList.contains("light-mode");
    localStorage.setItem("jhd-theme", on ? "light" : "dark");
    apSetTheme();
  });
}
function apOptions(rows, valueKey, label) {
  return (rows || []).map((row) => `<option value="${apEsc(row[valueKey || "id"])}">${apEsc(label ? label(row) : (row.name || row.title || "Sin nombre"))}</option>`).join("");
}
function apEmpty(text) { return `<div class="admin-empty">${apEsc(text)}</div>`; }
function apSortRows(rows, label) { return [...(rows || [])].sort((a, b) => String(label(a)).localeCompare(String(label(b)), "es")); }

function apResetDraft(song) {
  const saved = AP.recovery?.read(song?.id);
  const prepared = saved || window.ShalomAdminSongDraft.fromSong(song);
  AP.dirty = Boolean(saved);
  AP.edits.song = song?.id || null;
  AP.recovery?.select(AP.edits.song);
  AP.songEdit = prepared.songEdit;
  AP.draft = prepared.draft;
  AP.collaboratorsOpen = false;
  AP.links = prepared.links;
  AP.capos = prepared.capos;
  if (!song && !saved) apEditorPosition.clear("__new__");
}
function apCaptureSongDraft() {
  const form = ap$("#songAdminForm");
  if (!form || !AP.draft) return;
  const data = Object.fromEntries(new FormData(form).entries());
  const choices = ap$$("input[name='collaborator']", form).map(input=>({id:input.value,checked:input.checked}));
  const collaborators = window.ShalomAdminSongDraft.mergeCollaborators(AP.draft.collaborators, choices, data.main_artist_id);
  AP.draft = window.ShalomAdminSongDraft.capture(AP.draft, data, collaborators);
  AP.recovery?.save(AP);
}
function apDraftValue(key) { return AP.draft?.[key] ?? ""; }
function apCategoryPath(item) {
  return window.ShalomAdminCategoryHierarchy.path(AP.categories, item).map(row => row.name || "Categoría").join(" › ");
}
function apCategoryDescendants(id) {
  return window.ShalomAdminCategoryHierarchy.descendants(AP.categories, id);
}
function apFlatCategories() { return apSortRows(AP.categories, apCategoryPath); }
function apSongArtists(song) { return (song._artists || []).map((row) => row.name).filter(Boolean).join(" · ") || "Sin artista"; }
function apSongCategories(song) { return (song._categories || []).map((row) => row.name).filter(Boolean).join(" · "); }
function apSongAlbums(song) { return (song._albums || []).map((row) => row.title).filter(Boolean).join(" · "); }

async function apLoadData() {
  const [songsRes, artistsRes, categoriesRes, albumsRes, artistJoinRes, categoryJoinRes, albumJoinRes, linksRes, capoRes, donationRes] = await Promise.all([
    AdminPro.from("songs").select("*").order("title", { ascending: true }),
    AdminPro.from("artists").select("*").order("name", { ascending: true }),
    AdminPro.from("categories").select("*").order("sort_order", { ascending: true }).order("name", { ascending: true }),
    AdminPro.from("albums").select("*").order("sort_order", { ascending: true }).order("title", { ascending: true }),
    AdminPro.from("song_artists").select("id,song_id,artist_id,role,sort_order,artists(id,name,slug,artist_type)").order("sort_order", { ascending: true }),
    AdminPro.from("song_categories").select("id,song_id,category_id,categories(id,name,slug,song_type,parent_id,sort_order)"),
    AdminPro.from("album_songs").select("id,song_id,album_id,sort_order,albums(id,title,slug,artist_id,description)").order("sort_order", { ascending: true }),
    AdminPro.from("song_links").select("*").order("sort_order", { ascending: true }),
    AdminPro.from("song_capo_versions").select("*").order("sort_order", { ascending: true }),
    AdminPro.from("donation_settings").select("*").order("updated_at", { ascending: false }).limit(1).maybeSingle()
  ]);
  const error = [songsRes, artistsRes, categoriesRes, albumsRes, artistJoinRes, categoryJoinRes, albumJoinRes, linksRes, capoRes].find((item) => item.error)?.error;
  if (error) throw error;
  AP.artists = (artistsRes.data || []).map((artist) => artist.bio ? { ...artist, description: artist.bio } : artist);
  AP.categories = categoriesRes.data || [];
  AP.albums = albumsRes.data || [];
  AP.donation = donationRes.data || null;
  const artistMap = new Map(), categoryMap = new Map(), albumMap = new Map(), linksMap = new Map(), capoMap = new Map();
  (artistJoinRes.data || []).forEach((row) => { const id = apId(row.song_id); if (!artistMap.has(id)) artistMap.set(id, []); artistMap.get(id).push({ ...row, artist: row.artists }); });
  (categoryJoinRes.data || []).forEach((row) => { const id = apId(row.song_id); if (!categoryMap.has(id)) categoryMap.set(id, []); if (row.categories) categoryMap.get(id).push({ ...row.categories, _joinId: row.id, _categoryId: row.category_id }); });
  (albumJoinRes.data || []).forEach((row) => { const id = apId(row.song_id); if (!albumMap.has(id)) albumMap.set(id, []); if (row.albums) albumMap.get(id).push({ ...row.albums, _joinId: row.id, _albumId: row.album_id }); });
  (linksRes.data || []).forEach((row) => { const id = apId(row.song_id); if (!linksMap.has(id)) linksMap.set(id, []); linksMap.get(id).push(row); });
  (capoRes.data || []).forEach((row) => { const id = apId(row.song_id); if (!capoMap.has(id)) capoMap.set(id, []); capoMap.get(id).push(row); });
  AP.songs = (songsRes.data || []).map((song) => ({ ...song, _artistLinks: artistMap.get(apId(song.id)) || [], _artists: (artistMap.get(apId(song.id)) || []).map((row) => row.artist).filter(Boolean), _categories: categoryMap.get(apId(song.id)) || [], _albums: albumMap.get(apId(song.id)) || [], _links: linksMap.get(apId(song.id)) || [], _capos: capoMap.get(apId(song.id)) || [] }));
}

function apRenderShell() {
  const workspace = ap$("#adminWorkspace");
  if (!workspace) return;
  const tabs = [["home", "Inicio"], ["artists", "Artistas"], ["categories", "Categorías"], ["albums", "Álbumes"], ["songs", "Canciones"], ["medleys", "Popurrís"], ["repertoires", "Repertorios"], ["donations", "Donaciones"], ["backup", "Respaldo"], ["messages", "Mensajes"], ["requestPage", "Solicitar canto"], ["maintenance", "Mantenimiento"], ["publicPages", "Página pública"]];
  workspace.innerHTML = `<div class="admin-shell"><div class="admin-topbar"><p class="muted-text">Sesión activa: <strong>${apEsc(AP.user?.email || "Administrador")}</strong></p><button class="song-btn small-btn secondary" id="adminLogout" type="button">Cerrar sesión</button></div><div class="admin-tabs">${tabs.map(([id, label]) => `<button class="admin-tab ${AP.tab === id ? "active" : ""}" type="button"${id === "messages" ? ' id="adminMessagesTab"' : id === "requestPage" ? ' id="adminRequestPageTab"' : id === "maintenance" ? ' data-jhd-audit-tab="true"' : id === "home" ? ' data-jhd-home-section-tab="true"' : id === "publicPages" ? ' id="adminPublicPagesTab"' : ""} data-admin-tab="${id}">${label}</button>`).join("")}</div><div id="adminView"></div><p class="admin-message" id="adminMessage"></p></div>`;
  ap$$("[data-admin-tab]", workspace).forEach((button) => button.addEventListener("click", () => {
    if (AP.tab === "songs") apCaptureSongDraft();
    AP.tab = button.dataset.adminTab;
    ap$$("[data-admin-tab]", workspace).forEach((tab) => tab.classList.toggle("active", tab.dataset.adminTab === AP.tab));
    apRenderView();
  }));
  ap$("#adminLogout")?.addEventListener("click", async () => { await AdminPro.auth.signOut(); });
  apRenderView();
}
let apMusicalSession=null;
function apRenderView() {
  apMusicalSession?.destroy();apMusicalSession=null;
  const view = ap$("#adminView");
  if (!view) return;
  // Replacing the view must preserve an active search field and its selection.
  const active = document.activeElement;
  const id = active?.id || "";
  const searchIds = ["artistFilter", "categoryFilter", "albumFilter", "songFilter", "collaboratorSearch"];
  const preserveSearch = searchIds.includes(id);
  const start = preserveSearch && typeof active.selectionStart === "number" ? active.selectionStart : null;
  const end = preserveSearch && typeof active.selectionEnd === "number" ? active.selectionEnd : null;
  apRememberEditorPosition();
  if (AP.tab !== "songs") window.ShalomAdminSongVersions?.unmount();
  if (AP.tab === "backup") {
    if (window.ShalomAdminBackup) window.ShalomAdminBackup.mount(view);
    else view.innerHTML = '<p class="admin-empty">No se pudo cargar el módulo de respaldo.</p>';
    return;
  }
  if (AP.tab === "messages") {
    if (window.ShalomAdminMessages) window.ShalomAdminMessages.mount(view);
    else view.innerHTML = '<p class="admin-empty">No se pudo cargar el módulo de mensajes.</p>';
    return;
  }
  if (AP.tab === "requestPage") {
    if (window.ShalomAdminRequestPage) window.ShalomAdminRequestPage.mount(view);
    else view.innerHTML = '<p class="admin-empty">No se pudo cargar el editor de Solicitar canto.</p>';
    return;
  }
  if (AP.tab === "maintenance") {
    if (window.ShalomAdminMaintenance) window.ShalomAdminMaintenance.mount(view);
    else view.innerHTML = '<p class="admin-empty">No se pudo cargar el módulo de mantenimiento.</p>';
    return;
  }
  if (AP.tab === "home") {
    if (window.ShalomAdminHome) window.ShalomAdminHome.mount(view);
    else view.innerHTML = '<p class="admin-empty">No se pudo cargar el módulo de Inicio.</p>';
    return;
  }
  if (AP.tab === "publicPages") {
    if (window.ShalomAdminPublicPages) window.ShalomAdminPublicPages.mount(view);
    else view.innerHTML = '<p class="admin-empty">No se pudo cargar el editor de Página pública.</p>';
    return;
  }
  if (AP.tab === "donations" && window.ShalomAdminDonations) {
    window.ShalomAdminDonations.mount(view);
    return;
  }
  if (AP.tab === "artists") view.innerHTML = apArtistsHTML();
  if (AP.tab === "categories") view.innerHTML = apCategoriesHTML();
  if (AP.tab === "albums") view.innerHTML = apAlbumsHTML();
  if (AP.tab === "songs") view.innerHTML = apSongsHTML();
  if (AP.tab === "donations") view.innerHTML = apDonationsHTML();
  if (AP.tab === "medleys") view.innerHTML = "";
  if (AP.tab === "repertoires") view.innerHTML = "";
  if (AP.tab === "artists") apBindArtists();
  if (AP.tab === "categories") apBindCategories();
  if (AP.tab === "albums") apBindAlbums();
  if (AP.tab === "songs") apBindSongs();
  if (AP.tab === "donations") apBindDonations();
  if (AP.tab === "medleys") window.ShalomMedleyAdmin?.mount(view, AP.songs);
  if (AP.tab === "repertoires") window.ShalomRepertoireAdmin?.mount(view, AP.songs);
  // Explicit lifecycle call; the layout module must not replace this renderer.
  window.ShalomAdminFormLayout?.enhance();
  if (preserveSearch) {
    const field = document.getElementById(id);
    if (field) {
      field.focus({ preventScroll: true });
      if (start !== null && end !== null && typeof field.setSelectionRange === "function") {
        field.setSelectionRange(start, end);
      }
    }
  }
  if (AP.tab === "songs") {
    window.ShalomAdminMainArtistSearch?.mount();
    window.ShalomAdminSongCategories?.mount();
    window.ShalomAdminSongVersions?.mount(ap$("#songAdminForm"), AP.edits?.song);
  }
}
function apSectionHead(kicker, title, count) { return `<div class="admin-section-heading"><div><p class="hero-kicker">${apEsc(kicker)}</p><h2>${apEsc(title)}</h2></div><p class="admin-count">${apEsc(count)}</p></div>`; }
function apShowMore(kind, total, shown) { return total > shown ? `<button class="song-btn secondary" type="button" data-show-more="${kind}">Ver más</button>` : ""; }

function apArtistDescription(value) { return String(value || "").replace(/<!--JHD_ARTIST_META:[\s\S]*?-->\s*$/, "").trim(); }
function apArtistsHTML() {
  const query = apNorm(AP.filters.artists);
  const rows = AP.artists.filter((row) => !query || apNorm([row.name, row.description, row.artist_type].join(" ")).includes(query));
  const edit = AP.artists.find((row) => apId(row.id) === apId(AP.edits.artist)) || {};
  const shown = rows.slice(0, AP.limits.artists);
  return `<section class="admin-section">${apSectionHead("Artistas", "Artistas y ministerios", `${AP.artists.length} registrados`)}<div class="admin-layout"><div class="admin-card"><div class="admin-editor-head"><h3>${AP.edits.artist ? "Editar artista" : "Agregar artista"}</h3>${AP.edits.artist ? `<button class="song-btn small-btn secondary" data-cancel-artist type="button">Cancelar</button>` : ""}</div><form class="admin-form" id="artistAdminForm"><label>Nombre<input name="name" required value="${apEsc(edit.name || "")}" placeholder="Ejemplo: Athenas"></label><label>Tipo<select name="artist_type"><option value="">Sin tipo</option><option value="catolico" ${apNorm(edit.artist_type) === "catolico" ? "selected" : ""}>Católico</option><option value="cristiano" ${apNorm(edit.artist_type) === "cristiano" ? "selected" : ""}>Cristiano</option><option value="mixto" ${apNorm(edit.artist_type) === "mixto" ? "selected" : ""}>Mixto</option></select></label><label>Descripción<textarea name="description" rows="4" placeholder="Breve descripción">${apEsc(apArtistDescription(edit.description))}</textarea></label><button class="song-btn" type="submit">${AP.edits.artist ? "Guardar cambios" : "Guardar artista"}</button></form></div><div><div class="admin-filter-row"><input class="admin-filter-input" id="artistFilter" type="search" value="${apEsc(AP.filters.artists)}" placeholder="Buscar por nombre, tipo o descripción"></div><div class="admin-list">${shown.length ? shown.map((row) => `<article class="admin-list-item"><h4>${apEsc(row.name || "Sin nombre")}</h4><p>${apEsc(apType(row.artist_type))}${row.description ? ` · ${apEsc(row.description)}` : ""}</p><div class="admin-actions"><button class="song-btn small-btn" type="button" data-edit-artist="${apEsc(row.id)}">Editar</button><button class="song-btn small-btn secondary" type="button" data-delete-artist="${apEsc(row.id)}">Eliminar</button></div></article>`).join("") : apEmpty("No hay artistas que coincidan.")}</div>${apShowMore("artists", rows.length, shown.length)}</div></div></section>`;
}
function apCategoriesHTML() {
  const query = apNorm(AP.filters.categories);
  const rows = apFlatCategories().filter((row) => !query || apNorm([row.name, row.description, row.song_type, apCategoryPath(row)].join(" ")).includes(query));
  const edit = AP.categories.find((row) => apId(row.id) === apId(AP.edits.category)) || {};
  const blocked = AP.edits.category ? apCategoryDescendants(AP.edits.category) : new Set();
  const parents = apFlatCategories().filter((row) => !blocked.has(apId(row.id)));
  const shown = rows.slice(0, AP.limits.categories);
  return `<section class="admin-section">${apSectionHead("Categorías", "Categorías y carpetas", `${AP.categories.length} registradas`)}<div class="admin-layout"><div class="admin-card"><div class="admin-editor-head"><h3>${AP.edits.category ? "Editar categoría" : "Agregar categoría"}</h3>${AP.edits.category ? `<button class="song-btn small-btn secondary" data-cancel-category type="button">Cancelar</button>` : ""}</div><form class="admin-form" id="categoryAdminForm"><label>Nombre<input name="name" required value="${apEsc(edit.name || "")}" placeholder="Ejemplo: Adviento, María, Alabanza"></label><div class="admin-form-grid"><label>Tipo<select name="song_type"><option value="">General</option><option value="catolico" ${apNorm(edit.song_type) === "catolico" ? "selected" : ""}>Católico</option><option value="cristiano" ${apNorm(edit.song_type) === "cristiano" ? "selected" : ""}>Cristiano</option><option value="mixto" ${apNorm(edit.song_type) === "mixto" ? "selected" : ""}>Mixto</option></select></label><label>Dentro de<select name="parent_id"><option value="">Categoría principal</option>${apOptions(parents, "id", (row) => apCategoryPath(row)).replace(`value=\"${apEsc(edit.parent_id || "")}\"`, `value=\"${apEsc(edit.parent_id || "")}\" selected`)}</select></label></div><label>Orden<input name="sort_order" type="number" min="0" value="${apEsc(edit.sort_order ?? 0)}"></label><label>Descripción<textarea name="description" rows="4" placeholder="Breve descripción">${apEsc(edit.description || "")}</textarea></label><button class="song-btn" type="submit">${AP.edits.category ? "Guardar cambios" : "Guardar categoría"}</button></form></div><div><div class="admin-filter-row"><input class="admin-filter-input" id="categoryFilter" type="search" value="${apEsc(AP.filters.categories)}" placeholder="Buscar categoría o carpeta"></div><div class="admin-list">${shown.length ? shown.map((row) => `<article class="admin-list-item"><h4>📁 ${apEsc(row.name || "Sin nombre")}</h4><p>${apEsc(apType(row.song_type))} · ${apEsc(apCategoryPath(row))}</p>${row.description ? `<p>${apEsc(row.description)}</p>` : ""}<div class="admin-actions"><button class="song-btn small-btn" type="button" data-edit-category="${apEsc(row.id)}">Editar</button><button class="song-btn small-btn secondary" type="button" data-delete-category="${apEsc(row.id)}">Eliminar</button></div></article>`).join("") : apEmpty("No hay categorías que coincidan.")}</div>${apShowMore("categories", rows.length, shown.length)}</div></div></section>`;
}
function apAlbumsHTML() {
  const query = apNorm(AP.filters.albums), artistId = apId(AP.filters.albumArtist);
  const rows = AP.albums.filter((row) => (!query || apNorm([row.title, row.description, AP.artists.find((person) => apId(person.id) === apId(row.artist_id))?.name].join(" ")).includes(query)) && (!artistId || apId(row.artist_id) === artistId));
  const edit = AP.albums.find((row) => apId(row.id) === apId(AP.edits.album)) || {};
  const shown = rows.slice(0, AP.limits.albums);
  return `<section class="admin-section">${apSectionHead("Álbumes / carpetas", "Álbumes por artista", `${AP.albums.length} registrados`)}<div class="admin-layout"><div class="admin-card"><div class="admin-editor-head"><h3>${AP.edits.album ? "Editar álbum" : "Agregar álbum"}</h3>${AP.edits.album ? `<button class="song-btn small-btn secondary" data-cancel-album type="button">Cancelar</button>` : ""}</div><form class="admin-form" id="albumAdminForm"><label>Artista<select name="artist_id" required><option value="">Selecciona artista</option>${apOptions(AP.artists, "id", (row) => row.name).replace(`value=\"${apEsc(edit.artist_id || "")}\"`, `value=\"${apEsc(edit.artist_id || "")}\" selected`)}</select></label><label>Nombre del álbum / carpeta<input name="title" required value="${apEsc(edit.title || "")}" placeholder="Ejemplo: Alabanzas"></label><label>Orden<input name="sort_order" type="number" min="0" value="${apEsc(edit.sort_order ?? 0)}"></label><label>Descripción<textarea name="description" rows="4" placeholder="Breve descripción">${apEsc(edit.description || "")}</textarea></label><button class="song-btn" type="submit">${AP.edits.album ? "Guardar cambios" : "Guardar álbum"}</button></form></div><div><div class="admin-filter-row"><input class="admin-filter-input" id="albumFilter" type="search" value="${apEsc(AP.filters.albums)}" placeholder="Buscar álbum"><select id="albumArtistFilter"><option value="">Todos los artistas</option>${apOptions(AP.artists, "id", (row) => row.name).replace(`value=\"${apEsc(AP.filters.albumArtist || "")}\"`, `value=\"${apEsc(AP.filters.albumArtist || "")}\" selected`)}</select></div><div class="admin-list">${shown.length ? shown.map((row) => { const person = AP.artists.find((item) => apId(item.id) === apId(row.artist_id)); return `<article class="admin-list-item"><h4>📁 ${apEsc(row.title || "Sin título")}</h4><p>${apEsc(person?.name || "Sin artista")}</p>${row.description ? `<p>${apEsc(row.description)}</p>` : ""}<div class="admin-actions"><button class="song-btn small-btn" type="button" data-edit-album="${apEsc(row.id)}">Editar</button><button class="song-btn small-btn secondary" type="button" data-delete-album="${apEsc(row.id)}">Eliminar</button></div></article>`; }).join("") : apEmpty("No hay álbumes que coincidan.")}</div>${apShowMore("albums", rows.length, shown.length)}</div></div></section>`;
}
function apSongLinksDraft() { return AP.links.length ? AP.links.map((link, index) => `<div class="admin-mini-item"><div><strong>${apEsc(link.title || "Enlace")}</strong><br><small>${apEsc([link.platform, link.link_type].filter(Boolean).join(" · "))}</small></div><button class="song-btn small-btn secondary" type="button" data-remove-link="${index}">Quitar</button></div>`).join("") : `<p class="admin-note">Aún no hay enlaces en esta canción.</p>`; }
function apCaposDraft() { return AP.capos.length ? AP.capos.map((item, index) => `<div class="admin-mini-item"><div><strong>${apEsc(item.label || `Capo ${item.capo_position}`)}</strong><br><small>Capo ${apEsc(item.capo_position)}${item.capo_key ? ` · Figuras en ${apEsc(item.capo_key)}` : ""}</small></div><button class="song-btn small-btn secondary" type="button" data-remove-capo="${index}">Quitar</button></div>`).join("") : `<p class="admin-note">Aún no hay versiones alternativas.</p>`; }
function apSongPreview() {
  const draft = AP.draft || {};
  return `<article class="admin-preview-card"><h3>Vista previa</h3><p class="hero-kicker">${apEsc(apType(draft.song_type))}</p><h2>${apEsc(draft.title || "Título del canto")}</h2><div class="admin-preview-meta"><span>${apEsc(draft.tone || "Tono")}</span>${draft.capo_position && Number(draft.capo_position) > 0 ? `<span>Capo ${apEsc(draft.capo_position)}${draft.capo_key ? ` · ${apEsc(draft.capo_key)}` : ""}</span>` : ""}${draft.difficulty ? `<span>${apEsc(draft.difficulty)}</span>` : ""}</div><div class="admin-preview-lyrics">${window.ShalomChords?.render ? window.ShalomChords.render(draft.lyrics || "[Intro]", {includeAnchors:!!window.ShalomScoreReader}) : apEsc(draft.lyrics || "Aquí se verá la letra y sus acordes.")}</div></article>`;
}
function apSongsHTML() {
  if (!AP.draft) apResetDraft();
  const draft = AP.draft;
  const query = apNorm(AP.filters.songs), artistId = apId(AP.filters.songArtist), categoryId = apId(AP.filters.songCategory), albumId = apId(AP.filters.songAlbum);
  const rows = AP.songs.filter((song) => {
    const text = apNorm([song.title, song.tone, song.song_type, song.difficulty, apSongArtists(song), apSongCategories(song), apSongAlbums(song)].join(" "));
    return (!query || text.includes(query)) && (!artistId || song._artists.some((artist) => apId(artist.id) === artistId)) && (!categoryId || song._categories.some((category) => apId(category.id) === categoryId)) && (!albumId || song._albums.some((album) => apId(album.id) === albumId));
  });
  const shown = rows.slice(0, AP.limits.songs);
  const collaborators = new Set(draft.collaborators || []);

  const albumOptions = AP.albums.filter((row) => !draft.main_artist_id || apId(row.artist_id) === apId(draft.main_artist_id));
  return `<section class="admin-section">${apSectionHead("Cancionero", "Canciones", `${AP.songs.length} registradas`)}<div class="admin-filter-row"><input class="admin-filter-input" id="songFilter" type="search" value="${apEsc(AP.filters.songs)}" placeholder="Buscar título, tono, artista, categoría o álbum"><select id="songArtistFilter"><option value="">Todos los artistas</option>${apOptions(AP.artists, "id", (row) => row.name).replace(`value=\"${apEsc(AP.filters.songArtist || "")}\"`, `value=\"${apEsc(AP.filters.songArtist || "")}\" selected`)}</select><select id="songCategoryFilter"><option value="">Todas las categorías</option>${apOptions(apFlatCategories(), "id", (row) => apCategoryPath(row)).replace(`value=\"${apEsc(AP.filters.songCategory || "")}\"`, `value=\"${apEsc(AP.filters.songCategory || "")}\" selected`)}</select><select id="songAlbumFilter"><option value="">Todos los álbumes</option>${apOptions(AP.albums, "id", (row) => row.title).replace(`value=\"${apEsc(AP.filters.songAlbum || "")}\"`, `value=\"${apEsc(AP.filters.songAlbum || "")}\" selected`)}</select></div><div class="admin-layout"><div class="admin-card"><div class="admin-editor-head"><h3>${AP.edits.song ? "Editar canción" : "Agregar canción"}</h3>${AP.edits.song ? `<button class="song-btn small-btn secondary" data-cancel-song type="button">Cancelar</button>` : ""}</div><form class="admin-form" id="songAdminForm"><label>Título<input name="title" required value="${apEsc(draft.title)}" placeholder="Ejemplo: Caminar contigo María"></label><div class="admin-form-grid"><label>Tipo<select name="song_type"><option value="catolico" ${apNorm(draft.song_type) === "catolico" ? "selected" : ""}>Católico</option><option value="cristiano" ${apNorm(draft.song_type) === "cristiano" ? "selected" : ""}>Cristiano</option><option value="mixto" ${apNorm(draft.song_type) === "mixto" ? "selected" : ""}>Mixto</option></select></label><label>Artista principal<select name="main_artist_id" id="songMainArtist"><option value="">Selecciona artista</option>${apOptions(AP.artists, "id", (row) => row.name).replace(`value=\"${apEsc(draft.main_artist_id || "")}\"`, `value=\"${apEsc(draft.main_artist_id || "")}\" selected`)}</select></label></div><details class="admin-collaborators" id="songCollaborators" ${AP.collaboratorsOpen?"open":""}><summary>Colaboradores <span data-collaborator-count>${collaborators.size}</span></summary><label>Buscar colaboradores<input name="collaborator_query" id="collaboratorSearch" value="${apEsc(draft.collaborator_query)}" placeholder="Buscar por nombre"></label><div class="admin-check-list" id="collaboratorList">${AP.artists.map((artist) => `<label class="admin-check-item" data-collaborator-search="${apEsc(apNorm([artist.name,artist.artist_type].join(" ")))}"><input type="checkbox" name="collaborator" value="${apEsc(artist.id)}" ${collaborators.has(apId(artist.id)) ? "checked" : ""} ${apId(artist.id) === apId(draft.main_artist_id) ? "disabled" : ""}><span>${apEsc(artist.name)} <small>${apEsc(apType(artist.artist_type))}</small></span></label>`).join("")}<p class="admin-note" data-collaborator-empty hidden>No se encontraron artistas.</p></div></details><div class="jhd-song-category-field"><label>Categorías <small>(puedes elegir varias)</small></label><input type="hidden" name="category_id" value="${apEsc(draft.category_id || "")}"><div id="songMultiCategories" class="jhd-multi-category-picker"></div></div><label>Álbum / carpeta<select name="album_id"><option value="">Sin álbum</option>${apOptions(albumOptions, "id", (row) => row.title).replace(`value=\"${apEsc(draft.album_id || "")}\"`, `value=\"${apEsc(draft.album_id || "")}\" selected`)}</select></label><div class="admin-form-grid three"><label>Tono original<input name="tone" value="${apEsc(draft.tone)}" placeholder="Ejemplo: C"></label><label>Dificultad<select name="difficulty"><option value="">Sin dificultad</option><option value="Fácil" ${draft.difficulty === "Fácil" ? "selected" : ""}>Fácil</option><option value="Intermedio" ${draft.difficulty === "Intermedio" ? "selected" : ""}>Intermedio</option><option value="Avanzado" ${draft.difficulty === "Avanzado" ? "selected" : ""}>Avanzado</option></select></label><label>Capo principal<select name="capo_position"><option value="0" ${String(draft.capo_position) === "0" ? "selected" : ""}>Sin capo</option>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${String(draft.capo_position) === String(i + 1) ? "selected" : ""}>Capo ${i + 1}</option>`).join("")}</select></label></div><label>Figuras con capo<input name="capo_key" value="${apEsc(draft.capo_key)}" placeholder="Ejemplo: G"></label><div class="admin-resource-grid"><div class="admin-resource-draft"><h4>Versiones con capo</h4><div class="admin-form-grid"><input name="new_capo_label" value="${apEsc(draft.new_capo_label)}" placeholder="Ejemplo: Capo 2 · E"><select name="new_capo_position"><option value="0">Capo</option>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${String(draft.new_capo_position) === String(i + 1) ? "selected" : ""}>Capo ${i + 1}</option>`).join("")}</select></div><input name="new_capo_key" value="${apEsc(draft.new_capo_key)}" placeholder="Figuras"><button class="song-btn small-btn" type="button" id="addCapoDraft">Agregar versión</button><div class="admin-mini-list">${apCaposDraft()}</div></div><div class="admin-resource-draft"><h4>Tutoriales y enlaces</h4><input name="new_link_title" value="${apEsc(draft.new_link_title)}" placeholder="Título"><div class="admin-form-grid"><select name="new_link_type"><option value="Tutorial">Tutorial</option><option value="Video">Video</option><option value="Canal">Canal</option><option value="Cover">Cover</option><option value="Acordes">Acordes</option></select><select name="new_link_platform"><option value="YouTube">YouTube</option><option value="TikTok">TikTok</option><option value="Instagram">Instagram</option><option value="Facebook">Facebook</option><option value="Spotify">Spotify</option><option value="Sitio web">Sitio web</option></select></div><input name="new_link_url" type="url" value="${apEsc(draft.new_link_url)}" placeholder="https://..."><button class="song-btn small-btn" type="button" id="addLinkDraft">Agregar enlace</button><div class="admin-mini-list">${apSongLinksDraft()}</div></div></div><label>Letra con acordes</label><div class="admin-section-buttons"><button class="song-btn small-btn" type="button" data-add-section="Intro">Intro</button><button class="song-btn small-btn" type="button" data-add-section="Verso 1">Verso 1</button><button class="song-btn small-btn" type="button" data-add-section="Coro">Coro</button><button class="song-btn small-btn" type="button" data-add-section="Puente">Puente</button><button class="song-btn small-btn" type="button" data-add-section="Final">Final</button><button class="song-btn small-btn" type="button" id="openLyricCues">＋ Indicación</button></div><p class="admin-note">Escribe o pega la letra. En Editor musical puedes colocar acordes sobre las letras. También puedes pegar la notación anterior con espacios o (D).</p><textarea name="lyrics" id="songLyricsField" data-scroll-song="${apEsc(AP.edits.song || "__new__")}" rows="16" placeholder="[Intro]\nF#                 D#m\nHola, Dios, soy yo otra vez.\n\n[Coro]\nG#m            C#\nAquí comienza el coro.">${apEsc(draft.lyrics)}</textarea><div class="admin-actions"><button class="song-btn" type="submit">${AP.edits.song ? "Guardar cambios" : "Guardar canción"}</button><button class="song-btn secondary" type="button" id="newSongDraft">Nueva canción</button></div><p id="songFormMessage" class="admin-note" role="status" aria-live="polite"></p></form></div>${apSongPreview()}</div><div class="admin-list" style="margin-top:18px">${shown.length ? shown.map((song) => `<article class="admin-list-item"><h4>${apEsc(song.title || "Sin título")}</h4><p>${apEsc(apSongArtists(song))}</p><p>${apEsc(apType(song.song_type))}${song.tone ? ` · Tono ${apEsc(song.tone)}` : ""}${apSongCategories(song) ? ` · ${apEsc(apSongCategories(song))}` : ""}${apSongAlbums(song) ? ` · ${apEsc(apSongAlbums(song))}` : ""}</p><div class="admin-actions"><button class="song-btn small-btn" type="button" data-edit-song="${apEsc(song.id)}">Editar</button><button class="song-btn small-btn secondary" type="button" data-delete-song="${apEsc(song.id)}">Eliminar</button></div></article>`).join("") : apEmpty("No hay canciones que coincidan.")}</div>${apShowMore("songs", rows.length, shown.length)}</section>`;
}
function apDonationsHTML() {
  const data = AP.donation || {};
  return `<section class="admin-section">${apSectionHead("Apoyo", "Datos de donaciones", data.id ? "Configuración activa" : "Sin configurar")}<div class="admin-layout"><div class="admin-card"><h3>Información visible en Donaciones</h3><form class="admin-form" id="donationAdminForm"><label>Banco<input name="bank_name" value="${apEsc(data.bank_name || "")}" placeholder="Nombre del banco"></label><label>Titular<input name="account_holder" value="${apEsc(data.account_holder || "")}" placeholder="Nombre del titular"></label><div class="admin-form-grid"><label>Cuenta<input name="account_number" value="${apEsc(data.account_number || "")}" placeholder="Número de cuenta"></label><label>Tipo de cuenta<input name="account_type" value="${apEsc(data.account_type || "")}" placeholder="Ejemplo: Débito"></label></div><label>Nota<textarea name="note" rows="5" placeholder="Mensaje para las personas que apoyan">${apEsc(data.note || "")}</textarea></label><button class="song-btn" type="submit">Guardar datos</button></form></div><div class="admin-preview-card"><h3>Vista previa</h3><div class="admin-preview-meta">${data.bank_name ? `<span>${apEsc(data.bank_name)}</span>` : ""}${data.account_type ? `<span>${apEsc(data.account_type)}</span>` : ""}</div><p><strong>Titular:</strong> ${apEsc(data.account_holder || "Sin información")}</p><p><strong>Cuenta:</strong> ${apEsc(data.account_number || "Sin información")}</p><p class="admin-note">${apEsc(data.note || "Aquí aparecerá la nota de apoyo.")}</p></div></div></section>`;
}

function apBindShowMore() { ap$$("[data-show-more]").forEach((button) => button.addEventListener("click", () => { AP.limits[button.dataset.showMore] += 8; apRenderView(); })); }
function apBindArtists() {
  const form = ap$("#artistAdminForm");
  if (!window.ShalomAdminArtistProfile?.mount(form)) form?.addEventListener("submit", apSaveArtist);
  ap$("#artistFilter")?.addEventListener("input", (event) => { AP.filters.artists = event.target.value; AP.limits.artists = 8; apRenderView(); });
  ap$("[data-cancel-artist]")?.addEventListener("click", () => { AP.edits.artist = null; apRenderView(); });
  ap$$("[data-edit-artist]").forEach((button) => button.addEventListener("click", () => { AP.edits.artist = button.dataset.editArtist; apRenderView(); }));
  ap$$("[data-delete-artist]").forEach((button) => button.addEventListener("click", () => apDeleteArtist(button.dataset.deleteArtist)));
  apBindShowMore();
}
function apBindCategories() {
  ap$("#categoryFilter")?.addEventListener("input", (event) => { AP.filters.categories = event.target.value; AP.limits.categories = 8; apRenderView(); });
  ap$("[data-cancel-category]")?.addEventListener("click", () => { AP.edits.category = null; apRenderView(); });
  ap$$("[data-edit-category]").forEach((button) => button.addEventListener("click", () => { AP.edits.category = button.dataset.editCategory; apRenderView(); }));
  ap$$("[data-delete-category]").forEach((button) => button.addEventListener("click", () => apDeleteCategory(button.dataset.deleteCategory)));
  apBindShowMore();
}
function apBindAlbums() {
  ap$("#albumAdminForm")?.addEventListener("submit", apSaveAlbum);
  ap$("#albumFilter")?.addEventListener("input", (event) => { AP.filters.albums = event.target.value; AP.limits.albums = 8; apRenderView(); });
  ap$("#albumArtistFilter")?.addEventListener("change", (event) => { AP.filters.albumArtist = event.target.value; AP.limits.albums = 8; apRenderView(); });
  ap$("[data-cancel-album]")?.addEventListener("click", () => { AP.edits.album = null; apRenderView(); });
  ap$$("[data-edit-album]").forEach((button) => button.addEventListener("click", () => { AP.edits.album = button.dataset.editAlbum; apRenderView(); }));
  ap$$("[data-delete-album]").forEach((button) => button.addEventListener("click", () => apDeleteAlbum(button.dataset.deleteAlbum)));
  apBindShowMore();
}
function apDiscardDraft() {
  if (AP.songSaving || (AP.dirty && !confirm("¿Descartar los cambios de este canto en esta pestaña?"))) return;
  AP.recovery?.remove(AP.edits.song);
  apResetDraft();
  apRenderView();
}
function apBindSongs() {
  window.ShalomScoreReader?.upgrade(ap$(".admin-preview-lyrics"));
  const form = ap$("#songAdminForm");
  form?.addEventListener("submit", apSaveSong);
  const recoveryStatus = document.createElement("small");
  recoveryStatus.setAttribute("role", "status");
  form?.prepend(recoveryStatus);
  const markDirty = () => {
    AP.dirty = true;
    const source = AP.edits.song && AP.songs.find(song => song.id === AP.edits.song);
    recoveryStatus.textContent = source && source.updated_at !== AP.songEdit.expected
      ? "El catálogo cambió. Copia tu borrador antes de descartarlo y revisa la versión actual."
      : "Borrador en esta pestaña · Sin publicar";
  };
  if (AP.dirty) markDirty();
  form?.addEventListener("input", e => {
    if (e.target.name !== "collaborator_query") markDirty();
  }, true);
  form?.addEventListener("change", e => {
    if (e.target.name && e.target.name !== "collaborator_query") {
      markDirty();
      apCaptureSongDraft();
    }
  });
  if (!AP.edits.song) {
    const discard = document.createElement("button");
    discard.className = "song-btn small-btn secondary";
    discard.type = "button";
    discard.textContent = "Descartar borrador";
    discard.addEventListener("click", apDiscardDraft);
    form.querySelector(".admin-actions")?.append(discard);
  }
  if (form && AP.edits.song && window.ShalomStudioEntry) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "song-btn secondary";
    b.textContent = "Configurar acompañamiento de guitarra";
    const studioStatus = document.createElement("p");studioStatus.className="note";studioStatus.textContent="Consultando acompañamiento…";
    async function refreshStudioStatus(){const saved=AP.songs.find(row=>apId(row.id)===apId(AP.edits.song));if(!saved?.updated_at){studioStatus.textContent="Guarda primero el canto.";return;}try{const {data,error}=await AdminPro.from("song_studio_arrangements").select("song_id,song_revision,arrangement").eq("song_id",saved.id).maybeSingle();if(error)throw error;if(data&&data.song_revision!==saved.updated_at){studioStatus.textContent="Existe un acompañamiento de una revisión anterior. Descarga un respaldo antes de sustituirlo; no se publicará automáticamente con la letra nueva.";b.textContent="Revisar acompañamiento";}else{const onlyLyrics=data?.arrangement?.k==="lyrics";studioStatus.textContent=onlyLyrics?"✓ Indicaciones publicadas · sin acompañamiento":data?"✓ Acompañamiento publicado":"Sin acompañamiento publicado";b.textContent=data&&!onlyLyrics?"Abrir acompañamiento de guitarra":"Configurar acompañamiento de guitarra";}}catch{studioStatus.textContent="No se pudo consultar el estado del acompañamiento.";}}
    const actions = form.querySelector(".admin-actions");
    actions?.insertAdjacentElement("beforebegin", studioStatus);actions?.insertAdjacentElement("beforebegin", b);refreshStudioStatus();
    const historyButton=document.createElement("button");historyButton.type="button";historyButton.className="song-btn secondary";historyButton.textContent="Historial Studio";
    actions?.insertAdjacentElement("beforebegin",historyButton);
    historyButton.addEventListener("click",async()=>{const saved=AP.songs.find(row=>apId(row.id)===apId(AP.edits.song));if(!saved?.updated_at)return apNote("Guarda primero el canto.",true);historyButton.disabled=true;try{await window.ShalomStudioHistory.open({client:AdminPro,song:saved,owner:AP.user?.id,onClose:refreshStudioStatus});}catch(e){apNote(e.message,true);}finally{historyButton.disabled=false;}});
    const cuesButton=form.querySelector("#openLyricCues");
    cuesButton?.addEventListener("click",()=>openArrangement(true,cuesButton));
    b.addEventListener("click",()=>openArrangement(false,b));
    async function openArrangement(cueOnly,button){
      const saved = AP.songs.find(row => apId(row.id) === apId(AP.edits.song));
      const lyrics = ap$("#songLyricsField")?.value || "";
      const status = ap$("#songFormMessage");
      if (!saved?.updated_at || lyrics !== String(saved.lyrics || "")) {
        if (status) status.textContent = "Guarda primero los cambios de letra y acordes para configurar Studio.";
        return;
      }
      button.disabled = true;
      try { await window.ShalomStudioEntry.open({client:AdminPro,song:saved,admin:true,cueOnly,expectedOwner:cueOnly?AP.user?.id:null,onClose:refreshStudioStatus}); }
      catch(e) { if(status) status.textContent = e.message; }
      finally { button.disabled = false; }
    }
  }else form?.querySelector("#openLyricCues")?.addEventListener("click",()=>apNote("Guarda primero el canto para agregar indicaciones.",true));

  form?.addEventListener("input", (event) => { if (event.target.name !== "collaborator_query") apCaptureSongDraft(); if (event.target.id === "songLyricsField") { apRememberEditorPosition(); apUpdatePreview(); } });
  const lyricsEditor = ap$("#songLyricsField");
  if (lyricsEditor && window.ShalomAdminChordEditor) {
    const tabs=document.createElement("div");tabs.className="admin-musical-tabs";
    tabs.innerHTML='<button type="button" class="song-btn secondary" data-lyrics-tab aria-pressed="true">Letra</button><button type="button" class="song-btn secondary" data-music-tab aria-pressed="false">Editor musical</button>';
    const host=document.createElement("div");host.className="admin-position-inline";host.hidden=true;
    lyricsEditor.before(tabs);lyricsEditor.after(host);
    const lyricsTab=tabs.querySelector("[data-lyrics-tab]"),musicTab=tabs.querySelector("[data-music-tab]");
    let generation=0;
    const options=()=>({source:lyricsEditor.value,key:ap$('[name="tone"]')?.value||"",onApply:(next,previous)=>{
      if(!lyricsEditor.isConnected||lyricsEditor.value!==previous)throw Error("El borrador cambió. Vuelve a abrir el editor.");
      lyricsEditor.value=next;markDirty();apCaptureSongDraft();apUpdatePreview();
    }});
    function showLyrics(){generation++;apMusicalSession?.destroy();apMusicalSession=null;host.hidden=true;lyricsEditor.hidden=false;lyricsTab.setAttribute("aria-pressed","true");musicTab.setAttribute("aria-pressed","false");musicTab.disabled=false;}
    lyricsTab.addEventListener("click",showLyrics);
    for(const name of ["tone"])ap$('[name="'+name+'"]')?.addEventListener("change",()=>{if(!host.hidden)showLyrics();});
    musicTab.addEventListener("click",async()=>{
      if(!host.hidden)return;
      const current=++generation;musicTab.disabled=true;lyricsEditor.hidden=true;host.hidden=false;
      lyricsTab.setAttribute("aria-pressed","false");musicTab.setAttribute("aria-pressed","true");
      try{
        const session=await window.ShalomAdminChordEditor.mount(host,{...options(),isCurrent:()=>current===generation&&!host.hidden&&lyricsEditor.isConnected});
        if(current!==generation||!host.isConnected){session.destroy();return;}
        apMusicalSession=session;host.querySelector("[data-close]").addEventListener("click",showLyrics);
      }catch(error){if(current===generation&&host.isConnected){showLyrics();apNote(error.message,true);}}
      finally{if(current===generation)musicTab.disabled=false;}
    });
  }
  ["scroll", "click", "keyup", "select"].forEach((type) => lyricsEditor?.addEventListener(type, apRememberEditorPosition, type === "scroll" ? { passive: true } : false));
  apRestoreEditorPosition();
  ap$("#songMainArtist")?.addEventListener("change", () => { apCaptureSongDraft(); AP.draft.collaborators = (AP.draft.collaborators || []).filter((id) => apId(id) !== apId(AP.draft.main_artist_id)); AP.draft.album_id = ""; AP.recovery?.save(AP); apRenderView(); });
  const collaboratorsPanel=ap$("#songCollaborators");
  function refreshCollaborators(){
    const query=apNorm(ap$("#collaboratorSearch")?.value).trim();
    let found=0;
    for(const row of ap$$("[data-collaborator-search]",collaboratorsPanel)){
      // Keep selected artists visible even while searching for another.
      row.hidden=!!query&&!row.dataset.collaboratorSearch.includes(query)&&!row.querySelector("input").checked;
      if(!row.hidden)found++;
    }
    ap$("[data-collaborator-empty]",collaboratorsPanel).hidden=found>0;
    ap$("[data-collaborator-count]",collaboratorsPanel).textContent=String((AP.draft.collaborators||[]).length);
  }
  if(collaboratorsPanel){
    collaboratorsPanel.addEventListener("toggle",()=>{AP.collaboratorsOpen=collaboratorsPanel.open;});
    collaboratorsPanel.addEventListener("input",()=>{apCaptureSongDraft();refreshCollaborators();});
    refreshCollaborators();
  }
  ap$("#addLinkDraft")?.addEventListener("click", apAddLinkDraft);
  ap$("#addCapoDraft")?.addEventListener("click", apAddCapoDraft);
  ap$$("[data-remove-link]").forEach((button) => button.addEventListener("click", () => { apCaptureSongDraft(); AP.links.splice(Number(button.dataset.removeLink), 1); markDirty(); AP.recovery?.save(AP); apRenderView(); }));
  ap$$("[data-remove-capo]").forEach((button) => button.addEventListener("click", () => { apCaptureSongDraft(); AP.capos.splice(Number(button.dataset.removeCapo), 1); markDirty(); AP.recovery?.save(AP); apRenderView(); }));
  ap$$("[data-add-section]").forEach((button) => button.addEventListener("click", () => apInsertSection(button.dataset.addSection)));
  ap$("#newSongDraft")?.addEventListener("click", () => { apResetDraft(); apRenderView(); });
  ap$("[data-cancel-song]")?.addEventListener("click", apDiscardDraft);
  ap$("#songFilter")?.addEventListener("input", (event) => { AP.filters.songs = event.target.value; AP.limits.songs = 8; apRenderView(); });
  ap$("#songArtistFilter")?.addEventListener("change", (event) => { AP.filters.songArtist = event.target.value; AP.limits.songs = 8; apRenderView(); });
  ap$("#songCategoryFilter")?.addEventListener("change", (event) => { AP.filters.songCategory = event.target.value; AP.limits.songs = 8; apRenderView(); });
  ap$("#songAlbumFilter")?.addEventListener("change", (event) => { AP.filters.songAlbum = event.target.value; AP.limits.songs = 8; apRenderView(); });
  ap$$("[data-edit-song]").forEach((button) => button.addEventListener("click", () => { const song = AP.songs.find((row) => apId(row.id) === apId(button.dataset.editSong)); apResetDraft(song); apRenderView(); window.scrollTo({ top: 0, behavior: "smooth" }); }));
  ap$$("[data-delete-song]").forEach((button) => button.addEventListener("click", () => apDeleteSong(button.dataset.deleteSong)));
  apBindShowMore();
}
function apBindDonations() { ap$("#donationAdminForm")?.addEventListener("submit", apSaveDonation); }
function apUpdatePreview() {
  const preview = ap$(".admin-preview-card");
  if (!preview) return;

  // Reutilizamos el mismo panel y la misma área de desplazamiento.
  // Reemplazar toda la tarjeta hacía que la barra regresara al inicio.
  const replacement = document.createElement("div");
  replacement.innerHTML = apSongPreview();
  const updated = replacement.firstElementChild;

  for (const selector of [".hero-kicker", "h2", ".admin-preview-meta"]) {
    const existingPart = preview.querySelector(selector);
    const updatedPart = updated.querySelector(selector);
    if (existingPart && updatedPart) existingPart.innerHTML = updatedPart.innerHTML;
  }

  const lyricsPanel = preview.querySelector(".admin-preview-lyrics");
  const updatedLyrics = updated.querySelector(".admin-preview-lyrics");
  if (lyricsPanel && updatedLyrics) {
    const scrollTop = lyricsPanel.scrollTop;
    const scrollLeft = lyricsPanel.scrollLeft;
    lyricsPanel.innerHTML = updatedLyrics.innerHTML;
    lyricsPanel.scrollTop = scrollTop;
    lyricsPanel.scrollLeft = scrollLeft;
  } else {
    preview.innerHTML = updated.innerHTML;
  }
  window.ShalomScoreReader?.upgrade(preview.querySelector(".admin-preview-lyrics"));
}
function apInsertSection(name) { const textarea = ap$("#songLyricsField"); if (!textarea) return; if(textarea.hidden) ap$("[data-lyrics-tab]")?.click(); const start = textarea.selectionStart ?? textarea.value.length; const end = textarea.selectionEnd ?? start; const text = `\n[${name}]\n`; textarea.value = textarea.value.slice(0, start) + text + textarea.value.slice(end); AP.dirty = true; textarea.focus(); textarea.setSelectionRange(start + text.length, start + text.length); apCaptureSongDraft(); apUpdatePreview(); }
function apAddLinkDraft() { apCaptureSongDraft(); const draft = AP.draft; if (!draft.new_link_title || !draft.new_link_url) { apNote("Escribe título y URL para el enlace.", true); return; } AP.links.push({ title: draft.new_link_title, link_type: draft.new_link_type || "Tutorial", platform: draft.new_link_platform || "", url: draft.new_link_url, sort_order: AP.links.length }); Object.assign(AP.draft, { new_link_title: "", new_link_url: "" }); AP.dirty = true; AP.recovery?.save(AP); apRenderView(); }
function apAddCapoDraft() { apCaptureSongDraft(); const draft = AP.draft, position = Number(draft.new_capo_position || 0); if (position < 1 || !draft.new_capo_key) { apNote("Indica una posición válida y las figuras de la versión de capo.", true); return; } AP.capos.push({ label: draft.new_capo_label || `Capo ${position} · ${draft.new_capo_key}`, capo_position: position, capo_key: draft.new_capo_key, sort_order: AP.capos.length }); Object.assign(AP.draft, { new_capo_label: "", new_capo_position: "0", new_capo_key: "" }); AP.dirty = true; AP.recovery?.save(AP); apRenderView(); }

async function apSaveArtist(event) { event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget).entries()); if (!String(data.name || "").trim()) return; const payload = { name: String(data.name).trim(), slug: apSlug(data.name), artist_type: String(data.artist_type || "").trim() || "general", description: String(data.description || "").trim() || null }; const result = AP.edits.artist ? await AdminPro.from("artists").update(payload).eq("id", AP.edits.artist) : await AdminPro.from("artists").insert([payload]); if (result.error) { apNote(`Error: ${result.error.message}`, true); return; } AP.edits.artist = null; await apRefresh("Artista guardado."); }
async function apSaveAlbum(event) { event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget).entries()); const payload = { artist_id: data.artist_id, title: String(data.title || "").trim(), slug: apSlug(data.title), sort_order: Number(data.sort_order || 0), description: String(data.description || "").trim() || null }; if (!payload.artist_id || !payload.title) { apNote("Selecciona artista y escribe el nombre del álbum.", true); return; } const result = AP.edits.album ? await AdminPro.from("albums").update(payload).eq("id", AP.edits.album) : await AdminPro.from("albums").insert([payload]); if (result.error) { apNote(`Error: ${result.error.message}`, true); return; } AP.edits.album = null; await apRefresh("Álbum guardado."); }
function apSongPublication(draft, id, expected) {
  return window.ShalomAdminSongPublication.prepare(draft, id, expected, AP.links, AP.capos);
}
async function apSaveSong(event) {
  event.preventDefault();
  if (AP.songSaving) return;
  apCaptureSongDraft();
  const draft = AP.draft, edit = AP.songEdit, owner = AP.user?.id;
  if (!draft || !edit || !owner) { apNote("Abre el editor con una sesión autorizada.", true); return; }
  const validation = window.ShalomAdminSongPublication.validate(draft);
  if (validation) { apNote(validation, true); return; }
  if (AP.edits.song && (edit.id !== AP.edits.song || !edit.expected)) {
    apNote("No se conoce la revisión original. Conserva tu borrador y vuelve a abrir el canto antes de publicar.", true);
    return;
  }
  // A retry after an ambiguous network result reuses the same identifier; it cannot create a duplicate.
  try { if (!edit.id) edit.id = crypto.randomUUID(); }
  catch { apNote("No se pudo generar un identificador seguro para el canto.", true); return; }
  AP.recovery?.save(AP);
  const payload = apSongPublication(draft, edit.id, edit.expected);
  const snapshot = JSON.stringify([draft, AP.links, AP.capos]);
  const current = () => AP.user?.id === owner && AP.songEdit === edit;
  AP.songSaving = true;
  apNote("Guardando canto y relaciones…");
  try {
    let result;
    if (!payload.p_expected) result = await AdminPro.rpc("admin_publish_song", payload);
    else {
      const protection=window.ShalomPositionPublication;
      if(!protection||!window.ShalomChords||!window.ShalomStudioCodec)throw Error("No está disponible la protección de acompañamientos.");
      const previous=await AdminPro.from("songs").select("id,updated_at,lyrics,tone,capo_position,capo_key").eq("id",payload.p_song.id).maybeSingle();
      if(previous.error)throw previous.error;
      if(!previous.data||previous.data.updated_at!==payload.p_expected)throw protection.conflict();
      if(!current())return;
      const arrangement=await AdminPro.from("song_studio_arrangements").select("song_id,song_revision,updated_at,arrangement").eq("song_id",payload.p_song.id).maybeSingle();
      if(arrangement.error)throw arrangement.error;
      if(!current())return;
      const protectedPayload=protection.prepare(payload,previous.data,arrangement.data,window.ShalomChords.sourceRows,window.ShalomStudioCodec.rebindPositions);
      result=await AdminPro.rpc("admin_publish_song_with_studio_positions",protectedPayload);
      if(result.error)throw protection.explain(result.error);
    }
    if (result.error) throw result.error;
    if (result.data?.id !== edit.id || !result.data.updated_at || result.data.updated_at === payload.p_expected) throw Error("El servidor no confirmó la publicación.");
    if (!current()) return;
    // Preserve changes typed while a request was pending; advance only the confirmed revision.
    if (JSON.stringify([AP.draft, AP.links, AP.capos]) !== snapshot) {
      AP.recovery?.remove(AP.edits.song);
      edit.expected = result.data.updated_at;
      AP.edits.song = edit.id;
      AP.recovery?.save(AP);
      await apRefresh("Se guardó la revisión enviada. Tus cambios posteriores siguen en el editor.");
      return;
    }
    AP.recovery?.remove(AP.edits.song);
    apResetDraft();
    await apRefresh("Canción guardada.");
  } catch (error) {
    if (current()) apNote("No se confirmó el guardado: " + (error?.message || "error desconocido") + ". Conservamos tu borrador. Si hay un conflicto, revisa el canto antes de reintentar.", true);
  } finally {
    AP.songSaving = false;
  }
}
async function apHandleDeleteError(error) { if (!error) return false; apNote(`Error: ${error.message}`, true); return true; }
async function apDeleteArtist(id) { const usedSongs = AP.songs.some((song) => song._artists.some((artist) => apId(artist.id) === apId(id))); const usedAlbums = AP.albums.some((album) => apId(album.artist_id) === apId(id)); if (usedSongs || usedAlbums) { apNote("No se puede eliminar: este artista tiene canciones o álbumes relacionados.", true); return; } if (!confirm("¿Eliminar este artista?")) return; const { error } = await AdminPro.from("artists").delete().eq("id", id); if (await apHandleDeleteError(error)) return; await apRefresh("Artista eliminado."); }
async function apDeleteCategory(id) { if (AP.categories.some((row) => apId(row.parent_id) === apId(id))) { apNote("No se puede eliminar una categoría con subcategorías.", true); return; } if (AP.songs.some((song) => song._categories.some((category) => apId(category.id) === apId(id)))) { apNote("No se puede eliminar: hay canciones relacionadas.", true); return; } if (!confirm("¿Eliminar esta categoría?")) return; const { error } = await AdminPro.from("categories").delete().eq("id", id); if (await apHandleDeleteError(error)) return; await apRefresh("Categoría eliminada."); }
async function apDeleteAlbum(id) { if (!confirm("¿Eliminar este álbum? Las canciones no se eliminarán.")) return; const removed = await AdminPro.from("album_songs").delete().eq("album_id", id); if (removed.error) { apNote(`Error: ${removed.error.message}`, true); return; } const { error } = await AdminPro.from("albums").delete().eq("id", id); if (await apHandleDeleteError(error)) return; await apRefresh("Álbum eliminado."); }
async function apDeleteSong(id) {
  if (typeof window.ShalomAdminBackup?.deleteSong !== "function") {
    apNote("La protección de papelera no está disponible. No se eliminará el canto.", true);
    return;
  }
  return window.ShalomAdminBackup.deleteSong(id);
}
async function apSaveDonation(event) { event.preventDefault(); const raw = Object.fromEntries(new FormData(event.currentTarget).entries()); const payload = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, String(value || "").trim() || null])); const result = AP.donation?.id ? await AdminPro.from("donation_settings").update(payload).eq("id", AP.donation.id) : await AdminPro.from("donation_settings").insert([payload]); if (result.error) { apNote(`Error: ${result.error.message}`, true); return; } await apRefresh("Datos de donación guardados."); }
async function apRefresh(message) { try { await apLoadData(); apRenderShell(); apNote(message); } catch (error) { apNote(`Error: ${error.message || "No se pudo actualizar."}`, true); } }

let apAuthGeneration = 0;
let apDraftOwner = null;
async function apSetSession(session) {
  const generation = ++apAuthGeneration;
  if (apDraftOwner !== session?.user?.id) {
    AP.recovery?.signOut();
    AP.recovery = null;
    AP.draft = AP.songEdit = AP.edits.song = null;
    AP.dirty = false;
    AP.links = [];
    AP.capos = [];
    apDraftOwner = null;
    ap$("#adminWorkspace")?.replaceChildren();
  }
  // No mostrar herramientas por el solo hecho de estar autenticado:
  // cada acceso debe estar autorizado en la lista privada de Supabase.
  AP.user = null;
  ap$("#adminLoginSection")?.classList.remove("admin-hidden");
  ap$("#adminWorkspace")?.classList.add("admin-hidden");
  if (!session?.user) return;
  try {
    const { data: authorized, error: authError } = await AdminPro.rpc("jhd_is_admin");
    if (generation !== apAuthGeneration) return;
    if (authError) throw authError;
    if (authorized !== true) {
      await AdminPro.auth.signOut();
      const message = ap$("#adminLoginMessage");
      if (message) message.textContent = "Esta cuenta no tiene permiso para administrar SHALOM.";
      return;
    }
    AP.user = session.user;
    apDraftOwner = AP.user.id;
    AP.recovery ||= window.ShalomAdminRecovery.create(apDraftOwner, () => sessionStorage, text => apNote(text, true));
    ap$("#adminLoginSection")?.classList.add("admin-hidden");
    ap$("#adminWorkspace")?.classList.remove("admin-hidden");
    await apLoadData();
    if (generation !== apAuthGeneration) return;
    if (!AP.draft) {
      const recent = AP.recovery.recent();
      apResetDraft(AP.songs.find(song => song.id === recent));
    }
    apRenderShell();
  } catch (error) {
    if (generation !== apAuthGeneration) return;
    AP.user = null;
    ap$("#adminLoginSection")?.classList.remove("admin-hidden");
    ap$("#adminWorkspace")?.classList.add("admin-hidden");
    const message = ap$("#adminLoginMessage");
    if (message) message.textContent = "No se pudo comprobar el acceso de administrador: " + (error.message || "error desconocido");
  }
}
async function apStart() {
  apNav();
  if (!AdminPro) { const box = ap$("#adminLoginMessage"); if (box) box.textContent = "No se pudo iniciar la conexión con Supabase."; return; }
  const { data } = await AdminPro.auth.getSession(); await apSetSession(data?.session);
  AdminPro.auth.onAuthStateChange((_event, session) => { apSetSession(session); });
}
apStart();

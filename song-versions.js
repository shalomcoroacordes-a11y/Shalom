(() => {
  if (window.__jhdSongVersions) return;
  window.__jhdSongVersions = true;

  const db = window.supabaseClient;
  const params = new URLSearchParams(location.search);
  const familyLimit = 200;
  const songHref = (song) => song.slug
    ? `cancion.html?slug=${encodeURIComponent(song.slug)}`
    : `cancion.html?id=${encodeURIComponent(song.id)}`;

  async function currentSongId() {
    const id = params.get("id");
    if (id) return id;
    const slug = params.get("slug");
    if (!slug || !db) return "";
    const { data, error } = await db.from("songs").select("id").eq("slug", slug).maybeSingle();
    if (error) throw error;
    return String(data?.id || "");
  }

  // Resolve the connected family, not just the current song's direct neighbors.
  // A sibling must be reachable from either the original or another arrangement.
  async function loadFamily(id) {
    const ids = new Set([id]);
    const edges = new Map();
    let frontier = [id];
    while (frontier.length) {
      const batch = frontier.splice(0, 40);
      const results = await Promise.all(["parent_song_id", "version_song_id"].map((column) =>
        db.from("song_versions").select("*")
          .in(column, batch).limit(familyLimit + 1)
      ));
      for (const result of results) {
        if (result.error) throw result.error;
        if ((result.data || []).length > familyLimit) throw new Error("Version family exceeds limit");
        for (const edge of result.data || []) {
          if (!edge.parent_song_id || !edge.version_song_id || (edge.relation_kind!=null&&edge.relation_kind!=="version")) continue;
          edges.set(String(edge.id), edge);
          for (const key of [edge.parent_song_id, edge.version_song_id].map(String)) {
            if (ids.has(key)) continue;
            ids.add(key);
            if (ids.size > familyLimit) throw new Error("Version family exceeds limit");
            frontier.push(key);
          }
        }
      }
    }
    const ordered = [...edges.values()].sort((a, b) =>
      Number(a.sort_order || 0) - Number(b.sort_order || 0) ||
      String(a.id).localeCompare(String(b.id))
    );
    const incoming = new Map();
    for (const edge of ordered) {
      const key = String(edge.version_song_id);
      if (!incoming.has(key)) incoming.set(key, edge);
    }
    return { ids: [...ids], incoming };
  }

  async function artistText(ids) {
    // Metadata is supplementary: a failed artist query must not hide arrangements.
    try {
      const {data,error}=await db.from("song_artists").select("song_id,artists(name)").in("song_id",ids);
      if(error)return new Map();
      const names=new Map();
      for(const row of data||[]){
        const id=String(row.song_id), name=row.artists?.name;
        if(!name)continue;
        if(!names.has(id))names.set(id,new Set());
        names.get(id).add(name);
      }
      return new Map([...names].map(([id,values])=>[id,[...values].join(" · ")]));
    }catch{return new Map();}
  }

  function description(song, edge, artist) {
    const name = edge ? edge.label || "Versión alternativa" : "Versión original";
    const capo = Number(song.capo_position || 0);
    return [
      name,
      song.title,
      artist,
      song.tone && `Tono ${song.tone}`,
      capo > 0 ? `Capo ${capo}${song.capo_key ? ` (figuras en ${song.capo_key})` : ""}` : "Sin capo"
    ].filter(Boolean).join(" · ");
  }

  function renderSelector(id, songs, incoming, artists) {
    const meta = document.getElementById("songMeta");
    if (!meta?.parentNode || songs.length < 2 || !songs.some((song) => String(song.id) === id)) return;
    if (document.getElementById("songVersionsSection")) return;
    const section = document.createElement("div");
    section.id = "songVersionsSection";
    section.className = "song-filters";
    const label = document.createElement("label");
    label.htmlFor = "songVersionSelect";
    label.textContent = "Versión musical";
    const select = document.createElement("select");
    select.id = "songVersionSelect";
    select.className = "filter-btn";
    for (const song of songs) {
      const key = String(song.id);
      const option = document.createElement("option");
      option.value = key;
      option.textContent = description(song, incoming.get(key), artists.get(key));
      option.selected = key === id;
      select.append(option);
    }
    select.value = id;
    select.addEventListener("change", () => {
      const target = songs.find((song) => String(song.id) === select.value);
      if (target && String(target.id) !== id) location.assign(songHref(target));
    });
    section.append(label, select);
    const notes = incoming.get(id)?.notes;
    if (notes) {
      const text = document.createElement("small");
      text.className = "muted-text";
      text.textContent = notes;
      section.append(text);
    }
    meta.parentNode.insertBefore(section, meta);
  }

  async function loadVersions() {
    if (!db) return;
    try {
      const id = await currentSongId();
      if (!id) return;
      const { ids, incoming } = await loadFamily(id);
      if (ids.length < 2) return;
      const { data, error } = await db.from("songs")
        .select("id,title,slug,tone,capo_position,capo_key").in("id", ids);
      if (error) throw error;
      const songs = (data || []).sort((a, b) => {
        const ea = incoming.get(String(a.id)), eb = incoming.get(String(b.id));
        return Number(Boolean(ea)) - Number(Boolean(eb)) ||
          Number(ea?.sort_order || 0) - Number(eb?.sort_order || 0) ||
          String(a.title || "").localeCompare(String(b.title || ""), "es") ||
          String(a.id).localeCompare(String(b.id));
      });
      renderSelector(id, songs, incoming, await artistText(songs.map(song=>String(song.id))));
    } catch {
      // A missing table, unavailable server or incomplete family must not block
      // the current song reader or change any saved data.
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", loadVersions, { once: true });
  else loadVersions();
})();

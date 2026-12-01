/* Shared backup mechanics. Callers own table order, UI, permissions and recovery policy. */
(() => {
  const PAGE_SIZE = 500;
  // Dependency order is used for imports and both kinds of export.
  const TABLES = Object.freeze([
    "artists",
    "categories",
    "albums",
    "songs",
    "donation_settings",
    "song_artists",
    "song_categories",
    "album_songs",
    "song_links",
    "song_capo_versions",
    "artist_featured_songs",
    "song_versions",
    "song_studio_arrangements"
  ]);
  const FORMAT = "SHALOM backup";
  const VERSION = 2;
  const conflictKey = (table) => table === "artist_featured_songs" ? "artist_id,song_id" : table === "song_studio_arrangements" ? "song_id" : "id";
  const object = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  const revision = (value) => typeof value === "string" && Number.isFinite(Date.parse(value));
  // Exact timestamp strings are intentional: JS Date truncates PostgreSQL microseconds.
  // A different representation is conservatively treated as stale, never republished.
  function planStudioRestore(catalog) {
    const songs = new Map();
    for (const song of catalog.songs || []) {
      if (!song.id || songs.has(song.id)) throw new Error("El respaldo contiene identificadores de canto inválidos o repetidos.");
      songs.set(song.id, song);
    }
    const seen = new Set(), current = [];
    let stale = 0;
    for (const row of catalog.song_studio_arrangements || []) {
      const song = songs.get(row.song_id);
      if (!song || seen.has(row.song_id) || !revision(row.song_revision) || !revision(song.updated_at) ||
          !object(row.arrangement) || String(row.arrangement.v) !== "1") {
        throw new Error("El respaldo contiene un arreglo Studio inválido o sin su canto original.");
      }
      seen.add(row.song_id);
      if (row.song_revision !== song.updated_at) { stale++; continue; }
      current.push({ song_id: row.song_id, arrangement: row.arrangement });
    }
    return { current, stale };
  }
  function planMusicalRelationRestore(catalog, typed) {
    const songs = new Set((catalog.songs || []).map(row => String(row.id)));
    const ids = new Set(), pairs = new Set();
    return (catalog.song_versions || []).map(row => {
      const kind = Object.hasOwn(row, "relation_kind") ? row.relation_kind : "version";
      const parent = String(row.parent_song_id || ""), child = String(row.version_song_id || "");
      const pair = JSON.stringify([parent, child]);
      if (!row.id || ids.has(row.id) || pairs.has(pair) || !parent || !child || parent === child ||
          !songs.has(parent) || !songs.has(child) || !["version", "related", "contains_fragment"].includes(kind)) {
        throw new Error("El respaldo contiene una relación musical inválida, repetida o sin su canto.");
      }
      ids.add(row.id); pairs.add(pair);
      if (!typed && kind !== "version") throw new Error("El servidor no admite todos los tipos de relación musical del respaldo.");
      const prepared = { ...row };
      if (typed) prepared.relation_kind = kind;
      else delete prepared.relation_kind;
      return prepared;
    });
  }

  async function prepareMusicalRelationRestore(db, catalog) {
    if (!(catalog.song_versions || []).length) return [];
    const result = await db.from("song_versions").select("relation_kind").limit(1);
    if (result.error && !["42703", "PGRST204"].includes(result.error.code)) throw new Error("No se pudo comprobar la compatibilidad de las relaciones musicales: " + result.error.message);
    return planMusicalRelationRestore(catalog, !result.error);
  }

  function bindStudioRevisions(plan, revisions) {
    return plan.current.map((row) => {
      const actual = revisions.get(row.song_id);
      if (!revision(actual)) throw new Error("No se confirmó la nueva revisión de un canto. No se publicaron sus arreglos Studio.");
      return { ...row, song_revision: actual };
    });
  }
  const filenameDate = () => new Date().toISOString().replace(/[:.]/g, "-");
  function cleanRow(row, keepId = true) {
    const out = {};
    const blocked = new Set(["created_at", "updated_at", "artist", "artists", "album", "albums", "category", "categories"]);
    Object.entries(row || {}).forEach(([key, value]) => {
      if (key.startsWith("_") || blocked.has(key)) return;
      if (!keepId && key === "id") return;
      out[key] = value;
    });
    return out;
  }

  // Compare complete persisted relation values, not IDs generated on insert.
  function relationKey(row) {
    const stable = (value) => {
      if (Array.isArray(value)) return value.map(stable);
      if (!value || typeof value !== "object") return value;
      return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]));
    };
    return JSON.stringify(stable(cleanRow(row, false)));
  }

  function missingRelations(saved, existing) {
    const remaining = new Map();
    for (const row of existing) {
      const key = relationKey(row);
      remaining.set(key, (remaining.get(key) || 0) + 1);
    }
    return saved.map((row) => cleanRow(row, false)).filter((row) => {
      const key = relationKey(row);
      const count = remaining.get(key) || 0;
      if (!count) return true;
      remaining.set(key, count - 1);
      return false;
    });
  }

  async function selectAll(db, table, mapError = (error) => error) {
    const all = [];
    let start = 0;
    while (true) {
      let query = db.from(table).select("*");
      for (const key of conflictKey(table).split(",")) query = query.order(key, { ascending: true });
      const result = await query.range(start, start + PAGE_SIZE - 1);
      if (result.error) throw mapError(result.error, table);
      const batch = result.data || [];
      all.push(...batch);
      if (batch.length < PAGE_SIZE) return all;
      start += PAGE_SIZE;
    }
  }

  function downloadJson(payload, filename) {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  window.ShalomAdminBackupCore = Object.freeze({ TABLES, FORMAT, VERSION, conflictKey, planStudioRestore, planMusicalRelationRestore, prepareMusicalRelationRestore, bindStudioRevisions, cleanRow, missingRelations, selectAll, downloadJson, filenameDate });
})();

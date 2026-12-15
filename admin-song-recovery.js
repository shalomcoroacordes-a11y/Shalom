/* One private working copy per song, for this tab and authorized account only. */
(() => {
  function create(owner, storage, warn) {
    if (!owner) throw Error("Falta la cuenta del editor.");
    const prefix = "shalom:editing:" + owner + ":";
    const key = id => prefix + (id || "new");
    const last = prefix + "active";
    const memory = new Map();
    let selected;
    function access(action) {
      try { return action(storage()); }
      catch { warn("No se pudo usar el almacenamiento de la pestaña. Copia tus cambios antes de recargar."); }
    }
    function read(id) {
      const name = key(id);
      if (memory.has(name)) return memory.get(name);
      const value = access(db => JSON.parse(db.getItem(name)));
      if (!value || value.id !== (id || null) || !value.songEdit || !value.draft ||
          !Array.isArray(value.links) || !Array.isArray(value.capos) ||
          (id && value.songEdit.id !== id)) return null;
      return value;
    }
    function select(id) {
      selected = id || null;
      access(db => db.setItem(last, JSON.stringify(selected)));
    }
    function save(state) {
      if (state.user?.id !== owner || !state.songEdit || !state.dirty) return;
      const id = state.edits.song || null;
      const {draft, songEdit, links, capos} = state;
      const copy = JSON.stringify({id, songEdit, draft, links, capos});
      memory.set(key(id), JSON.parse(copy));
      if (selected !== id) select(id);
      access(db => db.setItem(key(id), copy));
    }
    function remove(id) {
      memory.set(key(id), null);
      access(db => db.removeItem(key(id)));
    }
    function signOut() {
      memory.clear();
      access(db => {
        for (let i = db.length - 1; i >= 0; i--) {
          const name = db.key(i);
          if (name?.startsWith(prefix)) db.removeItem(name);
        }
      });
    }
    return {read, select, save, remove, signOut, recent: () => access(db => JSON.parse(db.getItem(last)))};
  }
  window.ShalomAdminRecovery = Object.freeze({create});
})();

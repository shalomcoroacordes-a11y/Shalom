const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const source = readFileSync(join(__dirname, "..", "song-versions.js"), "utf8");
const songs = [
  { id: "a", title: "Original", tone: "C" },
  { id: "b", title: "Arreglo", tone: "D", capo_position: 2, capo_key: "C" },
  { id: "c", title: "Otro", tone: "E" },
  { id: "d", title: "No relacionado", tone: "F" }
];
const artists = [{song_id:"b",artists:{name:"Coro de prueba"}}];
const edges = [
  { id: "1", parent_song_id: "a", version_song_id: "b", label: "Acústica", sort_order: 0 },
  { id: "2", parent_song_id: "a", version_song_id: "c", label: "Coral", sort_order: 1 }
];

function element() {
  return {
    children: [],
    append(...items) { this.children.push(...items); },
    addEventListener(name, handler) { this[name] = handler; }
  };
}

async function scenario(id, { fail = false, relations = edges, available = songs } = {}) {
  let section, related, navigation;
  const meta = { parentNode: { insertBefore(value) { if(value.id==='songRelatedSection')related=value;else section=value; } } };
  const db = { from(table) {
    return {
      select() { return this; },
      in(column, ids) {
        this.rows = (table === "songs" ? available : table === "song_artists" ? artists : relations).filter(row => ids.includes(row[column]));
        return this;
      },
      limit() {
        return Promise.resolve({ data: this.rows, error: fail ? { message: "missing relation" } : null });
      },
      then(resolve) { resolve({ data: this.rows, error: null }); }
    };
  } };
  const document = {
    readyState: "loading",
    getElementById(key) { return key === "songMeta" ? meta : null; },
    createElement: element,
    addEventListener(name, handler) { this.run = handler; }
  };
  vm.runInNewContext(source, {
    window: { supabaseClient: db }, document, URLSearchParams,
    location: { search: "?id=" + id, assign(value) { navigation = value; } }
  });
  await document.run();
  return { section, related, get navigation() { return navigation; } };
}

test("sibling versions, selected arrangement, concert key and capo shapes", async () => {
  const result = await scenario("b");
  const select = result.section.children[1];
  assert.equal(select.children.length, 3);
  assert.equal(select.value, "b");
  const option = select.children.find(row => row.value === "b");
  assert.equal(option.selected, true);
  assert.match(option.textContent, /Coro de prueba/);
  assert.match(option.textContent, /Acústica.*Tono D.*Capo 2.*figuras en C/);
  select.value = "c";
  select.change();
  assert.equal(result.navigation, "cancion.html?id=c");
});

test("single song and missing relation do not alter reader", async () => {
  assert.equal((await scenario("d")).section, undefined);
  assert.equal((await scenario("b", { fail: true })).section, undefined);
});

test("cycles terminate without duplicate options", async () => {
  const result = await scenario("b", { relations: [...edges,
    { id: "3", parent_song_id: "c", version_song_id: "a" }
  ] });
  assert.equal(result.section.children[1].children.length, 3);
});

test("missing song records do not offer broken links", async () => {
  const result = await scenario("b", { available: songs.filter(row => row.id !== "c") });
  assert.equal(result.section.children[1].children.length, 2);
  assert.equal((await scenario("b", { available: [songs[0]] })).section, undefined);
});

test("fragment and related links remain separate from arrangement selector", async () => {
 const relations=[...edges,{id:"3",parent_song_id:"a",version_song_id:"d",relation_kind:"contains_fragment",notes:"Coro compartido"}];
 const result=await scenario("a",{relations});
 assert.equal(result.section.children[1].children.length,3);
 assert.equal(result.related.children[1].children[0].href,"cancion.html?id=d");
 assert.match(result.related.children[1].children[1].textContent,/Contiene un fragmento/);
 const reverse=await scenario("d",{relations});
 assert.equal(reverse.section,undefined);
 assert.match(reverse.related.children[1].children[1].textContent,/Este canto contiene/);
 const sibling=await scenario("b",{relations});assert.equal(sibling.related,undefined);
});

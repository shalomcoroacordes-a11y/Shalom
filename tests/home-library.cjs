const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const data = {
  artists: [{id:"a",name:"Coro"}], songs: [{id:"s",title:"Canto",difficulty:"Fácil"}],
  categories:[{id:"c",name:"Entrada"}], song_categories:[{song_id:"s",category_id:"c"}],
  song_artists:[{song_id:"s",artist_id:"a"}]
};
const calls = [];
const sb = {from(table) {
  calls.push(table);
  return {select(){return this;},order(){return this;},data:data[table]};
}};
const code = fs.readFileSync("home.js", "utf8");
const scope = {JHD:{sb,normalize:value=>value.toLowerCase()},sessionStorage:{setItem(){},getItem(){return null;}}};
vm.runInNewContext(code.slice(code.indexOf("  const CACHE_KEY"),code.indexOf("  function installSearch()")),scope);
(async()=>{
  const [rows, result] = await Promise.all([scope.loadLibrary(),scope.buildSearchIndex()]);
  assert.equal(rows.length,5);
  assert.equal(result.songs[0].artists[0],"Coro");
  assert.equal(result.songs[0].categories[0],"Entrada");
  assert.match(result.songs[0].search,/fácil/);
  await scope.buildSearchIndex();
  assert.equal(calls.length,5);
  assert.equal(new Set(calls).size,5);
  console.log("Home and search reuse pending requests and preserve artist and category names.");
})().catch(error=>{console.error(error);process.exitCode=1;});

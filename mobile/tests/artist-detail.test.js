const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {buildCatalog}=require("../src/catalog");
const {navigateDetail,handleBack,readerFullscreenAvailable}=require("../src/navigation-core");
const {selectDetailRecords}=require("../src/library-selectors");
const h=(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity).filter(Boolean)});
const moduleForTest={exports:{}};
vm.runInNewContext(fs.readFileSync("src/artist-detail-ui.js","utf8"),{module:moduleForTest,require(name){
 if(name==="react")return {createElement:h};
 if(name==="react-native")return {View:"View",Text:"Text"};
 if(name==="./catalog")return require("../src/catalog");
 throw Error(name);
}});
const {ArtistDetailScreen,recentArtistSongs}=moduleForTest.exports;
const artist={id:"a",name:"Coro Ejemplo",avatar_url:"https://example.org/photo",bio:"Biografía original",
 youtube_url:"https://example.org/youtube",instagram_url:"https://example.org/instagram",spotify_url:"javascript:alert(1)"};
const songs=[
 {id:"old",title:"Antiguo",artist_id:"a",created_at:"2024-01-01T01:00:00Z",updated_at:"2026-12-01T01:00:00Z"},
 {id:"c",title:"C",artist_id:"a",created_at:"2025-01-01T01:00:00Z"},
 {id:"b",title:"B",artist_id:"a",created_at:"2025-01-01T01:00:00Z"},
 {id:"a",title:"A",created_at:"2025-01-02T01:00:00Z"},
 {id:"missing",title:"Sin fecha",artist_id:"a",updated_at:"2026-12-02T00:00:00Z"},
 {id:"invalid",title:"Fecha inválida",artist_id:"a",created_at:"no es fecha"},
 {id:"other",title:"Otro artista",artist_id:"z",created_at:"2026-03-02T01:00:00Z"}
];
const model=buildCatalog({artists:[artist,{id:"z",name:"Otro"}],songs,song_artists:[{song_id:"a",artist_id:"a"}],
 albums:[{id:"al",artist_id:"a",title:"Álbum propio"},{id:"other",artist_id:"z",title:"Ajeno"}],
 album_songs:[{song_id:"a",album_id:"al"}]});
const available=model.songsForArtist("a"),oldOrder=available.map(x=>x.id);
assert.equal(Array.from(recentArtistSongs(available),s=>s.id).join(","),"a,b,c");
assert.deepEqual(available.map(x=>x.id),oldOrder);
assert.equal(recentArtistSongs([{created_at:null},{created_at:"bad",updated_at:"2026-01-01"}]).length,0);
const calls=[];
const cascade=key=>(value)=>calls.push([key,value]);
const props={artist,model,styles:{},ui:{label:(s)=>h("Label",{text:s}),title:(s)=>h("Title",{text:s}),Btn:"Btn",SongRow:"Song",EntityRow:"Album"},
 openSong:cascade("song"),openAlbum:cascade("album"),openLink:cascade("link"),showAll:cascade("all")};
function nodes(node){return node&&typeof node==="object"?[node,...node.children.flatMap(nodes)]:[]}
const flat=nodes(ArtistDetailScreen(props)),text=flat.map(x=>x.props.text).filter(Boolean);
assert.ok(text.includes("6 cantos · 1 álbum"));
assert.ok(text.indexOf("YouTube ↗")<text.indexOf("Cantos recientes"));
assert.ok(text.indexOf("Cantos recientes")<text.indexOf("Álbumes"));
assert.ok(text.indexOf("Álbumes")<text.indexOf("Ver los 6 cantos ›"));
assert.ok(!text.some(x=>x.includes("Spotify")));
assert.ok(!flat.some(node=>node.props.source?.uri===artist.avatar_url));
assert.equal(flat.filter(x=>x.type==="Song").map(x=>x.props.song.id).join(","),"a,b,c");
assert.equal(flat.filter(x=>x.type==="Album").map(x=>x.props.item.id).join(","),"al");
for(const wanted of ["YouTube ↗","Ver los 6 cantos ›"])flat.find(x=>x.props.text===wanted).props.onPress();
flat.find(x=>x.type==="Song").props.onPress();
flat.find(x=>x.type==="Album").props.onPress();
assert.deepEqual(calls.map(([key,value])=>[key,value?.id||value]),[
 ["link","https://example.org/youtube"],["all",undefined],["song","a"],["album","al"]]);
const missingText=nodes(ArtistDetailScreen({...props,artist:{id:"none",name:"Sin registros"}}))
 .map(x=>x.props.text).filter(Boolean);
assert.deepEqual(missingText,["0 cantos","Este artista todavía no tiene cantos."]);
const root={type:"artist",id:"a"},list={type:"artistSongs",id:"a"},song={type:"song",id:"a"};
const state={detail:root,detailHistoryRef:{current:[]}};
const controls={setDetail:detail=>state.detail=detail};
navigateDetail(list,state,controls);
assert.equal(selectDetailRecords(model,list).focusedArtist,artist);
assert.equal(readerFullscreenAvailable("Artistas",list,false,false),false);
navigateDetail(song,state,controls);
handleBack(state,controls);assert.equal(state.detail,list);
handleBack(state,controls);assert.equal(state.detail,root);
console.log("Artist detail: dates, links, optional groups and full-catalog navigation verified.");

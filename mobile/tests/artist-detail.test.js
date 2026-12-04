const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {buildCatalog}=require("../src/catalog");
const {navigateDetail,handleBack,readerFullscreenAvailable}=require("../src/navigation-core");
const {selectDetailRecords}=require("../src/library-selectors");
const h=(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity).filter(Boolean)});
const moduleForTest={exports:{}};
let activeHooks=[],hook=0;
const renderComponent=(node,hooks=[])=>{activeHooks=hooks;hook=0;return node.type(node.props);};
vm.runInNewContext(fs.readFileSync("src/artist-detail-ui.js","utf8"),{module:moduleForTest,require(name){
 if(name==="react")return {createElement:h,useMemo:fn=>fn(),useState(initial){
  const state=activeHooks,index=hook++;
  if(!(index in state))state[index]=initial;
  return [state[index],value=>{state[index]=value;}];
 }};
 if(name==="react-native")return {View:"View",Text:"Text",Pressable:"Button",ScrollView:"ScrollView",Image:"Image"};
 if(name==="./catalog")return require("../src/catalog");
 if(name==="./favorites")return require("../src/favorites");
 throw Error(name);
}});
const {ArtistDetailScreen,recentArtistSongs,artistInitials,createArtistView,rememberArtistOffset}=moduleForTest.exports;
const artist={id:"a",name:"Coro Ejemplo",avatar_url:"https://example.org/photo",bio:"Biografía original", facebook_url:"https://example.org/fb",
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
 albums:[{id:"al",artist_id:"a",title:"Álbum propio"},{id:"cover",artist_id:"a",title:"Con portada",cover_url:"https://example.org/cover.png"},{id:"other",artist_id:"z",title:"Ajeno"}],
 album_songs:[{song_id:"a",album_id:"al"}]});
const available=model.songsForArtist("a"),oldOrder=available.map(x=>x.id);
assert.equal(Array.from(recentArtistSongs(available),s=>s.id).join(","),"a,b,c");
assert.deepEqual(available.map(x=>x.id),oldOrder);
assert.equal(recentArtistSongs([{created_at:null},{created_at:"bad",updated_at:"2026-01-01"}]).length,0);
const calls=[];
const cascade=key=>(value)=>calls.push([key,value]);
const view=createArtistView();
const props={artist,model,view,likedIds:["a"],savedIcon:"saved",styles:{},ui:{label:(s)=>h("Label",{text:s}),title:(s)=>h("Title",{text:s}),Btn:"Btn",EntityRow:"Album"},
 openSong:cascade("song"),openAlbum:cascade("album"),openLink:cascade("link"),showAll:cascade("all")};
function nodes(node){return node&&typeof node==="object"?[node,...node.children.flatMap(nodes)]:[]}
const tree=ArtistDetailScreen(props),flat=nodes(tree);
const caption=n=>n.props.text||n.children.find(c=>typeof c==="string");
const byComponent=name=>flat.find(x=>x.type.name===name);
assert.equal(artistInitials("  ¡Ángeles   del Señor!  "),"ÁD");
assert.equal(artistInitials("♪"),"");
assert.ok(flat.some(n=>caption(n)==="CE"&&n.props.accessible===false));
assert.ok(flat.some(n=>caption(n)==="6 cantos · 2 álbumes"));
const catalogButton=flat.find(n=>caption(n)==="Ver los 6 cantos →");
assert.ok(catalogButton&&!catalogButton.props.secondary);
assert.ok(flat.indexOf(catalogButton)<flat.indexOf(byComponent("ArtistAlbums")));
const links=byComponent("ArtistLinks"),linkHooks=[];
let linkNodes=nodes(renderComponent(links,linkHooks));
assert.equal(linkNodes.filter(x=>x.props.accessibilityRole==="link").map(n=>n.props.accessibilityLabel).join(","),"YouTube");
linkNodes.find(n=>n.props.accessibilityLabel==="YouTube").props.onPress();
linkNodes.find(n=>n.props.accessibilityState?.expanded===false).props.onPress();
linkNodes=nodes(renderComponent(links,linkHooks));
assert.equal(linkNodes.filter(x=>x.props.accessibilityRole==="link").map(n=>n.props.accessibilityLabel).join(","),"YouTube,Instagram,Facebook");
assert.equal(view.moreLinks,true);
catalogButton.props.onPress();
const recentRows=flat.filter(n=>n.type.name==="ArtistSongRow");
assert.equal(recentRows.map(n=>n.props.song.id).join(","),"a,b,c");
const first=renderComponent(recentRows[0]),second=renderComponent(recentRows[1]);
assert.equal(first.props.accessibilityLabel,"A, Álbum propio, Guardado");
assert.equal(second.props.accessibilityLabel,"B");
assert.ok(nodes(first).some(n=>n.props.source==="saved"));
first.props.onPress();
const albumNodes=nodes(renderComponent(byComponent("ArtistAlbums")));
const rail=albumNodes.find(n=>n.type==="ScrollView");
const cover=albumNodes.find(n=>n.type.name==="AlbumCover");
assert.equal(renderComponent(cover).props.source.uri,"https://example.org/cover.png");
const plain=albumNodes.filter(n=>n.type==="Album");
assert.equal(plain.map(n=>n.props.item.id).join(","),"al");
plain[0].props.onPress();
rail.props.onScroll({nativeEvent:{contentOffset:{x:52}}});
rememberArtistOffset(view,"y",170);rememberArtistOffset(view,"y",NaN);
assert.equal(view.y,170);
assert.equal(nodes(renderComponent(byComponent("ArtistAlbums"))).find(n=>n.type==="ScrollView").props.contentOffset.x,52);
const bio=byComponent("ArtistBiography"),bioHooks=[];
let bioNodes=nodes(renderComponent(bio,bioHooks));
assert.equal(bioNodes.find(n=>n.props.numberOfLines===2).children[0],artist.bio);
bioNodes.find(n=>n.props.onTextLayout).props.onTextLayout({nativeEvent:{lines:[1,2]}});
assert.equal(nodes(renderComponent(bio,bioHooks)).some(n=>n.props.accessibilityState),false);
bioNodes.find(n=>n.props.onTextLayout).props.onTextLayout({nativeEvent:{lines:[1,2,3]}});
bioNodes=nodes(renderComponent(bio,bioHooks));
bioNodes.find(n=>n.props.accessibilityState?.expanded===false).props.onPress();
assert.equal(view.bioExpanded,true);
assert.ok(!nodes(renderComponent(bio)).some(n=>n.props.numberOfLines===2));
assert.deepEqual(calls.map(([key,value])=>[key,value?.id||value]),[
 ["link","https://example.org/youtube"],["all",undefined],["song","a"],["album","al"]]);
const missing=nodes(ArtistDetailScreen({...props,artist:{id:"none",name:"Sin registros"}}));
assert.deepEqual(missing.filter(x=>x.type==="Label").map(caption),["0 cantos","Este artista todavía no tiene cantos."]);
assert.equal(renderComponent(missing.find(n=>n.type.name==="ArtistLinks")),null);
const root={type:"artist",id:"a"},list={type:"artistSongs",id:"a"},song={type:"song",id:"a"};
const state={detail:root,detailHistoryRef:{current:[]}};
const controls={setDetail:detail=>state.detail=detail};
navigateDetail(list,state,controls);
assert.equal(selectDetailRecords(model,list).focusedArtist,artist);
assert.equal(readerFullscreenAvailable("Artistas",list,false,false),false);
navigateDetail(song,state,controls);
handleBack(state,controls);assert.equal(state.detail,list);
handleBack(state,controls);assert.equal(state.detail,root);
const presentations=new WeakMap([[root,view]]);
assert.equal(presentations.get(state.detail).y,170);
assert.equal(presentations.get({...root}),undefined);
console.log("Artist detail: dates, links, optional groups and full-catalog navigation verified.");

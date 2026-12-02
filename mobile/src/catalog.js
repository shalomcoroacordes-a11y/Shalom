// Modelo de navegación nativa del mismo catálogo público de SHALOM.
const {buildFamilies,buildRelated}=require("./song-versions-core");
const normalize = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const byTitle = (a,b) => String(a.title || a.name || "").localeCompare(String(b.title || b.name || ""), "es");
const names = rows => (rows||[]).map(item=>item?.name || item?.title).filter(Boolean).join(" · ");
const typeLabel = v => ({catolico:"Católico",cristiano:"Cristiano",mixto:"Mixto"})[normalize(v)] || "General";
const index = (rows) => new Map((rows || []).map(x => [String(x.id),x]));
const relationship = (rows) => {
 const map = new Map();
 for(const row of rows || []) {
  const key=String(row.song_id||"");
  if(!key)continue;
  if(!map.has(key))map.set(key,[]);
  map.get(key).push(row);
 }
 return map;
};
function buildCatalog(data={}) {
 const artists=index(data.artists), categories=index(data.categories), albums=index(data.albums);
 const songArtists=relationship(data.song_artists), songCats=relationship(data.song_categories);
 const songAlbums=relationship(data.album_songs), songLinks=relationship(data.song_links);
 const songCapos=relationship(data.song_capo_versions);
 const uniqueById=(rows)=>[...new Map(rows.filter(Boolean).map(row=>[row.id,row])).values()];
 const songs=(data.songs||[]).map(song=>{
  const pick=(map,key,store)=>uniqueById((map.get(String(song.id))||[]).map(link=>store.get(String(link[key]))));
  const _artists=pick(songArtists,"artist_id",artists);
  if(!_artists.length && song.artist_id && artists.has(String(song.artist_id)))_artists.push(artists.get(String(song.artist_id)));
  const _categories=pick(songCats,"category_id",categories);
  if(!_categories.length&&song.category_id&&categories.has(String(song.category_id)))_categories.push(categories.get(String(song.category_id)));
  return {...song,_artists,_categories,
   _albums:pick(songAlbums,"album_id",albums),
   _links:[...(songLinks.get(String(song.id))||[])].sort((a,b)=>(a.sort_order||0)-(b.sort_order||0)),
   _capos:[...(songCapos.get(String(song.id))||[])].sort((a,b)=>(a.sort_order||0)-(b.sort_order||0))};
 }).sort(byTitle);

 function ancestors(item) {
  const path=[],seen=new Set();
  while(item&&!seen.has(String(item.id))) {
   seen.add(String(item.id));path.unshift(item);item=categories.get(String(item.parent_id));
  }
  return path;
 }
 function categoryPath(category) {
  const path=ancestors(category),top=path[0]||category;
  return [typeLabel(top?.song_type),...path.map(x=>x.name||"Carpeta")].join(" › ");
 }
 // Build adjacency once; the visited set also protects malformed cyclic folders.
 const hierarchy=new Map();
 for(const item of categories.values()){
  const parent=String(item.parent_id);
  if(!hierarchy.has(parent))hierarchy.set(parent,[]);
  hierarchy.get(parent).push(String(item.id));
 }
 function descendants(id) {
  const included=new Set([String(id)]),queue=[String(id)];
  for(let cursor=0;cursor<queue.length;cursor++){
   for(const child of hierarchy.get(queue[cursor])||[]){
    if(!included.has(child)){included.add(child);queue.push(child);}
   }
  }
  return included;
 }
 const artistRows=[...artists.values()].sort(byTitle);
 const paths=new Map([...categories.values()].map(category=>[category,categoryPath(category)]));
 const categoryRows=[...categories.values()].sort((a,b)=>paths.get(a).localeCompare(paths.get(b),"es"));
 const albumRows=[...albums.values()].sort(byTitle);
 const medleys=(data.medleys||[]).filter(x=>x.is_published===true&&Array.isArray(x.parts)).sort(byTitle);
 const repertoires=(data.repertoires||[]).filter(x=>x.is_published===true&&Array.isArray(x.items))
  .sort((a,b)=>String(a.event_date||"9999").localeCompare(String(b.event_date||"9999"))||byTitle(a,b));
 // Index sorted songs by relation so a card count no longer scans the library.
 function relationIndex(key){
  const map=new Map();
  for(const song of songs)for(const id of new Set(song[key].map(row=>String(row.id)))){
   if(!map.has(id))map.set(id,[]);
   map.get(id).push(song);
  }
  return map;
 }
 const byArtist=relationIndex("_artists"),byAlbum=relationIndex("_albums"),byCategory=relationIndex("_categories");
 const rank=new Map(songs.map((song,i)=>[song,i]));
 const childIndex=new Map();
 for(const category of categoryRows){
  const parent=String(category.parent_id||"");
  if(!childIndex.has(parent))childIndex.set(parent,[]);
  childIndex.get(parent).push(category);
 }
 for(const rows of childIndex.values())rows.sort((a,b)=>(a.sort_order||0)-(b.sort_order||0)||byTitle(a,b));
 function songsForArtist(id){return [...(byArtist.get(String(id))||[])];}
 function songsForAlbum(id){return [...(byAlbum.get(String(id))||[])];}
 function songsForCategory(id){
  const matches=new Set();
  for(const category of descendants(id))for(const song of byCategory.get(category)||[])matches.add(song);
  return [...matches].sort((a,b)=>rank.get(a)-rank.get(b));
 }
 function children(parentId,type){
  const rows=childIndex.get(String(parentId||""))||[];
  return type?rows.filter(category=>(normalize(category.song_type)||"general")===normalize(type)):[...rows];
 }
 return {songs,versionsForSong:buildFamilies(songs,data.song_versions),relatedForSong:buildRelated(songs,data.song_versions),artists:artistRows,categories:categoryRows,albums:albumRows,medleys,repertoires,
  artistMap:artists,categoryMap:categories,albumMap:albums,
  names,normalize,typeLabel,categoryPath,ancestors,children,descendants,
  songsForArtist,songsForCategory,songsForAlbum};
}
function safeWebUrl(value) {
 try {const url=new URL(value);return ["https:","http:"].includes(url.protocol)?url.href:null}
 catch(_) {return null;}
}
module.exports={buildCatalog,normalize,names,typeLabel,safeWebUrl};
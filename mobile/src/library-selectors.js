// Selectores puros de los listados descargados de SHALOM.
const {normalize,names,typeLabel}=require("./catalog");
const {matchesSearch}=require("./navigation-core");

function favoriteSongs(model,likedSet){
 return model.songs.filter(song=>likedSet.has(String(song.id)));
}

const versionLabel=(model,song)=>model.versionsForSong?.(song.id).find(x=>String(x.song.id)===String(song.id))?.label||"";
function filterSongs(model,{query="",typeFilter="",categoryId="",onlyLiked=false,likedSet=new Set()}={}){
 const term=normalize(String(query??"").trim());
 // Evita recorrer el arbol de categorias una vez por cada canto.
 const descendants=categoryId?model.descendants(categoryId):null;
 return model.songs.filter(song=>{
  if(onlyLiked&&!likedSet.has(String(song.id)))return false;
  if(typeFilter&&song.song_type!==typeFilter)return false;
  if(descendants&&!song._categories.some(c=>descendants.has(String(c.id))))return false;
  if(!term)return true;
  return matchesSearch([song.title,song.tone,song.lyrics,
   names(song._artists),names(song._categories),versionLabel(model,song)],term);
 });
}

function filterArtists(model,{query="",type=""}={}){
 return model.artists.filter(artist=>
  (!type||normalize(typeLabel(artist.artist_type))===type)
  &&matchesSearch([artist.name,artist.description,artist.artist_type],query));
}

function searchHomeSongs(model,query="",limit=6){
 const term=normalize(String(query??"").trim());
 if(!term)return [];
 const matches=song=>matchesSearch([song.title,song.lyrics,names(song._artists),names(song._categories),versionLabel(model,song)],term);
 // Home shows only a small preview; stop once it is complete.
 // Preserve Array.slice semantics for nonstandard limits used by callers.
 if(!Number.isInteger(limit)||limit<0)return model.songs.filter(matches).slice(0,limit);
 const found=[];
 if(!limit)return found;
 for(const song of model.songs){
  if(matches(song))found.push(song);
  if(found.length===limit)break;
 }
 return found;
}

// Keep the original distinction between a closed detail (null) and a missing record (undefined).
function selectDetailRecords(model,detail){
 const active=detail?.type==="song"?model.songs.find(s=>s.id===detail.id):null;
 const focusedArtist=(detail?.type==="artist"||detail?.type==="artistSongs")?model.artistMap.get(detail.id):null;
 const focusedAlbum=detail?.type==="album"?model.albumMap.get(detail.id):null;
 const focusedMedley=detail?.type==="medley"?model.medleys.find(x=>x.id===detail.id):null;
 const focusedRepertoire=detail?.type==="repertoire"?model.repertoires.find(x=>x.id===detail.id):null;
 return {active,focusedArtist,focusedAlbum,focusedMedley,focusedRepertoire};
}
function selectActionSong(model,actionSongId){
 const actionSong=actionSongId?model.songs.find(song=>String(song.id)===String(actionSongId)):null;
 return actionSong;
}
module.exports=Object.freeze({favoriteSongs,filterSongs,filterArtists,searchHomeSongs,selectDetailRecords,selectActionSong});

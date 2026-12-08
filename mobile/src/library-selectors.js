// Selectores puros de los listados descargados de SHALOM.
const {normalize,names,typeLabel}=require("./catalog");
const {matchesSearch}=require("./navigation-core");
const {parseSong}=require("./chords");

function favoriteSongs(model,likedSet){
 return model.songs.filter(song=>likedSet.has(String(song.id)));
}

const versionLabel=(model,song)=>model.versionsForSong?.(song.id).find(x=>String(x.song.id)===String(song.id))?.label||"";
const searchText=value=>normalize(value).replace(/\s+/g," ").trim();

const searchableLyricsCache=new WeakMap();
function searchableLyrics(song){
 const source=song.lyrics;
 const cached=searchableLyricsCache.get(song);
 if(cached&&cached.source===source)return cached.text;
 // Read the same displayed lyric as the reader. Never index the score's
 // chord rows and never mutate the original text or its musical anchors.
 const lines=[];
 for(const row of parseSong(source)){
  if(row.kind==="lyric")lines.push(row.text);
  else if(row.kind==="chords")lines.push(row.lyricLine);
 }
 const text=searchText(lines.join(" "));
 searchableLyricsCache.set(song,{source,text});
 return text;
}

function rankedSongs(model,songs,term,{limit,includeTone=false}={}){
 if(limit===0)return [];
 const exact=[],prefix=[],other=[];
 for(const song of songs){
  const title=searchText(song.title);
  if(title===term){
   exact.push(song);
   if(Number.isInteger(limit)&&limit>0&&exact.length===limit)return exact;
  }else if(title.startsWith(term)){
   prefix.push(song);
  }else if(title.includes(term)||searchableLyrics(song).includes(term)||
    (includeTone&&searchText(song.tone).includes(term))||
    [names(song._artists),names(song._categories),versionLabel(model,song)].some(value=>searchText(value).includes(term))){
   other.push(song);
  }
 }
 const ranked=[...exact,...prefix,...other];
 return limit===undefined?ranked:ranked.slice(0,limit);
}

function filterSongs(model,{query="",typeFilter="",categoryId="",onlyLiked=false,likedSet=new Set()}={}){
 const term=searchText(query);
 // Recorre el árbol de categorías una sola vez por consulta.
 const descendants=categoryId?model.descendants(categoryId):null;
 const eligible=model.songs.filter(song=>{
  if(onlyLiked&&!likedSet.has(String(song.id)))return false;
  if(typeFilter&&song.song_type!==typeFilter)return false;
  if(descendants&&!song._categories.some(c=>descendants.has(String(c.id))))return false;
  return true;
 });
 return term?rankedSongs(model,eligible,term,{includeTone:true}):eligible;
}

function filterArtists(model,{query="",type=""}={}){
 return model.artists.filter(artist=>
  (!type||normalize(typeLabel(artist.artist_type))===type)
  &&matchesSearch([artist.name,artist.description,artist.artist_type],query));
}

function searchHomeSongs(model,query="",limit=6){
 const term=searchText(query);
 return term?rankedSongs(model,model.songs,term,{limit}):[];
}

// Keep the original distinction between a closed detail (null) and a missing record (undefined).
function selectDetailRecords(model,detail){
 const active=detail?.type==="song"?model.songs.find(s=>s.id===detail.id):null;
 const focusedArtist=detail?.type==="artist"?model.artistMap.get(detail.id):null;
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

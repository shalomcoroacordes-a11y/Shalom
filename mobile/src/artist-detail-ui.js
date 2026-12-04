const {createElement:h}=require("react");
const {View,Text}=require("react-native");
const {safeWebUrl}=require("./catalog");

const LINK_FIELDS=Object.freeze([
 ["YouTube","youtube_url"],["Spotify","spotify_url"],
 ["Instagram","instagram_url"],["Facebook","facebook_url"]
]);
const countLabel=(count,singular,plural)=>count+" "+(count===1?singular:plural);

function recentArtistSongs(songs){
 // Catalog edits change updated_at, not when the song was added.
 return songs.flatMap(song=>{
  const added=typeof song.created_at==="string"?Date.parse(song.created_at):NaN;
  return Number.isFinite(added)?[{song,added}]:[];
 }).sort((a,b)=>b.added-a.added||String(a.song.id).localeCompare(String(b.song.id)))
  .slice(0,3).map(({song})=>song);
}

function ArtistDetailScreen({artist,model,styles:S,ui,openSong,openAlbum,openLink,showAll}){
 const {label,title,Btn,SongRow,EntityRow}=ui;
 const songs=model.songsForArtist(artist.id);
 const albums=model.albums.filter(album=>String(album.artist_id??"")===String(artist.id));
 const recent=recentArtistSongs(songs);
 const links=LINK_FIELDS.flatMap(([name,field])=>{
  const url=safeWebUrl(artist[field]);
  return url?[[name,url]]:[];
 });
 const count=countLabel(songs.length,"canto","cantos");
 const summary=[count,albums.length?countLabel(albums.length,"álbum","álbumes"):null].filter(Boolean).join(" · ");
 const bio=artist.bio||artist.description;
 return h(View,null,
  h(Text,{style:S.readerTitle,accessibilityRole:"header"},artist.name),
  label(summary,S.info),
  links.length?h(View,{style:S.rowWrap},...links.map(([name,url])=>h(Btn,{key:name,
   text:name+" ↗",small:true,secondary:true,onPress:()=>openLink(url)}))):null,
  recent.length?h(View,null,title("Cantos recientes"),
   h(View,{style:S.list},...recent.map(song=>h(SongRow,{key:song.id,song,onPress:()=>openSong(song)})))):null,
  albums.length?h(View,null,title("Álbumes"),
   h(View,{style:S.list},...albums.map(album=>h(EntityRow,{key:album.id,item:album,kind:"album",
    description:countLabel(model.songsForAlbum(album.id).length,"canto","cantos"),
    onPress:()=>openAlbum(album.id)})))):null,
  songs.length?h(View,{style:S.sectionHeading},h(Btn,{text:"Ver "+(songs.length===1?"el ":"los ")+count+" ›",
   secondary:true,onPress:showAll})):label("Este artista todavía no tiene cantos.",S.empty),
  bio?h(View,null,title("Acerca del artista"),label(bio,S.description)):null
 );
}
module.exports={ArtistDetailScreen,recentArtistSongs,countLabel};

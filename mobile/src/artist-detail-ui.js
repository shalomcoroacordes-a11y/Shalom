const {createElement:h,useMemo,useState}=require("react");
const {View,Text,Pressable,ScrollView,Image}=require("react-native");
const {safeWebUrl}=require("./catalog");
const {hasFavorite}=require("./favorites");

const LINK_FIELDS=Object.freeze([
 ["YouTube","youtube_url"],["Spotify","spotify_url"],
 ["Instagram","instagram_url"],["Facebook","facebook_url"]
]);
const countLabel=(count,singular,plural)=>count+" "+(count===1?singular:plural);
function artistInitials(name){
 const words=String(name||"").trim().split(/\s+/u).filter(word=>/[\p{L}\p{N}]/u.test(word));
 return words.slice(0,2).map(word=>word.match(/[\p{L}\p{N}]/u)?.[0]).join("").toLocaleUpperCase("es");
}

function recentArtistSongs(songs){
 // Catalog edits change updated_at, not when the song was added.
 return songs.flatMap(song=>{
  const added=typeof song.created_at==="string"?Date.parse(song.created_at):NaN;
  return Number.isFinite(added)?[{song,added}]:[];
 }).sort((a,b)=>b.added-a.added||String(a.song.id).localeCompare(String(b.song.id)))
  .slice(0,3).map(({song})=>song);
}

function createArtistView(){return {x:0,y:0,moreLinks:false,bioExpanded:false};}
function rememberArtistOffset(view,axis,value){
 if(Number.isFinite(value))view[axis]=Math.max(0,value);
}

function ArtistLinks({artist,view,S,openLink}){
 const [expanded,setExpanded]=useState(view.moreLinks);
 const links=LINK_FIELDS.flatMap(([name,field])=>{
  const url=safeWebUrl(artist[field]);
  return url?[[name,url]]:[];
 });
 const primary=links.filter(([name])=>name==="YouTube"||name==="Spotify");
 const extra=links.filter(([name])=>!primary.some(([label])=>label===name));
 const link=([name,url])=>h(Pressable,{key:name,accessibilityRole:"link",accessibilityLabel:name,
  style:S.artistLink,onPress:()=>openLink(url)},h(Text,{style:S.artistLinkText},name+" ↗"));
 if(!links.length)return null;
 return h(View,null,
  h(View,{style:S.rowWrap},...primary.map(link),
   extra.length?h(Pressable,{style:S.artistLink,accessibilityRole:"button",accessibilityState:{expanded},
    onPress:()=>{view.moreLinks=!expanded;setExpanded(view.moreLinks);}},
   h(Text,{style:S.artistLinkText},expanded?"Menos enlaces":"Más enlaces")):null),
  expanded&&extra.length?h(View,{style:S.rowWrap},...extra.map(link)):null);
}

function ArtistBiography({bio,S,view,title}){
 const [long,setLong]=useState(false),[expanded,setExpanded]=useState(view.bioExpanded);
 return h(View,null,title("Acerca del artista"),
  h(View,null,
   h(Text,{style:S.description,numberOfLines:expanded?undefined:2},bio),
   h(Text,{style:[S.description,S.artistBioMeasure],accessible:false,importantForAccessibility:"no",
    onTextLayout:event=>setLong(event.nativeEvent.lines.length>2)},bio)),
  long?h(Pressable,{style:S.artistLink,accessibilityRole:"button",accessibilityState:{expanded},
   onPress:()=>{view.bioExpanded=!expanded;setExpanded(view.bioExpanded);}},
   h(Text,{style:S.artistLinkText},expanded?"Leer menos":"Leer más")):null);
}

function AlbumCover({item,S}){
 const [failed,setFailed]=useState(false);
 return !failed?h(Image,{source:{uri:item.cover},style:S.artistAlbumCover,resizeMode:"cover",
  accessible:false,onError:()=>setFailed(true)}):null;
}
function ArtistAlbums({albums,view,model,S,ui,openAlbum}){
 const {title,EntityRow}=ui;
 const offset=useMemo(()=>({x:view.x,y:0}),[view]);
 const rows=albums.map(album=>({album,cover:safeWebUrl(album.cover_url)}));
 const covered=rows.filter(row=>row.cover),plain=rows.filter(row=>!row.cover);
 return h(View,null,title("Álbumes"),
  covered.length?h(ScrollView,{horizontal:true,contentOffset:offset,
   scrollEventThrottle:16,onScroll:event=>rememberArtistOffset(view,"x",event.nativeEvent.contentOffset.x),
   contentContainerStyle:S.artistAlbumRail},
   ...covered.map(item=>h(Pressable,{key:item.album.id,accessibilityRole:"button",style:S.artistAlbumTile,
    onPress:()=>openAlbum(item.album.id)},
    h(AlbumCover,{item,S}),h(Text,{numberOfLines:2,style:S.listTitle},item.album.title||"Álbum")))):null,
  plain.length?h(View,{style:S.list},...plain.map(({album})=>h(EntityRow,{key:album.id,item:album,kind:"album",
   description:countLabel(model.songsForAlbum(album.id).length,"canto","cantos"),
   onPress:()=>openAlbum(album.id)}))):null);
}
function ArtistSongRow({song,artistId,liked,icon,S,onPress}){
 const album=song._albums?.find(a=>String(a.artist_id)===String(artistId)&&a.title)||
  song._albums?.find(a=>a.title);
 const songTitle=song.title||"Sin título";
 return h(Pressable,{style:S.artistSong,accessibilityRole:"button",onPress,
  accessibilityLabel:[songTitle,album?.title,liked?"Guardado":null].filter(Boolean).join(", ")},
  h(View,{style:S.artistSongTitle},h(Text,{style:S.listTitle},songTitle),
   album?h(Text,{style:S.rowMeta},album.title):null),
  liked?h(Image,{source:icon,style:S.artistSaved,resizeMode:"contain",accessible:false}):null,
  h(Text,{style:S.rowArrow,accessible:false},"›"));
}

function ArtistDetailScreen({artist,model,styles:S,ui,view,likedIds,savedIcon,openSong,openAlbum,openLink,showAll}){
 const {label,title,Btn}=ui;
 const songs=model.songsForArtist(artist.id);
 const albums=model.albums.filter(album=>String(album.artist_id??"")===String(artist.id));
 const recent=recentArtistSongs(songs);
 const count=countLabel(songs.length,"canto","cantos");
 const summary=[count,albums.length?countLabel(albums.length,"álbum","álbumes"):null].filter(Boolean).join(" · ");
 const bio=String(artist.bio||artist.description||"").trim();
 return h(View,{style:S.artistProfile},
  h(View,{style:S.artistHero},
   h(Text,{style:S.artistWatermark,accessible:false,importantForAccessibility:"no",allowFontScaling:false},artistInitials(artist.name)),
   h(Text,{style:S.artistName,accessibilityRole:"header"},artist.name),
   label(summary,S.info),
   h(ArtistLinks,{artist,view,S,openLink})),
  recent.length?h(View,null,title("Cantos recientes"),
   h(View,null,...recent.map(song=>h(ArtistSongRow,{key:song.id,song,artistId:artist.id,
    liked:hasFavorite(likedIds,song.id),icon:savedIcon,S,onPress:()=>openSong(song)})))):null,
  songs.length?h(Btn,{text:"Ver "+(songs.length===1?"el ":"los ")+count+" →",onPress:showAll}):
   label("Este artista todavía no tiene cantos.",S.empty),
  albums.length?h(ArtistAlbums,{albums,view,model,S,ui,openAlbum}):null,
  bio?h(ArtistBiography,{bio,S,view,title}):null
 );
}
module.exports={ArtistDetailScreen,recentArtistSongs,countLabel,artistInitials,createArtistView,rememberArtistOffset};

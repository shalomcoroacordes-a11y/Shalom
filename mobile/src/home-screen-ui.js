// Home presentation. Personal state, downloads and navigation stay with the root.
const h=require("react").createElement;
const {View,Text,TextInput,Image}=require("react-native");
const {MotionPressable}=require("./motion-ui");
const {normalize,names}=require("./catalog");
const {personalCounts,officialHighlights}=require("./home-spotlight");
const {CoverArt}=require("./personal-cover-ui");
const {repertoireType}=require("./repertoire-ui");
const {liturgicalDay}=require("./liturgical-calendar");
function HomeScreen({S,C,HOME_IMAGES,label,Btn,SongRow,homeSearch,setHomeSearch,homeMatches,lastRead,model,profile,personal,likedIds,goTab,selectSong,selectMedley,selectRepertoire,manualSync,busy,copy,setSettingsOpen,progress,error}){
  const term=normalize(homeSearch.trim());
  const found=homeMatches;
  const recent=lastRead?.type==="song"?model.songs.find(song=>song.id===lastRead.id):null;
  function goBanner(){
   switch(profile.bannerAction){
    case "repertorios":return goTab("Repertorios");
    case "favoritos":return goTab("Canciones",{liked:true});
    case "popurris":return goTab("Mis colecciones",{personalKind:"popurri"});
    case "recientes":return recent?selectSong(recent):goTab("Canciones");
    default:return goTab("Canciones");
   }
  }
  const counts=personalCounts(personal,likedIds);
  const liturgy=liturgicalDay();
  const official=officialHighlights(model,new Date());
  const isRehearsalEvent=kind=>kind==="misa"||kind==="ensayo";
  const featured=official.find(item=>item.type==="repertoire"&&item.date&&isRehearsalEvent(item.kind))||
   officialHighlights({repertoires:(model.repertoires||[]).filter(rep=>
    rep?.event_date&&isRehearsalEvent(repertoireType(rep)))},new Date())[0]||null;
  const secondary=official.filter(item=>item.type!==featured?.type||item.id!==featured?.id);
  const needsLibrary=!copy?.syncedAt&&!model.songs.length;
  const resume=()=>recent?selectSong(recent):needsLibrary?manualSync():goTab("Canciones");
  function openOfficial(item){
   if(item.type==="medley"){
    const medley=model.medleys.find(x=>String(x.id)===item.id);
    if(medley)selectMedley(medley);
   }else{
    const rep=model.repertoires.find(x=>String(x.id)===item.id);
    if(rep)selectRepertoire(rep);
   }
  }
  function itemSummary(item,showLabel=true){
   return [showLabel?item.label:null,item.count+" "+(item.count===1?"canto":"cantos"),item.subtitle]
    .filter(Boolean).join(" · ");
  }
  const shortcuts=[
   ["heart","Mis me gusta","Cantos favoritos",counts.likes,()=>goTab("Canciones",{liked:true})],
   ["medleys","Mis popurrís","Cantos enlazados",counts.medleys,()=>goTab("Mis colecciones",{personalKind:"popurri"})],
   ["mass","Mis misas","Celebraciones guardadas",counts.masses,()=>goTab("Mis colecciones",{personalKind:"misa"})],
   ["repertoires","Mis repertorios","Ensayos y selecciones",Math.max(0,counts.creations-counts.medleys-counts.masses),()=>goTab("Mis colecciones",{personalKind:"repertorio"})]
  ];
  return h(View,{style:S.homeContainer},
   h(View,{style:S.homeSearchWrap},
    h(Image,{source:HOME_IMAGES.search,style:{width:24,height:24,tintColor:C.muted,marginRight:10},resizeMode:"contain"}),
    h(TextInput,{style:S.homeSearch,value:homeSearch,onChangeText:setHomeSearch,
     placeholder:"Buscar canto, artista o tema…",placeholderTextColor:C.muted,
     accessibilityLabel:"Buscar canto, artista o tema",returnKeyType:"search",
     onSubmitEditing:()=>{if(homeSearch.trim())goTab("Canciones",{search:homeSearch})}})),
   term?h(View,{style:S.homeResults},
    ...found.map(song=>h(SongRow,{key:song.id,song,onPress:()=>selectSong(song)})),
    !found.length?label("No se encontraron cantos.",S.empty):null,
    h(Btn,{text:"Ver todos los resultados",secondary:true,onPress:()=>goTab("Canciones",{search:homeSearch})})):null,
   h(MotionPressable,{style:S.shalomTodayCard,onPress:()=>goTab("Liturgia"),accessibilityRole:"button",accessibilityLabel:"Calendario litúrgico y preparar misa"},
    h(View,{style:S.todayEntryBody},label("Calendario litúrgico",S.shalomTodayTitle),
     label(liturgy?[liturgy.label,liturgy.observance].filter(Boolean).join(" · "):"Tiempo litúrgico y preparar misa",S.shalomTodayMeta)),
    label("›",S.homeRecentArrow)),
   featured?h(View,{style:S.spotifyBlock},
    label("Hoy en SHALOM",S.spotifyHeading),
    h(MotionPressable,{style:S.homeRecentCard,onPress:()=>openOfficial(featured),
     accessibilityRole:"button",accessibilityLabel:"Abrir "+featured.label+": "+featured.title},
     h(View,{style:S.shalomTodayIconBox},
      h(Image,{source:HOME_IMAGES[featured.kind==="misa"?"mass":"calendar"],
       resizeMode:"contain",style:[S.shalomTodayImage,{tintColor:C.green}]})),
     h(View,{style:S.todayEntryBody},
      label(featured.label,S.shalomTodayLabel),
      h(Text,{style:S.homeRecentTitle,numberOfLines:2},featured.title),
      h(Text,{style:S.homeRecentSubtitle,numberOfLines:2},itemSummary(featured,false))),
     label("›",S.homeRecentArrow)))
   :h(View,{style:S.spotifyBlock},
    needsLibrary?label("Tu cancionero",S.spotifyHeading):label("Continuar donde te quedaste",S.spotifyHeading),
    h(MotionPressable,{style:S.homeRecentCard,onPress:resume,disabled:needsLibrary&&busy,
     accessibilityRole:"button",accessibilityLabel:recent?"Continuar con "+recent.title:needsLibrary?"Descargar cancionero":"Explorar cantos",
     accessibilityState:{disabled:needsLibrary&&busy}},
     h(View,{style:{flex:1,minWidth:0}},
      h(Text,{style:S.homeRecentTitle,numberOfLines:2},
       recent?recent.title:needsLibrary?(busy?"Descargando cancionero…":"Descargar cancionero"):"Abre un canto para comenzar"),
      recent?h(Text,{style:S.homeRecentSubtitle,numberOfLines:1},
       names(recent._artists)||"Último canto consultado"):
       needsLibrary?h(Text,{style:S.homeRecentSubtitle},"Guarda los cantos para usarlos sin señal."):null),
     label("›",S.homeRecentArrow))),
   featured&&recent?h(MotionPressable,{style:S.shalomTodayCard,onPress:()=>selectSong(recent),
    accessibilityRole:"button",accessibilityLabel:"Continuar con "+recent.title},
    h(View,{style:S.todayEntryBody},
     label("Continuar leyendo",S.shalomTodayMeta),
     h(Text,{style:S.shalomTodayTitle,numberOfLines:1},recent.title)),
    label("›",S.homeRecentArrow)):null,
   h(View,{style:S.spotifyBlock},label("Tus accesos",S.spotifyHeading)),
   h(View,{style:S.spotifyShortcuts},...shortcuts.map(([icon,name,subtitle,count,onPress])=>
    h(MotionPressable,{key:name,onPress,accessibilityRole:"button",
     accessibilityLabel:name+": "+count,style:S.spotifyShortcut},
     h(View,{style:S.spotifyShortcutTop},
      h(View,{style:S.spotifyShortcutSymbolBox},
       h(Image,{source:HOME_IMAGES[icon],resizeMode:"contain",style:[S.spotifyShortcutImage,{width:24,height:24,tintColor:C.green}]})),
      h(View,{style:S.spotifyShortcutCount},label(count,S.spotifyShortcutCountText))),
     h(View,{style:S.spotifyShortcutText},
      label(name,S.spotifyShortcutName),
      label(subtitle,S.spotifyShortcutSubtitle))))),
   h(View,{style:[S.spotifyBlock,{gap:4}]},
    h(View,{style:S.shalomTodayHeader},
     h(View,{style:S.todayTitleWrap},
      h(Image,{source:HOME_IMAGES.calendar,style:{width:20,height:20,tintColor:C.muted},resizeMode:"contain"}),
      label("Publicaciones del coro",S.spotifyHeading)),
     h(MotionPressable,{onPress:manualSync,disabled:busy,style:S.shalomTodayRefresh,
      accessibilityRole:"button",accessibilityLabel:"Actualizar publicaciones del coro",
      accessibilityState:{disabled:busy}},
      h(Image,{source:HOME_IMAGES.refresh,style:{width:22,height:22,tintColor:C.muted,opacity:busy?.5:1},resizeMode:"contain"}))),
    ...secondary.map((item,index)=>h(MotionPressable,{key:item.type+"-"+item.id,
     style:[S.shalomTodayCard,index>0&&S.todayEntryDivider],onPress:()=>openOfficial(item),
     accessibilityRole:"button",accessibilityLabel:"Abrir "+item.label+": "+item.title},
     h(View,{style:S.todayEntryBody},
      h(Text,{style:S.shalomTodayTitle,numberOfLines:2},item.title),
      h(Text,{style:S.shalomTodayMeta,numberOfLines:2},itemSummary(item))),
     label("›",S.homeRecentArrow))),
    !official.length?h(View,{style:S.shalomTodayEmpty},
     label(copy?.syncedAt?
      "Aquí aparecerán las misas, repertorios y popurrís que publique el coro.":
      "Descarga el cancionero para ver las publicaciones oficiales de SHALOM.",S.shalomTodayEmptyText),
     !copy?.syncedAt&&!needsLibrary?h(Btn,{text:"Descargar biblioteca",onPress:manualSync,
      disabled:busy,small:true}):null):null,
    copy?.syncedAt?h(MotionPressable,{style:S.shalomTodayCard,onPress:()=>goTab("Repertorios"),
     accessibilityRole:"button",accessibilityLabel:"Ver repertorios oficiales"},
     h(View,{style:S.todayEntryBody},label("Ver repertorios oficiales",S.shalomTodayMeta)),
     label("›",S.homeRecentArrow)):null),
   h(MotionPressable,{style:S.spotifyBannerMini,onPress:goBanner,accessibilityRole:"button",
    accessibilityLabel:"Destacado: "+(profile.bannerTitle||"Explorar cantos")},
    h(View,{style:S.spotifyBannerMiniCover},
     h(CoverArt,{preset:profile.bannerPreset,photo:profile.banner||profile.cover,
      color:C.green,height:53})),
    h(View,{style:{flex:1,minWidth:0}},
     label("DESTACADO DE TU PERFIL",S.spotifyBannerEyebrow),
     h(Text,{style:S.spotifyBannerMiniTitle,numberOfLines:1},profile.bannerTitle||"Cantos de SHALOM")),
    label("›",S.homeRecentArrow)),
   h(View,{style:S.spotifyBlock},
    label("Descubre más en SHALOM",S.spotifyHeading),
    h(View,{style:S.homeGrid},...[
     ["Explorar","Artistas, álbumes y categorías","categories","Explorar"],
     ["Popurrís oficiales","Cantos unidos por SHALOM","medleys","Popurrís"],
     ["Álbumes","Colecciones oficiales","albums","Álbumes"],
     ["Más opciones","Solicitudes y ajustes","more","Más"]
    ].map(([name,subtitle,icon,destination])=>h(MotionPressable,{
     key:name,onPress:()=>goTab(destination),style:S.homeTile,accessibilityRole:"button"},
     h(View,{style:S.homeTileIcon},
      h(Image,{source:HOME_IMAGES[icon],style:S.homeTileImage,resizeMode:"contain"})),
     h(View,{style:{flex:1,minWidth:0}},label(name,S.homeTileName),label(subtitle,S.homeTileSubtitle)))))),

   !copy?.syncedAt&&!needsLibrary?h(MotionPressable,{style:S.homeNeedsSync,onPress:()=>setSettingsOpen(true),accessibilityRole:"button"},
    label("↓ Descargar cancionero sin conexión  ›",S.homeSyncText)):null,
   busy?label("Sincronizando… "+progress,S.info):null,error?label(error,S.error):null);
 }

module.exports=HomeScreen;

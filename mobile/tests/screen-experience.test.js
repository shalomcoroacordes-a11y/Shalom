// Regresión de experiencia de uso: jerarquía, rutas y ausencia de controles duplicados.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {tabs,routeForTab,isSelectedTab}=require("../src/navigation-core");
const app=fs.readFileSync("App.js","utf8");
const readers=fs.readFileSync("src/music-readers-ui.js","utf8");
const catalog=fs.readFileSync("src/catalog-screens-ui.js","utf8");
const home=fs.readFileSync("src/home-screen-ui.js","utf8");
const profile=fs.readFileSync("src/profile-ui.js","utf8");
assert.deepEqual(tabs.map(t=>t[0]),["Inicio","Cantos","Repertorios","Mis creaciones","Perfil"]);
assert.equal(routeForTab("Mis creaciones"),"Mis colecciones");
assert.equal(routeForTab("Cantos"),"Canciones");
assert.equal(isSelectedTab("Mis colecciones","Mis creaciones"),true);
assert.match(app,/onPress:\(\)=>goTab\(routeForTab\(name\)\)/,"La barra abre creaciones locales");
assert.match(app,/function renderExplore\(\)/,"Existe exploración musical secundaria");
assert.match(app,/h\(ExploreScreen,\{/,"La ruta usa la pantalla independiente");
assert.match(app,/tab==="Explorar"\?renderExplore\(\)/);
const today=home.indexOf('label("Hoy en SHALOM",S.spotifyHeading)');
const search=home.indexOf("h(View,{style:S.homeSearchWrap},");
const banner=home.indexOf("h(MotionPressable,{style:S.spotifyBannerMini,");
assert.ok(search>=0&&today>search&&banner>today,"La búsqueda abre Inicio antes del único destacado");
assert.match(catalog,/Publicados por SHALOM/,"Distinguir repertorios oficiales");
assert.match(app,/tab!=="Artistas"&&tab!=="Explorar"/,"Explorar no muestra un botón de búsqueda que no funciona");
const settings=fs.readFileSync("src/settings-screen-ui.js","utf8");
assert.match(settings,/text:"Respaldo y restauración"/,"Respaldos accesibles en Configuración");
assert.match(app,/h\(SettingsScreen,\{/);
assert.doesNotMatch(app,/style:S.songActionBar/,"No duplicar la barra de controles de lectura");
assert.doesNotMatch(app,/!immersiveActive\?h\(AppSectionHeader/,"No dibujar doble cabecera");
assert.match(profile,/style:S.simpleIdentity/,"Profile matches the compact proposal");
assert.match(profile,/avatar\(profile,64\)/,"The normal profile shows an editable avatar");
assert.match(profile,/profileHeader\(draft,true\)/,"The editable cover remains accessible");
assert.doesNotMatch(profile,/profileHeader\(profile\)/,"Normal profile is not the oversized cover");
assert.match(profile,/Tus canciones favoritas/,"Favorites stay visible");
assert.match(profile,/Acerca de y donaciones/,"Existing information links are easy to find");
assert.match(profile,/Editar perfil/);
assert.match(profile,/Mis me gusta/);
assert.match(home,/label\("Hoy en SHALOM",S.spotifyHeading\)/);
assert.match(home,/label\("Continuar donde te quedaste",S.spotifyHeading\)/);
assert.match(profile,/Configuración/);
assert.match(profile,/Respaldo y restauración/);
assert.match(profile,/Solicitar canto/);
assert.match(app,/onSettings:\(\)=>setSettingsOpen\(true\)/);
assert.match(app,/onBackup:\(\)=>goTab\("Respaldo"\)/);
assert.match(app,/onRequest:\(\)=>requestForm\("song"\)/);
assert.match(readers,/renderToneStepper\(toned,true\)/);
assert.match(readers,/label\("CAPO",S.songControlCaption\)/);
assert.match(readers,/label\("LETRA",S.songControlCaption\)/);
assert.match(app,/onOpenLink:url=>openWeb\(url\)/);
assert.match(catalog,/h\(View,\{style:S.cantosFilterRow\}/,"Cantos uses screenshot-style filter chips");
assert.match(catalog,/label\("Cantos",S.cantosPageTitle\)/);
assert.match(catalog,/onPress:\(\)=>goTab\("Explorar"\)/);
assert.match(app,/style:S.nav,onLayout:/,"One bottom navigation surface on all main tabs");
assert.match(app,/numberOfLines:2,[\s\S]*?minimumFontScale:\.78/,"Navigation labels wrap when necessary");
assert.match(app,/onOpenSongPage:\(\)=>openWeb\(songPermalink\(actionSong\)\)/);
assert.match(app,/onVideo:\(\)=>openSongVideo\(actionSong\)/);
console.log("SHALOM: jerarquía de pantallas y lectura simplificada verificadas.");


// Render the actual shared header and keep exactly one action on the five main tabs.
const headerStart=app.indexOf('h(View,{style:S.homeTopBar}');
const headerEnd=app.indexOf('!immersiveActive&&settingsOpen?h(AppSectionHeader',headerStart);
assert.ok(headerStart>=0&&headerEnd>headerStart);
const header=app.slice(headerStart,headerEnd).trim().replace(/:$/,"");
const vm=require("node:vm");
for(const tab of ["Inicio","Canciones","Repertorios","Mis colecciones","Perfil"]){
 const actions=[];
 const root=vm.runInNewContext(header,{
  tab,h:(type,props,...children)=>({type,props,children}),View:"View",Pressable:"Pressable",Image:"Image",
  S:{},HOME_IMAGES:{},label:label=>label,openProfileMenu:()=>actions.push("profile"),
  setSettingsOpen:open=>actions.push(open)
 });
 const buttons=root.children.filter(child=>child?.type==="Pressable");
 assert.equal(buttons.length,1,tab+" no tiene una lupa en el encabezado");
 buttons[0].props.onPress();
 assert.deepEqual(actions,tab==="Perfil"?["profile"]:[true]);
}

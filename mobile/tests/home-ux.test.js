"use strict";

const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const {createRequire}=require("node:module");
const source=path.resolve(__dirname,"../src/home-screen-ui.js");
const realRequire=createRequire(source);
const {localDay}=realRequire("./home-spotlight");
const node=(type,props,...children)=>({type,props:props||{},children:children.flat()});
const ui={
 react:{createElement:node},
 "react-native":{View:"View",Text:"Text",TextInput:"TextInput",Image:"Image"},
 "./motion-ui":{MotionPressable:"MotionPressable"},
 "./personal-cover-ui":{CoverArt:"CoverArt"},
};
const moduleStub={exports:{}};
vm.runInNewContext(fs.readFileSync(source,"utf8"),{
 module:moduleStub,require:key=>ui[key]||realRequire(key),
},{filename:source});
const Home=moduleStub.exports;
const styles=new Proxy({}, {get:(_,key)=>key});
const recent={id:"s1",title:"Canto de prueba"};
const medley={id:"m1",title:"Popurrí del coro",parts:[{song_id:"s1"}],is_published:true};
const day=offset=>{
 const date=new Date();
 date.setDate(date.getDate()+offset);
 return localDay(date);
};
const rep=(id,title,kind,date,published=true)=>({id,title,kind,event_date:date,
 is_published:published,items:[{song_id:"s1"}]});
const rehearsal=rep("r1","Ensayo del viernes","ensayo",day(2));
const mass=rep("r2","Misa de hoy","misa",day(0));
const generic=rep("r3","Lista general","otro",day(0));
const withoutDate=rep("r4","Ensayo sin fecha","ensayo",null);
const past=rep("r5","Misa pasada","misa",day(-1));
const draft=rep("r6","Borrador privado","misa",day(0),false);
const baseModel={repertoires:[],medleys:[],songs:[recent]};
function render(opts={}){
 const actions=[];
 const handlers=Object.fromEntries(["goTab","selectSong","selectRepertoire","selectMedley",
  "manualSync","setHomeSearch","setSettingsOpen"].map(key=>[key,(...args)=>actions.push([key,...args])]));
 const tree=Home({S:styles,C:{},HOME_IMAGES:{},label:(text,style)=>node("Text",{style},text),
  Btn:"Btn",SongRow:"SongRow",homeSearch:"",homeMatches:[],lastRead:{type:"song",id:"s1"},
  model:baseModel,profile:{},personal:{collections:[{entries:[{kind:"misa"}]}]},likedIds:["s1"],
  copy:{syncedAt:"saved"},busy:false,...handlers,...opts});
 return {tree,actions};
}
const walk=x=>x&&typeof x==="object"?[x,...x.children.flatMap(walk)]:[];
const accessibility=(x,label)=>walk(x).find(n=>n.props.accessibilityLabel===label);
const hasText=(x,text)=>walk(x).some(n=>n.children.includes(text));
const hero=tree=>walk(tree).filter(n=>n.props.style==="homeRecentCard");

{
 const {tree,actions}=render({model:{...baseModel,repertoires:[rehearsal,mass,past,draft],medleys:[medley]}});
 assert.equal(tree.children[0].props.style,"homeSearchWrap");
 assert.equal(hero(tree).length,1);
 const feature=hero(tree)[0];
 assert.ok(hasText(feature,mass.title));
 assert.ok(!hasText(feature,medley.title));
 assert.equal(walk(tree).filter(n=>n.props.accessibilityLabel==="Abrir Misa de hoy: "+mass.title).length,1);
 feature.props.onPress();
 accessibility(tree,"Continuar con "+recent.title).props.onPress();
 accessibility(tree,"Abrir Popurrí de SHALOM: "+medley.title).props.onPress();
 accessibility(tree,"Actualizar publicaciones del coro").props.onPress();
 assert.deepEqual(actions,[["selectRepertoire",mass],["selectSong",recent],["selectMedley",medley],["manualSync"]]);
 assert.ok(accessibility(tree,"Mis me gusta: 1"));
}
{
 const {tree}=render({model:{...baseModel,repertoires:[generic,rehearsal],medleys:[medley]}});
 assert.ok(hasText(hero(tree)[0],rehearsal.title),"choose next scheduled mass/rehearsal rather than a generic collection");
 assert.ok(hasText(tree,generic.title),"other publications remain accessible outside the feature");
}
{
 const {tree,actions}=render({model:{...baseModel,repertoires:[withoutDate,past,draft],medleys:[medley]}});
 assert.equal(hero(tree).length,1);
 assert.ok(hasText(hero(tree)[0],recent.title),"an undated or past event or published medley is not the feature");
 assert.ok(hasText(tree,withoutDate.title));
 assert.ok(!hasText(tree,draft.title));
 hero(tree)[0].props.onPress();
 assert.deepEqual(actions,[["selectSong",recent]]);
}
{
 const opts={copy:null,lastRead:null,model:{...baseModel,songs:[]}};
 const {tree,actions}=render(opts);
 assert.equal(hero(tree).length,1);
 accessibility(tree,"Descargar cancionero").props.onPress();
 assert.deepEqual(actions,[["manualSync"]]);
 assert.equal(walk(tree).filter(n=>n.props.accessibilityLabel==="Descargar cancionero").length,1);
 assert.ok(!walk(tree).some(n=>n.type==="Btn"&&n.props.text==="Descargar biblioteca"));
 const busy=render({...opts,busy:true}).tree;
 assert.equal(accessibility(busy,"Descargar cancionero").props.disabled,true);
 assert.equal(accessibility(busy,"Actualizar publicaciones del coro").props.disabled,true);
}
{
 const {tree,actions}=render({homeSearch:"Prueba",homeMatches:[recent]});
 assert.equal(tree.children[0].props.style,"homeSearchWrap");
 assert.equal(tree.children[1].props.style,"homeResults");
 accessibility(tree,"Buscar canto, artista o tema").props.onSubmitEditing();
 assert.equal(JSON.stringify(actions),JSON.stringify([["goTab","Canciones",{search:"Prueba"}]]));
}
console.log("SHALOM Inicio: búsqueda primero, una sola acción destacada y publicaciones secundarias.");

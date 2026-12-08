"use strict";
// Roman rite, Mexico, liturgical year 2027. Civil days, not vigil hours.
// https://arquileon.org.mx/fe-y-liturgia/calendario-liturgico-2027/
// https://www.vatican.va/roman_curia/congregations/ccdds/documents/rc_con_ccdds_doc_20030317_ordinamento-messale_sp.html
const {localDay}=require("./home-spotlight");
const {normalize}=require("./catalog");
const {repertoireType}=require("./repertoire-ui");
const {createPersonal}=require("./personal-workflows");
const {newPart}=require("./personal-collections");
const SOURCE="https://arquileon.org.mx/fe-y-liturgia/calendario-liturgico-2027/";
const FIRST="2026-11-29",LAST="2027-11-27";
const ranges=[
 ["2026-11-29","2026-12-24","adviento","Adviento"],
 ["2026-12-25","2027-01-10","navidad","Navidad"],
 ["2027-01-11","2027-02-09","ordinario","Tiempo Ordinario"],
 ["2027-02-10","2027-03-24","cuaresma","Cuaresma"],
 ["2027-03-25","2027-03-27","triduo","Triduo Pascual"],
 ["2027-03-28","2027-05-16","pascua","Tiempo Pascual"],
 ["2027-05-17",LAST,"ordinario","Tiempo Ordinario"]
];
// Only explicitly verified observances and transition dates. This is not a sanctoral.
const special=Object.freeze({
 "2026-12-08":"Inmaculada Concepción",
 "2026-12-12":"Nuestra Señora de Guadalupe",
 "2026-12-24":"Nochebuena · confirma si es la Misa de la vigilia",
 "2026-12-25":"Natividad del Señor",
 "2027-01-01":"Santa María, Madre de Dios",
 "2027-01-03":"Epifanía del Señor",
 "2027-01-10":"Bautismo del Señor",
 "2027-02-10":"Miércoles de Ceniza",
 "2027-03-21":"Domingo de Ramos",
 "2027-03-25":"Jueves Santo · el Triduo comienza por la tarde",
 "2027-03-26":"Viernes Santo · no se celebra Misa",
 "2027-03-27":"Sábado Santo · Vigilia Pascual después del anochecer",
 "2027-03-28":"Domingo de Pascua",
 "2027-05-09":"Ascensión del Señor",
 "2027-05-16":"Pentecostés",
 "2027-05-23":"Santísima Trinidad",
 "2027-06-04":"Sagrado Corazón de Jesús",
 "2027-11-02":"Conmemoración de los Fieles Difuntos",
 "2027-11-21":"Cristo Rey"
});
function civilDate(day){
 if(typeof day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(day))return null;
 const date=new Date(day+"T12:00:00Z");
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===day?date:null;
}
function moveDay(day,delta){
 const d=civilDate(day);
 if(!d)return day;
 d.setUTCDate(d.getUTCDate()+delta);
 return d.toISOString().slice(0,10);
}
function nextSunday(day){
 const d=civilDate(day);
 return d?moveDay(day,(7-d.getUTCDay())%7||7):day;
}
function liturgicalDay(day=localDay()){
 const civil=civilDate(day),r=civil&&ranges.find(([from,to])=>day>=from&&day<=to);
 if(!r)return null;
 const [, ,season,label]=r;
 const sunday=civil.getUTCDay()===0;
 const observance=special[day]||null;
 const week=season==="adviento"?1+Math.floor((civil-civilDate(FIRST))/604800000):null;
 return {day,season,label,sunday,observance,week,cycle:"B",canDraft:sunday&&!observance};
}
const moments=["Entrada","Señor ten piedad","Gloria","Aleluya","Ofertorio","Santo","Cordero","Comunión","Salida"];
const key=value=>normalize(value).trim();
const aliases=Object.freeze({"presentacion de dones":"ofertorio","preparacion de los dones":"ofertorio","senor, ten piedad":"senor ten piedad","cordero de dios":"cordero"});
const momentKey=value=>aliases[key(value)]||key(value);
const seasonWords=Object.freeze({adviento:/\badviento\b/,navidad:/\b(navidad|natividad)\b/,cuaresma:/\b(cuaresma|cuaresmal)\b/,pascua:/\b(pascua|pascual)\b/,ordinario:/\btiempo ordinario\b/,triduo:/\b(triduo|viernes santo|jueves santo|vigilia pascual)\b/});
const supportedMoments=new Set(moments.map(momentKey));
const seasonalMoments=new Set(["entrada","ofertorio","comunion","salida"]);
function massChoices(lit,model={},likedIds=[]){
 if(!lit?.canDraft)return [];
 const used=new Map(),liked=new Set(likedIds.map(String));
 for(const rep of model.repertoires||[]){
  if(rep.is_published!==true||repertoireType(rep)!=="misa")continue;
  const dated=liturgicalDay(rep.event_date||"");
  if(dated?.season!==lit.season||dated.observance||rep.event_date>lit.day)continue;
  for(const item of rep.items||[]){
   const id=String(item.song_id||"");
   const set=used.get(id)||new Set();
   set.add(momentKey(item.moment));used.set(id,set);
  }
 }
 const slots=moments.filter(m=>!(m==="Gloria"&&["adviento","cuaresma"].includes(lit.season))&&!(m==="Aleluya"&&lit.season==="cuaresma"));
 const songs=(model.songs||[]).filter(song=>song.id!=null&&song.is_published!==false&&key(song.song_type)==="catolico"&&String(song.lyrics||"").trim());
 return slots.map(moment=>{
  const m=momentKey(moment);
  const candidates=[];
  for(const song of songs){
   const id=String(song.id),categories=(song._categories||[]).map(c=>key(c.name)),metadata=[key(song.title),...categories].join(" ");
   const seasonHits=Object.entries(seasonWords).filter(([,pattern])=>pattern.test(metadata)).map(([id])=>id);
   if(seasonHits.some(season=>season!==lit.season))continue;
   const classified=categories.map(momentKey).filter(c=>supportedMoments.has(c));
   if(classified.length&&!classified.includes(m))continue;
   const prior=used.get(id)?.has(m),explicit=seasonHits.includes(lit.season);
   if(!categories.some(c=>momentKey(c)===m)&&!prior)continue;
   if(seasonalMoments.has(m)&&!explicit&&!prior)continue;
   const rank=(explicit?8:0)+(prior?4:0)+(liked.has(id)?1:0);
   candidates.push({id,title:song.title||"Canto",rank,reason:explicit?"Marcado para "+lit.label:prior?"Usado en una misa de "+lit.label:"Categoría: "+moment});
  }
  candidates.sort((a,b)=>b.rank-a.rank||a.title.localeCompare(b.title,"es")||a.id.localeCompare(b.id));
  return {moment,candidates:candidates.slice(0,4)};
 });
}
function initialChoices(slots){
 const selected={},used=new Set();
 for(const {moment,candidates} of slots){
  const next=candidates.find(c=>!used.has(c.id));if(next){selected[moment]=next.id;used.add(next.id);}
 }
 return selected;
}
function makeMassDraft(store,lit,slots,choices){
 if(!lit?.canDraft)throw Error("Esta celebración requiere revisión manual.");
 const filled=slots.filter(s=>s.candidates.some(c=>c.id===choices[s.moment]));
 if(!filled.length)throw Error("Selecciona al menos un canto.");
 const {store:next,folder,entry}=createPersonal(store,"misa","Borrador de misa · "+lit.day);
 entry.parts=filled.map(s=>newPart(choices[s.moment],s.moment));
 return {store:next,folder,entry};
}
module.exports={SOURCE,FIRST,LAST,liturgicalDay,moveDay,nextSunday,massChoices,initialChoices,makeMassDraft};

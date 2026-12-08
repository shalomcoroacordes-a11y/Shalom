"use strict";
const assert=require("node:assert/strict");
const {liturgicalDay,moveDay,nextSunday,massChoices,initialChoices,makeMassDraft}=require("../src/liturgical-calendar");
const {emptyStore,parseStore}=require("../src/personal-collections");
for(const [day,season] of [["2026-11-29","adviento"],["2026-12-24","adviento"],["2026-12-25","navidad"],["2027-01-10","navidad"],["2027-01-11","ordinario"],["2027-02-09","ordinario"],["2027-02-10","cuaresma"],["2027-03-24","cuaresma"],["2027-03-25","triduo"],["2027-03-28","pascua"],["2027-05-16","pascua"],["2027-05-17","ordinario"],["2027-11-27","ordinario"]])assert.equal(liturgicalDay(day).season,season);
for(const day of ["2026-11-28","2027-11-28","2027-02-29","2027-02-10T00:00:00Z"])assert.equal(liturgicalDay(day),null);
assert.equal(liturgicalDay("2026-12-08").observance,"Inmaculada Concepción");
assert.equal(liturgicalDay("2026-12-13").week,3);
assert.equal(liturgicalDay("2027-05-16").canDraft,false);
assert.equal(liturgicalDay("2027-03-26").canDraft,false);
assert.equal(moveDay("2026-12-31",1),"2027-01-01");
assert.equal(nextSunday("2026-12-08"),"2026-12-13");
assert.equal(nextSunday("2026-12-13"),"2026-12-20");
function song(id,title,category,props={}){return {id,title,lyrics:"Letra",song_type:"catolico",_categories:[{name:category}],...props};}
const model={songs:[
 song("e","Canto de Adviento","Entrada"),song("e2","Canto general","Entrada"),song("p","Canto de Pascua","Entrada"),
 song("x","Otro de Adviento","Entrada",{song_type:"cristiano"}),song("no","Sin texto de Adviento","Entrada",{lyrics:""}),
 song("o","Presentamos","Ofertorio"),song("c","Unión de Adviento","Comunion"),
 song("k","Piedad","Señor ten piedad"),song("g","Gloria","Gloria"),song("a","Aleluya","Aleluya"),
 song("future","Ofertorio futuro","Ofertorio")
],repertoires:[
 {is_published:true,kind:"misa",event_date:"2026-11-29",items:[{song_id:"o",moment:"Presentación de dones"},{song_id:"k",moment:"Entrada"}]},
 {is_published:true,kind:"misa",event_date:"2026-12-20",items:[{song_id:"future",moment:"Ofertorio"}]}
]};
const advent=liturgicalDay("2026-12-13"),slots=massChoices(advent,model,["e2"]);
const ids=(list,moment)=>list.find(s=>s.moment===moment)?.candidates.map(c=>c.id);
assert.deepEqual(ids(slots,"Entrada"),["e"]);
assert.deepEqual(ids(slots,"Ofertorio"),["o"]);
assert.deepEqual(ids(slots,"Comunión"),["c"]);
assert.deepEqual(ids(slots,"Salida"),[]);
assert.equal(ids(slots,"Gloria"),undefined);
assert.equal(ids(massChoices(liturgicalDay("2027-02-14"),model),"Aleluya"),undefined);
assert.deepEqual(massChoices(liturgicalDay("2027-03-21"),model),[]);
const original=emptyStore(),picked=initialChoices(slots);
const draft=makeMassDraft(original,advent,slots,{...picked,Comunión:"unknown"});
assert.deepEqual(original,emptyStore());
assert.equal(draft.entry.kind,"misa");
assert.deepEqual(draft.entry.parts.map(x=>x.moment),["Entrada","Señor ten piedad","Aleluya","Ofertorio"]);
assert.deepEqual(parseStore(JSON.stringify(draft.store)),draft.store);
assert.deepEqual(initialChoices([{moment:"Entrada",candidates:[{id:"e"}]},{moment:"Salida",candidates:[{id:"e"},{id:"f"}]}]),{Entrada:"e",Salida:"f"});
assert.throws(()=>makeMassDraft(original,liturgicalDay("2027-03-26"),slots,picked),/revisión manual/);
console.log("Liturgia: cobertura revisada, fechas especiales, evidencias por momento y borrador privado.");

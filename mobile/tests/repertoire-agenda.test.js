"use strict";
const assert=require("node:assert/strict");
const Module=require("node:module");
const {localDay,validDay,monthWeeks,moveMonth,buildAgenda}=require("../src/repertoire-agenda");
assert.equal(localDay(new Date(2026,11,8,0,15)),"2026-12-08");
assert.equal(validDay("2024-02-29"),true);
assert.equal(validDay("2026-02-29"),false);
assert.equal(validDay("2026-12-08T00:00:00Z"),false);
assert.equal(moveMonth("2026-12",1),"2027-01");
assert.equal(moveMonth("2026-01",-1),"2025-12");
assert.deepEqual(monthWeeks("2026-12")[0],[null,"2026-12-01","2026-12-02","2026-12-03","2026-12-04","2026-12-05","2026-12-06"]);
assert.equal(monthWeeks("2026-02").flat().filter(Boolean).length,28);
const mass={id:"a",event_date:"2026-12-09",kind:"misa",title:"Misa",items:[{}]};
const rehearsal={id:"b",event_date:"2026-12-09",kind:"ensayo",title:"Ensayo"};
const past={id:"p",event_date:"2026-12-01",title:"Pasado"};
const next={id:"n",event_date:"2027-01-03",title:"Otra fecha"};
const all=[null,mass,rehearsal,past,next,{id:"invalid",event_date:"2026-12-99"},{id:"unpublished",event_date:"2026-12-08",is_published:false},{id:"undated"}];
const ag=buildAgenda(all,"2026-12","2026-12-08");
assert.equal(ag.nextDay,"2026-12-09");
assert.equal(ag.lastDay,"2026-12-01");
assert.deepEqual(ag.groups.map(x=>x.date),["2026-12-01","2026-12-09"]);
assert.deepEqual(ag.byDay.get(mass.event_date),[{rep:mass,kind:"misa"},{rep:rehearsal,kind:"ensayo"}]);
assert.equal(buildAgenda(all,"2026-12","2026-12-10").nextDay,next.event_date);
assert.equal(buildAgenda(all,"2028-01","2028-01-01").nextDay,null);

const old=Module._load;
const createElement=(type,props,...children)=>({type,props:props||{},children:children.filter(v=>v!=null)});
Module._load=function(name,...args){
 if(name==="react")return {createElement};
 if(name==="react-native")return {Pressable:"Pressable",Text:"Text",View:"View",StyleSheet:{create:v=>v}};
 return old.call(this,name,...args);
};
let Agenda;
try{Agenda=require("../src/repertoire-agenda-ui");}finally{Module._load=old;}
let state={month:"2026-12",day:null},opened=null;
const mount=(downloaded=true)=>Agenda({repertoires:downloaded?all:[],downloaded,dateState:state,setDateState:x=>state=x,onOpen:x=>opened=x});
function find(node,predicate){
 if(!node||typeof node!=="object")return undefined;
 if(predicate(node))return node;
 for(const child of node.children){const match=find(child,predicate);if(match)return match;}
}
function button(node,label){return find(node,x=>x.type==="Pressable"&&x.props.accessibilityLabel?.startsWith(label));}
button(mount(),"9 de diciembre de 2026").props.onPress();
assert.equal(state.day,mass.event_date);
assert.equal(button(mount(),"Pasado"),undefined);
button(mount(),"Ensayo, Ensayo").props.onPress();
assert.equal(opened,rehearsal);
button(mount(),"Ver todo el mes").props.onPress();
assert.equal(state.day,null);
button(mount(),"Mes siguiente").props.onPress();
assert.equal(state.month,"2027-01");
button(mount(),"Otra fecha").props.onPress();
assert.equal(opened,next);
assert.ok(find(mount(false),x=>x.children.includes("Descarga el cancionero para ver las fechas publicadas.")));
console.log("Agenda: fechas civiles, domingo, cambio de año, varias citas, filtros y apertura exacta.");

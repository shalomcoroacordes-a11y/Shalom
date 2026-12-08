// Published event dates are civil days, not UTC timestamps.
const {repertoireType}=require("./repertoire-ui");
const MONTHS=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
const pad=value=>String(value).padStart(2,"0");
function localDay(now=new Date()){
 return now.getFullYear()+"-"+pad(now.getMonth()+1)+"-"+pad(now.getDate());
}
function validDay(value){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const date=new Date(value+"T12:00:00Z");
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
}
function monthTitle(month){
 return MONTHS[Number(month.slice(5,7))-1]+" de "+month.slice(0,4);
}
function dayTitle(day){return Number(day.slice(-2))+" de "+monthTitle(day.slice(0,7));}
function moveMonth(month,delta){
 const date=new Date(month+"-01T12:00:00Z");
 date.setUTCMonth(date.getUTCMonth()+delta);
 return date.toISOString().slice(0,7);
}
function monthWeeks(month){
 const first=new Date(month+"-01T12:00:00Z");
 const offset=(first.getUTCDay()+6)%7;
 const slots=Array(offset).fill(null);
 for(let n=1;validDay(month+"-"+pad(n));n++)slots.push(month+"-"+pad(n));
 while(slots.length%7)slots.push(null);
 return Array.from({length:slots.length/7},(_,i)=>slots.slice(i*7,(i+1)*7));
}
function buildAgenda(repertoires,month,today){
 const byDay=new Map();
 let nextDay=null,lastDay=null;
 for(const rep of repertoires){
  const date=rep?.event_date;
  if(rep?.id==null||rep.is_published===false||!validDay(date))continue;
  if(date>=today&&(!nextDay||date<nextDay))nextDay=date;
  if(date<today&&(!lastDay||date>lastDay))lastDay=date;
  if(!date.startsWith(month+"-"))continue;
  if(!byDay.has(date))byDay.set(date,[]);
  byDay.get(date).push({rep,kind:repertoireType(rep)});
 }
 const groups=[...byDay].sort(([a],[b])=>a.localeCompare(b)).map(([date,entries])=>({date,entries}));
 return {groups,byDay,nextDay,lastDay};
}
module.exports={localDay,validDay,monthTitle,dayTitle,moveMonth,monthWeeks,buildAgenda};

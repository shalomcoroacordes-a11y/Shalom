"use strict";
// Keep the original SHALOM1/2 payload intact for earlier readers. The companion
// revision is a local comparison hint, never an authorization to replace data.
const {exportCode,importCode,resolvePart}=require("./personal-collections");
const {capoChoices}=require("./song-capo-core");
const {transposeOne}=require("./chords");
function shareCode(entry){
 const code=exportCode(entry);
 if(!/^[a-zA-Z0-9_-]{1,80}$/.test(entry.id))return code;
 return code+"\nSHALOM-R1."+entry.id+"."+(entry.revision||1)+"."+code.slice(-8);
}
function incoming(message){
 const entry=importCode(message),code=exportCode(entry);
 const mark=String(message).match(/SHALOM-R1\.([a-zA-Z0-9_-]{1,80})\.([1-9][0-9]{0,9})\.([0-9a-f]{8})\b/);
 if(mark&&code.endsWith("-"+mark[3]))entry.received={id:mark[1],revision:Number(mark[2]),digest:mark[3]};
 return {entry,code};
}
function content(entry){try{return exportCode(entry)}catch(_){return null}}
function describeChanges(previous,entry,songs){
 const byId=new Map(songs.map(s=>[String(s.id),s])),lines=[];
 if(previous.title!==entry.title)lines.push("Nombre nuevo · "+entry.title);
 for(let i=0;i<Math.max(previous.parts.length,entry.parts.length);i++){
  const a=previous.parts[i],b=entry.parts[i],song=byId.get(b?.songId);
  const name=(i+1)+". "+(b?.moment||a?.moment||song?.title||"Canto");
  if(!a||!b||a.songId!==b.songId){lines.push(name+" · "+(!b?"Se retira":(!a?"Se añade ":"Ahora ")+(song?.title||"otro canto")));continue;}
  const diff=[];
  if(a.shift!==b.shift){
   const tone=x=>song?.tone?transposeOne(song.tone,x):x+" semitonos";
   diff.push(tone(a.shift)+" → "+tone(b.shift));
  }
  if(a.capoId!==b.capoId)diff.push("cambio de capo");
  if(a.moment!==b.moment)diff.push("momento");
  if(a.notes!==b.notes)diff.push("notas");
  if(a.sectionIndex!==b.sectionIndex||a.sectionTitle!==b.sectionTitle||a.fragmentLyrics!==b.fragmentLyrics||a.fragmentTitle!==b.fragmentTitle)diff.push("fragmento");
  if(JSON.stringify(a.cueOverride)!==JSON.stringify(b.cueOverride))diff.push("indicaciones");
  if(diff.length)lines.push(name+" · "+diff.join(", "));
 }
 return lines;
}
function compareIncoming(store,message,songs=[]){
 const {entry,code}=incoming(message);
 const all=(store?.collections||[]).flatMap(folder=>folder.entries.map(value=>({folder,entry:value})));
 const source=entry.received;
 const known=source&&all.find(x=>x.entry.received?.id===source.id&&x.entry.kind===entry.kind);
 const exact=all.find(x=>content(x.entry)===code&&(!source||!x.entry.received||x.entry.received.id===source.id));
 if(!known)return {entry,match:exact||null,action:exact?"open":"add",changes:[]};
 const old=known.entry.received;
 const changed=content(known.entry)?.slice(-8)!==old.digest;
 let action=source.revision<old.revision?"older":source.revision===old.revision?
  (source.digest===old.digest?"open":"different"):changed?"edited":"update";
 return {entry,match:known,action,changes:action==="open"?[]:describeChanges(known.entry,entry,songs)};
}
function preparation(entry,songs){
 const catalog=new Map(songs.map(s=>[String(s.id),s]));
 const issues=[];
 for(const [i,p] of entry.parts.entries()){
  const song=catalog.get(p.songId),part=resolvePart(song,p);
  const reason=!part.lyrics?.trim()?(part.error||"Falta la letra"):p.capoId&&p.capoId!=="none"&&!capoChoices(song).some(v=>v.id===p.capoId)?"Capo pendiente de revisar":null;
  if(reason)issues.push((i+1)+". "+(p.moment||song?.title||"Canto")+" · "+reason);
 }
 return {ready:entry.parts.length>0&&!issues.length,issues};
}
module.exports={shareCode,compareIncoming,preparation};

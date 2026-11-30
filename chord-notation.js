/* Presentation/input adapter. Stored chord symbols and character anchors remain canonical English. */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 else root.ShalomChordNotation=api;
})(globalThis,function(){
 "use strict";
 const letters=["C","D","E","F","G","A","B"],es=["Do","Re","Mi","Fa","Sol","La","Si"];
 const natural=[0,2,4,5,7,9,11],degrees=["I","II","III","IV","V","VI","VII"];
 const suffix=/^(?:maj(?:7|9|11|13)?|m(?:maj7|[0-9]*)?|min(?:[0-9]*)?|sus[24]?|add\d+|dim7?|aug|\+|-|[0-9]*)?$/;
 const clean=s=>String(s??"").trim().replaceAll("♭","b").replaceAll("♯","#");
 const mod=(n,m)=>((n%m)+m)%m;
 function note(s){
  const m=/^(Do|Re|Mi|Fa|Sol|La|Si|[A-G])([#b]?)$/.exec(clean(s));
  if(!m)return null;
  const i=letters.includes(m[1])?letters.indexOf(m[1]):es.indexOf(m[1]);
  return {i,a:m[2],pitch:mod(natural[i]+(m[2]==="#"?1:m[2]==="b"?-1:0),12),name:letters[i]+m[2]};
 }
 function parts(s){
  const m=/^(Do|Re|Mi|Fa|Sol|La|Si|[A-G])([#b]?)([^/]*)(?:\/(Do|Re|Mi|Fa|Sol|La|Si|[A-G])([#b]?))?$/.exec(clean(s));
  if(!m||!suffix.test(m[3]))throw Error("Escribe un acorde válido, por ejemplo Em, Mim o Bb.");
  return {root:note(m[1]+m[2]),quality:m[3],bass:m[4]?note(m[4]+m[5]):null};
 }
 function tonic(key){
  const m=/^(Do|Re|Mi|Fa|Sol|La|Si|[A-G])([#b]?)(?:m|min| mayor| menor)?$/.exec(clean(key));
  return m?note(m[1]+m[2]):null;
 }
 function degree(n,t){
  const i=mod(n.i-t.i,7),d=mod(n.pitch-t.pitch-natural[i]+6,12)-6;
  if(Math.abs(d)>1)return null;
  return (d===1?"#":d===-1?"b":"")+degrees[i];
 }
 function rootForDegree(acc,roman,t){
  const idx=degrees.indexOf(roman.toUpperCase());
  if(idx<0)throw Error("Grado romano inválido.");
  const i=mod(t.i+idx,7),pitch=mod(t.pitch+natural[idx]+(acc==="#"?1:acc==="b"?-1:0),12);
  const d=mod(pitch-natural[i]+6,12)-6;
  if(Math.abs(d)>1)throw Error("Este grado requiere doble alteración. Usa el nombre del acorde en inglés.");
  return letters[i]+(d===1?"#":d===-1?"b":"");
 }
 function romanPart(s,t,allowQuality){
  const m=/^([#b]?)(VII|III|VI|IV|II|V|I|vii|iii|vi|iv|ii|v|i)(.*)$/.exec(s);
  if(!m||(!allowQuality&&m[3])||(allowQuality&&!suffix.test(m[3])))throw Error("Escribe un grado válido: I, ii, V7, bVII o vi.");
  let q=m[3];
  if(allowQuality&&m[2]===m[2].toLowerCase()&&!/^(?:m(?!aj)|dim)/.test(q))q="m"+q;
  if(!suffix.test(q))throw Error("Tipo de acorde romano inválido.");
  return rootForDegree(m[1],m[2],t)+q;
 }
 function toCanonical(input,mode="en",key=""){
  const s=clean(input);
  if(mode==="roman"){
   const t=tonic(key);
   if(!t)throw Error("Indica primero el tono original del canto.");
   const p=s.split("/");
   if(p.length>2||p.length===2&&!p[1])throw Error("Usa un solo bajo después de /.");
   // Slash in the editor always identifies an explicit bass, not a secondary dominant.
   return romanPart(p[0],t,true)+(p[1]?"/"+romanPart(p[1],t,false):"");
  }
  const p=parts(s);
  return p.root.name+p.quality+(p.bass?"/"+p.bass.name:"");
 }
 function format(chord,mode="en",key=""){
  if(mode==="en")return chord;
  try{
   const p=parts(chord),name=n=>es[n.i]+n.a;
   if(mode==="es")return name(p.root)+p.quality+(p.bass?"/"+name(p.bass):"");
   if(mode!=="roman")return chord;
   const t=tonic(key);if(!t)return chord;
   let d=degree(p.root,t),q=p.quality;
   const bass=p.bass?degree(p.bass,t):"";
   if(!d||(p.bass&&!bass))return chord;
   if(q.startsWith("min")){d=d.toLowerCase();q=q.slice(3);}
   else if(q.startsWith("m")&&!q.startsWith("maj")){d=d.toLowerCase();q=q.slice(1);}
   else if(q.startsWith("dim"))d=d.toLowerCase();
   return d+q+(bass?"/"+bass:"");
  }catch(_){return chord;}
 }
 // Preserve source identity when a displayed symbol is confirmed unchanged.
 function editSymbol(input,mode,key,original){
  const s=clean(input);
  return original&&s===format(original,mode,key)?original:toCanonical(s,mode,key);
 }
 // Change display labels only, never source character indices.
 function displayRows(rows,mode,key,fallback=c=>c){
  if(mode==="en")return rows;
  const label=c=>{const result=format(c,mode,key);return mode==="roman"&&result===c?fallback(c):result;};
  return rows.map(row=>{
   if(row.kind==="chords"){
    const anchors=row.anchors.map(a=>({...a,chord:label(a.chord)}));
    let chordLine="";
    for(const a of anchors)chordLine=chordLine.padEnd(Math.max(a.position,chordLine.length?chordLine.length+1:0)," ")+a.chord;
    return {...row,anchors,chordLine};
   }
   if(row.kind==="chordsOnly")return {...row,text:row.text.replace(/\S+/g,label)};
   return row;
  });
 }
 return Object.freeze({format,toCanonical,editSymbol,displayRows,hasKey:key=>!!tonic(key)});
});

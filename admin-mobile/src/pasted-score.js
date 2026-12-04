"use strict";
const {sourceRows,chordRow}=require("./chords");

function lyricBoundaries(text){
 if(typeof Intl!=="undefined"&&typeof Intl.Segmenter==="function"){
  return [...Array.from(new Intl.Segmenter("es",{granularity:"grapheme"}).segment(text),item=>item.index),text.length];
 }
 // Older Android engines: keep Spanish decomposed accents, surrogate pairs,
 // variation selectors and joiners together even without Intl.Segmenter.
 const stops=[];
 let i=0,previous="";
 for(const codepoint of text){
  if((i===0||!/[\p{Mark}\u200D]/u.test(codepoint))&&previous!=="\u200D")stops.push(i);
  i+=codepoint.length;previous=codepoint;
 }
 stops.push(i);
 return stops;
}

// Only convert plain stacked lines. Inline anchors, tabs and instrumental rows
// carry other semantics and are not guesses about the font of pasted padding.
function pastedRows(value){
 const lines=value.split(/\r\n|\n|\r/);
 return sourceRows(value).flatMap(({row,sourceLine})=>{
  const upper=lines[sourceLine],lyric=lines[sourceLine+1];
  if(row.kind!=="chords"||row.layout!=="stacked"||!chordRow(upper)||
    row.lyricLine!==lyric||upper.includes("\t")||!lyric||upper.length>512||lyric.length>512)return [];
  return [{sourceLine,upper,lyric,anchors:row.anchors,stops:lyricBoundaries(lyric)}];
 }).slice(0,300);
}

function applyPastedPositions(value,rows,positions){
 if(!Array.isArray(positions)||positions.length!==rows.length)throw Error("No se pudieron medir los acordes pegados.");
 const pieces=value.split(/(\r\n|\r|\n)/);
 for(let i=rows.length-1;i>=0;i--){
  const {sourceLine,lyric,anchors,stops}=rows[i],at=sourceLine*2,offsets=positions[i];
  if(!Array.isArray(offsets)||offsets.length!==anchors.length)throw Error("Posiciones de acordes incompletas.");
  const expected=anchors.map((a,j)=>{
   const position=offsets[j];
   // An intentional chord after the line may retain its original free position.
   if(!Number.isInteger(position)||position<0||(position>lyric.length&&position!==a.position)||
      (j>0&&position<offsets[j-1])||
      (position<=lyric.length&&!stops.includes(position)))
    throw Error("Posición de acorde inválida.");
   return {position,chord:a.chord};
  });
  if(expected.every((a,j)=>a.position===anchors[j].position))continue;
  let first="",next="",cursor=0;
  for(const {position,chord} of expected){
   if(position>lyric.length){first=first.padEnd(position," ")+chord;continue;}
   next+=lyric.slice(cursor,position)+"("+chord+")";cursor=position;
  }
  next+=lyric.slice(cursor);
  const edit=first?first+pieces[at+1]+next:next;
  const check=sourceRows(edit);
  if(check.length!==1||check[0].row.kind!=="chords"||check[0].row.lyricLine!==lyric||
     JSON.stringify(check[0].row.anchors)!==JSON.stringify(expected))
   throw Error("No se puede realinear esta línea sin cambiar su contenido.");
  pieces.splice(at,3,edit);
 }
 return pieces.join("");
}

// Executed only inside the existing local score document. Measure both lines
// with the same proportional reference font, then store character anchors.
const measureScript=String.raw`
function measurePastedScore(rows){
 const ctx=document.createElement("canvas").getContext("2d");
 if(!ctx)throw Error("No se pudo medir el texto pegado.");
 ctx.font='40px Roboto, Arial, sans-serif';
 const width=text=>ctx.measureText(text).width;
 return rows.map(({upper,lyric,anchors,stops})=>{
  const widths=stops.map(i=>width(lyric.slice(0,i)));
  return anchors.map(({position})=>{
   const x=width(upper.slice(0,position)),end=widths[widths.length-1];
   if(x>end+width(" ")/2&&position>lyric.length)return position;
   let nearest=0;
   for(let j=1;j<widths.length;j++)if(Math.abs(widths[j]-x)<Math.abs(widths[nearest]-x))nearest=j;
   return stops[nearest];
  });
 });
}`;
function measurePastedRequest(request){
 if(!Number.isSafeInteger(request.id)||request.id<1)throw Error("Solicitud de alineación inválida.");
 const json=JSON.stringify(request.rows).replace(/</g,"\\u003c").replace(/\u2028/g,"\\u2028").replace(/\u2029/g,"\\u2029");
 return "(function(){"+measureScript+
  "var post=window.ReactNativeWebView;if(!post)return;try{post.postMessage(JSON.stringify({type:'pasted-score-positions',id:"+request.id+",positions:measurePastedScore("+json+")}));}"+
  "catch(e){post.postMessage(JSON.stringify({type:'pasted-score-positions',id:"+request.id+"}));}})();true;";
}
module.exports={pastedRows,applyPastedPositions,measurePastedRequest};

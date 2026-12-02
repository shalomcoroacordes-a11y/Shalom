"use strict";
const {fromServer}=require("./model");
const {parseSong,sourceRows,editChord,transposeOne}=require("./chords");
const chromatic=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
function key(value){
 const match=String(value||"").trim().match(/^([A-G](?:#|b)?)(m|min|maj)?$/);
 if(!match)throw Error("Indica una tonalidad válida, por ejemplo D, Bb o Em.");
 const flats={Db:"C#",Eb:"D#",Gb:"F#",Ab:"G#",Bb:"A#",Cb:"B",Fb:"E","E#":"F","B#":"C"};
 const index=chromatic.indexOf(flats[match[1]]||match[1]);
 if(index<0)throw Error("Tonalidad inválida.");
 return {index,minor:match[2]==="m"||match[2]==="min"};
}
function signature(rows){
 return rows.map(row=>row.kind==="chords"?{kind:row.kind,lyric:row.lyricLine,anchors:row.anchors}:row);
}
function transposeSource(source,shift){
 if(!shift)return source;
 const expected=parseSong(source,shift,true);
 let result=String(source);
 // Edit from bottom to top; the canonical editor preserves lyric positions.
 // Instrumental rows have no lyric anchors, so retain their existing columns.
 for(let index=expected.length-1;index>=0;index--){
  const row=expected[index];
  if(row.kind==="chords"){
   for(let anchor=0;anchor<row.anchors.length;anchor++){
    result=editChord(result,{type:"replace",row:index,anchor,chord:row.anchors[anchor].chord});
   }
  }else if(row.kind==="chordsOnly"){
   const line=sourceRows(result)[index].sourceLine;
   const pieces=result.split(/(\r\n|\r|\n)/);
   pieces[line*2]=row.text;
   result=pieces.join("");
  }
 }
 if(JSON.stringify(signature(parseSong(result,0,true)))!==JSON.stringify(signature(expected)))throw Error("No se pudo conservar la posición de los acordes. Crea la versión sin copiar la letra.");
 return result;
}
function prepareVersion(parent,lists,{label,tone,copy=true}){
 const name=String(label||"").trim(),target=String(tone||"").trim();
 if(!parent?.id||!parent.updated_at||!name||name.length>80)throw Error("Selecciona un canto publicado y un nombre de versión (máximo 80 caracteres).");
 const to=key(target);
 let lyrics="";
 if(copy){
  const from=key(parent.tone);
  if(from.minor!==to.minor)throw Error("Cambiar de mayor a menor requiere un arreglo manual. Desactiva Copiar letra y acordes.");
  lyrics=transposeSource(String(parent.lyrics||""),(to.index-from.index+12)%12);
 }
 const original=fromServer("songs",parent,lists||{});
 const fields={title:String(parent.title||"Canto")+" · "+name,song_type:original.song_type,tone:target,difficulty:original.difficulty,artist_id:original.artist_id,lyrics,category_ids:[...original.category_ids],collaborator_ids:[...original.collaborator_ids],album_id:original.album_id,capo_position:"0",capo_key:"",links:[],capos:[]};
 return {...fields,_musical_version:{parent_song_id:String(parent.id),parent_revision:String(parent.updated_at),label:name}};
}
module.exports={prepareVersion,transposeSource};

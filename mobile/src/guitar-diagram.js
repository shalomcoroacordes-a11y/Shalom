"use strict";
const {toCanonical,format}=require("./chord-notation");
const STRINGS=Object.freeze(["E","A","D","G","B","e"]);
const FINGERS=Object.freeze(["","Índice","Medio","Anular","Meñique"]);
const NOTES=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
const FLATS={Db:"C#",Eb:"D#",Gb:"F#",Ab:"G#",Bb:"A#",Cb:"B",Fb:"E","B#":"C","E#":"F"};
// Reviewed standard-tuning shapes. Arrays run from low E to high e.
const OPEN={
 C:[[-1,3,2,0,1,0],[0,3,2,0,1,0]],D:[[-1,-1,0,2,3,2],[0,0,0,1,3,2]],
 E:[[0,2,2,1,0,0],[0,2,3,1,0,0]],G:[[3,2,0,0,0,3],[2,1,0,0,0,3]],
 A:[[-1,0,2,2,2,0],[0,0,1,2,3,0]],Am:[[-1,0,2,2,1,0],[0,0,2,3,1,0]],
 Em:[[0,2,2,0,0,0],[0,2,3,0,0,0]],Dm:[[-1,-1,0,2,3,1],[0,0,0,2,3,1]],
 A7:[[-1,0,2,0,2,0],[0,0,1,0,2,0]],B7:[[-1,2,1,2,0,2],[0,2,1,3,0,4]],
 C7:[[-1,3,2,3,1,0],[0,3,2,4,1,0]],D7:[[-1,-1,0,2,1,2],[0,0,0,2,1,3]],
 E7:[[0,2,0,1,0,0],[0,2,0,1,0,0]],G7:[[3,2,0,0,0,1],[3,2,0,0,0,1]],
 Am7:[[-1,0,2,0,1,0],[0,0,2,0,1,0]],Em7:[[0,2,0,0,0,0],[0,1,0,0,0,0]],
 Cmaj7:[[-1,3,2,0,0,0],[0,3,2,0,0,0]],
 "G/B":[[-1,2,0,0,0,3],[0,1,0,0,0,3]],"D/F#":[[2,-1,0,2,3,2],[2,0,0,1,4,3]],
 "C/G":[[3,3,2,0,1,0],[3,4,2,0,1,0]]
};
function spelling(symbol){
 try{
  const canonical=toCanonical(symbol).replace(/min(?=\d|\/|$)/,"m");
  return canonical.replace(/[A-G](?:#|b)/g,n=>FLATS[n]||n);
 }catch(_){return null;}
}
function diagramFor(symbol){
 const name=spelling(symbol);
 if(!name)return null;
 let shape=Object.hasOwn(OPEN,name)?OPEN[name]:null;
 let barre=null;
 if(!shape){
  const m=/^([A-G]#?)(m?)$/.exec(name);
  if(!m)return null;
  const semitone=NOTES.indexOf(m[1]),e=(semitone-4+12)%12,a=(semitone-9+12)%12,minor=m[2]==="m";
  if(e<=a){
   shape=[[e,e+2,e+2,e+(minor?0:1),e,e],minor?[1,3,4,1,1,1]:[1,3,4,2,1,1]];
   barre={fret:e,first:0,last:5};
  }else{
   shape=[[-1,a,a+2,a+2,a+(minor?1:2),a],minor?[0,1,3,4,2,1]:[0,1,2,3,4,1]];
   barre={fret:a,first:1,last:5};
  }
 }
 const [frets,fingers]=shape;
 return {frets:[...frets],fingers:[...fingers],barre,firstFret:Math.max(...frets)>4?Math.min(...frets.filter(x=>x>0)):1};
}
function rowSymbols(row){
 if(row?.kind==="chords")return row.anchors?.map(a=>String(a.chord))||[];
 if(row?.kind==="chordsOnly")return String(row.text).match(/\S+/g)||[];
 return [];
}
// Pair displayed labels with the actual chord shapes at the same occurrences.
// A label that identifies more than one pitch is ambiguous and stays unavailable.
function visibleShapes(displayed,canonical){
 const byLabel=new Map();
 for(const [i,row] of displayed.entries()){
  const real=canonical[i];
  if(row.kind!==real?.kind||(row.kind==="chords"&&row.lyricLine!==real.lyricLine))continue;
  const labels=rowSymbols(row),values=rowSymbols(real);
  if(labels.length!==values.length)continue;
  labels.forEach((label,j)=>{
   const value=values[j];
   if(byLabel.has(label)&&byLabel.get(label)!==value)byLabel.set(label,null);
   else if(!byLabel.has(label))byLabel.set(label,value);
  });
 }
 return Object.fromEntries(byLabel);
}
function diagramTitle(symbol){
 if(!symbol)return "Acorde";
 const es=format(symbol,"es");
 return es.replace(/^(Do|Re|Mi|Fa|Sol|La|Si)([#b]?)(m)?$/,(m,n,a,minor)=>n+(a==="#"?" sostenido":a==="b"?" bemol":"")+(minor?" menor":" mayor"));
}
function windowPosition(anchor,width,height,viewW,viewH){
 const pad=8,gap=9,point=anchor.x+anchor.width/2;
 const left=Math.max(pad,Math.min(viewW-width-pad,point-width*.23));
 const below=anchor.y+anchor.height+gap,above=anchor.y-height-gap;
 const goesBelow=below+height<=viewH-pad||above<pad&&viewH-below>=anchor.y-gap;
 const top=Math.max(pad,Math.min(viewH-height-pad,goesBelow?below:above));
 return {left,top,arrow:Math.max(12,Math.min(width-12,point-left)),below:goesBelow};
}
module.exports={STRINGS,FINGERS,diagramFor,visibleShapes,diagramTitle,windowPosition};

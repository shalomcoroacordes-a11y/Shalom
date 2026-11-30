"use strict";
// Display-only projection: Roman degree is invariant under uniform shifts including capo.
const notation=require("./chord-notation"),{sourceRows,transposeOne}=require("./chords");
const NOTATION_KEY="reader_chord_notation";
const modes=Object.freeze([["en","Inglés"],["es","Español"],["roman","Romano"]]);
function normalizeMode(value){return modes.some(([id])=>id===value)?value:"en";}
function projectReaderRows(parsed,source,shift,mode,key){
 mode=normalizeMode(mode);
 if(mode==="en")return parsed;
 if(mode==="es")return notation.displayRows(parsed,mode,key);
 if(!notation.hasKey(key))return parsed;
 // Use the original spelling and tonic to avoid sharp-only transposition changing degree names.
 return notation.displayRows(sourceRows(source).map(entry=>entry.row),"roman",key,c=>transposeOne(c,shift));
}
module.exports=Object.freeze({NOTATION_KEY,modes,normalizeMode,projectReaderRows});

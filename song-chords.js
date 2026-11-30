/* Un mismo intérprete de acordes para el editor y la página pública de SHALOM.
 * Formatos admitidos:
 *   F#              D#m       <- acordes en la línea anterior
 *   Hola, Dios, soy yo otra vez.
 *   (F#)Hola, Dios, soy yo (D#m)otra vez. <- formato anterior
 */
(() => {
// BEGIN CANONICAL CHORD PARSER
function createChordParser() {
  const chordToken = /^[A-G](?:#|b)?(?:maj(?:7|9|11|13)?|m(?:maj7|[0-9]*)?|min(?:[0-9]*)?|sus[24]?|add\d+|dim7?|aug|\+|-|[0-9]*)?(?:\/[A-G](?:#|b)?)?$/;
  const unwrap = (token) => String(token || "").replace(/^\(([^)]+)\)$/, "$1");
  const isChord = (token) => chordToken.test(unwrap(token));
  const isChordGroup = (text) => {
    const tokens = String(text || "").trim().split(/\s+/).filter(Boolean);
    return tokens.length > 0 && tokens.every(isChord);
  };
  const isChordRow = (line) => {
    if (!String(line).trim() || /^\s*\[[^\]]+\]\s*$/.test(line)) return false;
    return isChordGroup(line);
  };

  const transformRow = (line, transpose) => String(line).replace(/\S+/g, (token) => {
    const clean = unwrap(token);
    return isChord(clean) ? String(transpose(clean)) : token;
  });

  // Source positions are captured before transposition changes the token widths.
  const rowAnchors = (line, transpose, offset=0) => Array.from(String(line).matchAll(/\S+/g), match=>({position:offset+match.index,chord:String(transpose(unwrap(match[0])))}));

  // Combina acordes escritos en el renglón superior con los que aún estén
  // marcados entre paréntesis dentro del verso, sin duplicar su altura.
  const combineChordRows = (upper, lower) => {
    const chords = [];
    for (const line of [upper, lower]) {
      for (const match of String(line).matchAll(/\S+/g)) {
        chords.push({ position: match.index, chord: match[0] });
      }
    }
    chords.sort((a, b) => a.position - b.position);
    let result = "";
    for (const { position, chord } of chords) {
      const start = Math.max(position, result.length ? result.length + 1 : 0);
      result = result.padEnd(start, " ") + chord;
    }
    return result;
  };

  const inlineChords = (line, transpose) => {
    const regex = /\(([^)]+)\)/g;
    let chordLine = "";
    let lyricLine = "";
    let last = 0;
    let match;
    let hasChords = false;
    const anchors=[];

    while ((match = regex.exec(line)) !== null) {
      lyricLine += line.slice(last, match.index);
      if (isChordGroup(match[1])) {
        anchors.push(...rowAnchors(match[1],transpose,lyricLine.length));
        const converted = transformRow(match[1], transpose);
        // Si dos acordes están muy cerca, se separan sin perder el texto.
        const position = Math.max(lyricLine.length, chordLine.length ? chordLine.length + 1 : 0);
        chordLine = chordLine.padEnd(position, " ") + converted;
        hasChords = true;
      } else {
        lyricLine += match[0];
      }
      last = regex.lastIndex;
    }

    lyricLine += line.slice(last);
    return { chordLine, lyricLine, hasChords, anchors };
  };

  function parseRows(source, transpose = chord => chord, includeAnchors=false) {
    const lines = String(source ?? "").replace(/\r\n?/g, "\n").replaceAll("\t", "    ").split("\n");
    const rows = [];
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      if (!line.trim()) { rows.push({kind:"space"}); continue; }
      const heading = line.trim().match(/^\[([^\]]+)\]$/);
      if (heading) { rows.push({kind:"section",text:heading[1]}); continue; }
      if (isChordRow(line)) {
        const next = lines[index + 1] || "";
        if (next.trim() && !/^\s*\[[^\]]+\]\s*$/.test(next) && !isChordRow(next)) {
          const lower = inlineChords(next, transpose), upper = transformRow(line, transpose);
          rows.push({kind:"chords",layout:"stacked",chordLine:lower.hasChords?combineChordRows(upper,lower.chordLine):upper,lyricLine:lower.hasChords?lower.lyricLine:next,...(includeAnchors?{anchors:[...rowAnchors(line,transpose),...lower.anchors].sort((a,b)=>a.position-b.position)}:{})});
          index++;
        } else rows.push({kind:"chordsOnly",text:transformRow(line,transpose)});
        continue;
      }
      const parsed = inlineChords(line, transpose);
      rows.push(parsed.hasChords?{kind:"chords",layout:"inline",chordLine:parsed.chordLine,lyricLine:parsed.lyricLine,...(includeAnchors?{anchors:parsed.anchors}:{})}:{kind:"lyric",text:line});
    }
    return rows;
  }

  // Edit one musical anchor, not the visual space width. Keep all untouched
  // source lines verbatim and preserve even deliberate post-lyric chords.
  // The caller supplies the zero-based source line and displayed anchor index.
  function moveChord(source, sourceLine, anchorIndex, position) {
    if(typeof source!=="string"||![sourceLine,anchorIndex,position].every(Number.isSafeInteger)||sourceLine<0||anchorIndex<0||position<0)
      throw new TypeError("Invalid chord selection");
    const pieces=source.split(/(\r\n|\r|\n)/),at=sourceLine*2;
    if(at>=pieces.length)throw new RangeError("Unknown source line");
    const first=pieces[at],next=pieces[at+2];
    const candidate=parseRows(first+(next===undefined?"":"\n"+next),chord=>chord,true)[0];
    if(candidate?.kind!=="chords"||!candidate.anchors[anchorIndex])throw new RangeError("Unknown chord");
    const stacked=candidate.layout==="stacked",lyric=candidate.lyricLine;
    if(first.includes("\t")||(stacked&&next.includes("\t")))throw new Error("Review tabbed notation before editing");
    // Positions beyond the final character encode deliberate instrumental space.
    // Keep an existing distant anchor unchanged; bound newly requested padding.
    if(candidate.anchors[anchorIndex].position===position)return source;
    if(position>lyric.length+128)throw new RangeError("Position outside lyric and free space");
    if(position>0&&position<lyric.length&&/[\uD800-\uDBFF]/.test(lyric[position-1])&&/[\uDC00-\uDFFF]/.test(lyric[position]))throw new RangeError("Position splits a character");
    const anchors=candidate.anchors.map((a,i)=>i===anchorIndex?{...a,position}:a).sort((a,b)=>a.position-b.position);
    return writeAnchors(pieces,at,stacked,lyric,anchors);
  }
  // One serializer for moving, inserting, replacing and deleting notes.
  // Compare the entire edited row before returning any draft.
  function writeAnchors(pieces,at,stacked,lyric,anchors){
    let upper="",lower="",cursor=0;
    for(const a of anchors){
      if(a.position>lyric.length){
        if(upper.length&&upper.length>=a.position)throw new Error("Cannot preserve overlapping post-lyric chords");
        upper=upper.padEnd(a.position," ")+a.chord;
      }else{
        lower+=lyric.slice(cursor,a.position)+"("+a.chord+")";cursor=a.position;
      }
    }
    lower+=lyric.slice(cursor);
    const check=parseRows(upper?upper+"\n"+lower:lower,chord=>chord,true);
    if(check.length!==1||(anchors.length?check[0].kind!=="chords"||check[0].lyricLine!==lyric||JSON.stringify(check[0].anchors)!==JSON.stringify(anchors):check[0].kind!=="lyric"||check[0].text!==lyric))
      throw new Error("Edit would change musical notation");
    const separator=stacked?pieces[at+1]:(pieces[at+1]||pieces[at-1]||"\n");
    pieces.splice(at,stacked?3:1,upper?upper+separator+lower:lower);
    return pieces.join("");
  }
  // Display row indices are mapped back to the canonical source line. A stacked
// pair consumes two source lines; section markers and blanks consume one.
function sourceRows(value){
 const lines=String(value??"").replace(/\r\n?/g,"\n").replaceAll("\t","    ").split("\n");
 let line=0;
 return parseRows(value,chord=>chord,true).map(row=>{
  const index=line;line+=row.kind==="chords"&&isChordRow(lines[index])?2:1;
  return {row,sourceLine:index};
 });
}
function applyPosition(value,message){
 if(!message||message.type!=="chord-position"||![message.row,message.anchor,message.position].every(Number.isSafeInteger)||message.row<0||message.anchor<0||message.position<0)throw Error("Selección de acorde inválida.");
 const entry=sourceRows(value)[message.row];
 if(!entry||entry.row.kind!=="chords"||!entry.row.anchors[message.anchor])throw Error("Selecciona un acorde de la letra.");
 return moveChord(value,entry.sourceLine,message.anchor,message.position);
}
// Describe the exact stored character boundary, independently of screen pixels.
function editChord(value,message){
 if(typeof value!=="string"||!message||!["add","replace","remove"].includes(message.type)||!Number.isSafeInteger(message.row)||message.row<0)throw Error("Selección de acorde inválida.");
 const entry=sourceRows(value)[message.row];
 if(!entry||!["lyric","chords"].includes(entry.row.kind))throw Error("Selecciona una línea de letra.");
 const row=entry.row,lyric=row.kind==="lyric"?row.text:row.lyricLine;
 const anchors=(row.anchors||[]).map(a=>({...a}));
 const pieces=value.split(/(\r\n|\r|\n)/),at=entry.sourceLine*2,stacked=row.layout==="stacked";
 if(pieces[at].includes("\t")||(stacked&&pieces[at+2].includes("\t")))throw Error("Revisa la notación con tabulaciones antes de editar.");
 if(message.type!=="remove"&&(typeof message.chord!=="string"||!chordToken.test(message.chord)))throw Error("Escribe un acorde válido, por ejemplo Em, Bb o G/B.");
 if(message.type==="add"){
  const p=message.position;
  if(!Number.isSafeInteger(p)||p<0||p>lyric.length+128)throw Error("Posición inválida.");
  if(p>0&&p<lyric.length&&/[\uD800-\uDBFF]/.test(lyric[p-1])&&/[\uDC00-\uDFFF]/.test(lyric[p]))throw Error("La posición divide un carácter.");
  anchors.push({position:p,chord:message.chord});
  anchors.sort((a,b)=>a.position-b.position);
 }else{
  if(!Number.isSafeInteger(message.anchor)||!anchors[message.anchor])throw Error("Selecciona un acorde existente.");
  if(message.type==="remove")anchors.splice(message.anchor,1);
  else if(anchors[message.anchor].chord===message.chord)return value;
  else anchors[message.anchor].chord=message.chord;
 }
 return writeAnchors(pieces,at,stacked,lyric,anchors);
}
function describePosition(value,message){
 const row=sourceRows(value)[message.row]?.row;
 if(!["chords","lyric"].includes(row?.kind)||!Number.isSafeInteger(message.position)||message.position<0)throw Error("Posición inválida");
 const lyric=row.kind==="lyric"?row.text:row.lyricLine,p=message.position;
 if(p>=lyric.length)return p===lyric.length?"Final de la frase":"Posición libre · "+(p-lyric.length)+" espacios después de la letra";
 const character=Array.from(lyric.slice(p))[0];
 return character===" "?"Espacio entre palabras · posición "+(p+1):"Letra «"+character+"» · posición "+(p+1);
}

  return Object.freeze({parseRows,isChordRow,moveChord,sourceRows,applyPosition,editChord,describePosition});
}
// END CANONICAL CHORD PARSER

  const {parseRows,isChordRow,moveChord,sourceRows,applyPosition,editChord,describePosition}=createChordParser();
  const escapeHTML = (text) => String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

  const pair = (chords, lyrics, extraClass = "", anchors) =>
    `<span class="song-line${extraClass ? ` ${extraClass}` : ""}"${anchors ? ` data-chord-anchors="${escapeHTML(JSON.stringify(anchors))}"` : ""}><span class="chord-line">${escapeHTML(chords)}</span><span class="lyric-line">${escapeHTML(lyrics)}</span></span>`;

  function render(source, options = {}) {
    const transpose = typeof options.transpose === "function" ? options.transpose : chord => chord;
    const displayRows=parseRows(source,transpose,options.includeAnchors===true);
    const cues=typeof window!=="undefined"?window.ShalomReaderCues:null;
    const rows=options.cueOverride&&cues?.decorateCollection?cues.decorateCollection(parseRows(source),options.arrangement,options.cueOverride,displayRows):(options.arrangement?.i?.length||options.arrangement?.j?.length)&&cues?cues.decorate(parseRows(source),options.arrangement,displayRows):displayRows;
    return rows.map(row=>{
      if(row.kind==="cue")return cues.cueMarkup?cues.cueMarkup(row,escapeHTML):'<span class="song-reader-cue">'+escapeHTML(row.text)+'</span>';
      if(row.kind==="space")return '<span class="song-empty-line"></span>';
      if(row.kind==="section")return '<span class="song-section-label">'+escapeHTML(row.text)+'</span>';
      if(row.kind==="chords")return pair(row.chordLine,row.lyricLine,"song-"+row.layout+"-chords",row.anchors);
      if(row.kind==="chordsOnly")return '<span class="song-standalone-chords">'+escapeHTML(row.text)+'</span>';
      return '<span class="song-plain-line">'+escapeHTML(row.text)+'</span>';
    }).join("");
  }
  const api=Object.freeze({render,isChordRow,parseRows,moveChord,sourceRows,applyPosition,editChord,describePosition});
  if(typeof module==="object"&&module.exports)module.exports=api;
  else window.ShalomChords=api;
})();

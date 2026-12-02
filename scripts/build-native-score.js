"use strict";
// Generates one pinned local asset module for each app; no network in app or build.
const fs=require("node:fs/promises"),path=require("node:path");
const {prepare,assets,verify}=require("./prepare-inter-font");
const root=path.resolve(__dirname,"..");
async function run(){
 await prepare(true);
 const font=await fs.readFile(path.join(root,assets[0].target));verify(font,assets[0]);
 const read=name=>fs.readFile(path.join(root,name),"utf8");
 const [css,layout,reader,license]=await Promise.all([read("score-reader.css"),read("score-layout.js"),read("score-reader.js"),read(assets[1].target)]);
 const gesture=await read("score-position-gesture.js");
 const notationSource="// Generated from canonical chord-notation.js. Do not edit.\n"+await read("chord-notation.js");
 await fs.writeFile(path.join(root,"admin-mobile","src","score-position-gesture-source.js"),"// Generated from canonical editor gesture source. Do not edit.\nmodule.exports="+JSON.stringify(gesture)+";\n");
 // Serialize in Node at build time, never in Android's Hermes runtime.
 const {chooseFitFont}=require("../mobile/src/section-reader-core");
 const {wrapScoreColumns}=require("../mobile/src/web-score-html");
 const documentHelpers="var chooseFitFont="+chooseFitFont.toString()+";var wrapScoreColumns="+wrapScoreColumns.toString()+";";
 new Function(documentHelpers);
 const bundle="// Generated from canonical Inter reader assets. Do not edit.\nmodule.exports="+JSON.stringify({font:font.toString("base64"),css,layout,reader,license,documentHelpers})+";\n";
 for(const dir of ["mobile","admin-mobile"]){
  await fs.writeFile(path.join(root,dir,"src","chord-notation.js"),notationSource);
  await fs.writeFile(path.join(root,dir,"src","score-reader-assets.js"),bundle);
  await fs.mkdir(path.join(root,dir,"assets","fonts"),{recursive:true});
  await fs.writeFile(path.join(root,dir,"assets","fonts","Inter-OFL.txt"),license);
 }
 // The Admin editor uses the same document renderer, not a second implementation.
 for(const name of ["web-score-html.js","score-zoom.js","palette.js","section-reader-core.js"]){
  await fs.writeFile(path.join(root,"admin-mobile","src",name),"// Generated from mobile/src/"+name+"; do not edit.\n"+await read("mobile/src/"+name));
 }
 console.log("Verified and generated local Inter reader assets.");
}
run().catch(e=>{console.error(e.message);process.exitCode=1;});

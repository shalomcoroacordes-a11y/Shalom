const assert=require("node:assert/strict");
const fs=require("node:fs");
const app=fs.readFileSync("mobile/App.js","utf8");
const readers=fs.readFileSync("mobile/src/music-readers-ui.js","utf8");
const styles=fs.readFileSync("mobile/src/app-styles.js","utf8");
const generator=fs.readFileSync("mobile/scripts/generate_icons.py","utf8");
const dove=fs.readFileSync("mobile/assets/dove-path.txt","utf8").trim();
assert.ok(dove.startsWith("M "), "Official dove outline must remain available");

// The official olive-branch dove is used in ALL mobile headers and launcher art.
const start=generator.indexOf('home_logo = f"""');
const end=generator.indexOf('render_ui(home_logo,',start);
assert.ok(start>=0&&end>start,"Home brand asset must be generated");
const logo=generator.slice(start,end);
assert.equal((logo.match(/<path /g)||[]).length,1,"Dove must contain one original vector path");
assert.match(logo,/d="\{path\}"/,"Use the same dove outline as app launcher");
assert.doesNotMatch(logo,/stroke=|<line|M540 194|M505 353|music.note/i,
 "Do not redraw the unwanted green underline, note or ornaments");
assert.match(generator,/render\(icon, "icon\.png"\)/);
assert.match(generator,/render\(adaptive, "adaptive-foreground\.png"\)/);
assert.match(app,/source:HOME_IMAGES\.logo/);
assert.doesNotMatch(app,/HOME_IMAGES\.waves/,"Do not add decorative lines behind dove");

// Tone changes are immediate local state updates; do not open a dialog.
// Execute the current production handler, rather than require the old global state implementation.
const vm=require("node:vm");
const toneStart=app.indexOf("function adjustTone(step)");
const toneEnd=app.indexOf("function setCapo(",toneStart);
assert.ok(toneStart>=0&&toneEnd>toneStart,"The reader must expose its local tone adjustment handler");
let current={type:"song",id:"a",capo:"main"};
const ctx={setDetail:updater=>{current=updater(current);}};
vm.createContext(ctx);
vm.runInContext(app.slice(toneStart,toneEnd),ctx);
ctx.adjustTone(1);
assert.equal(current.transpose,1);
assert.equal(current.capo,"main");
assert.equal(current.id,"a");
ctx.adjustTone(20);
assert.equal(current.transpose,11);
ctx.adjustTone(-30);
assert.equal(current.transpose,-11);
ctx.adjustTone(1);
assert.equal(current.transpose,-10);
current={type:"repertoire",id:"r",transpose:2};
ctx.adjustTone(-1);
assert.equal(current.transpose,1);
assert.equal(current.id,"r");
current=null;
ctx.adjustTone(1);
assert.equal(current,null);
assert.match(app,/function renderToneStepper\(text,compact=false\)/);
assert.match(app,/accessibilityLabel:"Bajar un semitono"/);
assert.match(app,/accessibilityLabel:"Subir un semitono"/);
assert.match(app,/disabled:transpose<=-11/);
assert.match(app,/disabled:transpose>=11/);
assert.match(readers,/renderToneStepper\(toned,true\)/,"Cantos must have direct semitone controls");
assert.match(app,/renderToneStepper\(transpose===0\?"Original"/,
 "Popurris and Repertorios must use the same tone controls");
assert.match(readers,/renderToneStepper\(toned,true\)/,"Song reader provides direct tone buttons");
assert.match(app,/renderToneStepper\(transpose===0\?"Original"/,"Multi-song reader provides direct tone buttons");
assert.match(styles,/songCompactControls:/,"Read tone, font and capo in a compact row");
assert.match(styles,/songToneStepperCompact:/,"Compact reader tone controls are provided");
assert.match(readers,/label\("CAPO",S.songControlCaption\)/);
assert.doesNotMatch(app,/style:S\.songActionBar/,"No duplicate toolbar obscures lyrics");
assert.doesNotMatch(app,/showSongToneMenu/);
assert.match(readers,/manualContinuousFont\(continuousFont-1\)/);
assert.match(readers,/manualContinuousFont\(continuousFont\+1\)/);

// Size controls share the broader 10–46pt range with the two-finger reader.\n// Sizing checks: denser than the old 104dp cards without losing tap targets.
assert.match(styles,/repCard:\{minHeight:78/);
assert.match(styles,/repCardIconWrap:\{height:50,width:50/);
assert.match(styles,/repFilterChip:\{minHeight:44/);
assert.match(styles,/songToneStepButton:\{width:40,minHeight:44/);
assert.match(styles,/songFontButton:\{flex:1,alignItems:"center",justifyContent:"center",minHeight:44/);
assert.doesNotMatch(styles,/songActionBar:/,"Dead reader footer styles are removed");
console.log("SHALOM: quick tone controls, compact cards and original standalone dove verified.");

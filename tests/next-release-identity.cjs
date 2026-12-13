"use strict";
const fs=require("node:fs"),assert=require("node:assert/strict");
const {APPS,manifestIdentity}=require("../scripts/release-base-guard.cjs");
const {plan}=require("../scripts/upgrade-rehearsal-identity.cjs");
for(const [app,wf,stable,minimum] of [
 ["public","android-upgrade-rehearsal.yml",{version:"0.4.35",code:58},59],
 ["admin","admin-upgrade-rehearsal.yml",{version:"0.1.13",code:14},15]
]){
 const read=n=>JSON.parse(fs.readFileSync(APPS[app].dir+"/"+n,"utf8"));
 const source=manifestIdentity({app:read("app.json"),pkg:read("package.json"),lock:read("package-lock.json")},app);
 const rehearsal=plan(stable,source);
 assert.ok(rehearsal.code>=minimum);
 assert.ok(rehearsal.code>stable.code);
 assert.ok(rehearsal.version!==stable.version);
 const w=fs.readFileSync(".github/workflows/"+wf,"utf8");
 assert.ok(w.indexOf("release-base-guard.cjs")<w.indexOf("upgrade-rehearsal-identity.cjs "+app));
 assert.ok(w.includes("upgrade-rehearsal-identity.cjs "+app));
 assert.match(w,/gh release download "\$BASELINE_TAG"[\s\S]*--pattern "\$BASELINE_ASSET"/);
 assert.match(w,/contents: read/);
 assert.doesNotMatch(w,/BASELINE_VERSION: "|BASELINE_CODE: "|CANDIDATE_CODE: "|gh release create|contents: write/);
}
const v=fs.readFileSync("mobile/scripts/verify-upgrade-candidate.sh","utf8"),e=fs.readFileSync("mobile/scripts/verify-upgrade-on-emulator.sh","utf8");
assert.ok(v.includes("NEW_CODE <= OLD_CODE"));assert.ok(v.includes('"$OLD_SHA" != "$NEW_SHA"'));
assert.ok(e.includes('adb install -r "$NEW"'));assert.ok(e.includes('test "$old_uid" = "$new_uid"'));assert.doesNotMatch(e,/adb uninstall|pm clear/);
for(const name of ["verify-upgrade-candidate.sh","verify-upgrade-on-emulator.sh"]){assert.ok(fs.readFileSync("admin-mobile/scripts/"+name,"utf8").includes("../../mobile/scripts/"+name+'" admin'));}
console.log("Release versions, locks, package identity and dynamic read-only upgrade checks verified.");

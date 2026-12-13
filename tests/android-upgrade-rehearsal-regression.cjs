const fs=require("node:fs"),assert=require("node:assert/strict");
const y=fs.readFileSync(".github/workflows/android-upgrade-rehearsal.yml","utf8");
const g=fs.readFileSync("mobile/scripts/verify-upgrade-candidate.sh","utf8");
const e=fs.readFileSync("mobile/scripts/verify-upgrade-on-emulator.sh","utf8");
assert.match(y,/name: SHALOM Android upgrade rehearsal/);
assert.match(y,/pull_request:/);
assert.match(y,/contents: read/);
const {plan}=require("../scripts/upgrade-rehearsal-identity.cjs");
assert.deepEqual(plan({version:"0.4.35",code:58},{version:"0.4.35",code:58}),{version:"0.4.36",code:59});
assert.deepEqual(plan({version:"0.1.13",code:14},{version:"0.1.13",code:14}),{version:"0.1.14",code:15});
assert.deepEqual(plan({version:"0.1.13",code:14},{version:"0.2.0",code:17}),{version:"0.2.0",code:17});
assert.throws(()=>plan({version:"0.1.13",code:14},{version:"0.1.12",code:13}),/retroceder/);
const admin=fs.readFileSync(".github/workflows/admin-upgrade-rehearsal.yml","utf8");
for(const [kind,workflow] of [["public",y],["admin",admin]]){
 assert.ok(workflow.includes("upgrade-rehearsal-identity.cjs "+kind));
 assert.match(workflow,/release-base-guard\.cjs/);
 assert.match(workflow,/gh release download "\$BASELINE_TAG"/);
 assert.match(workflow,/SHALOM_ISOLATED_EMULATOR: "1"/);
 assert.doesNotMatch(workflow,/BASELINE_VERSION: "|CANDIDATE_CODE: "|gh release create|contents: write/);
 assert.ok(workflow.indexOf("Rehearse in-place update") < workflow.indexOf("Preserve tested rehearsal candidate"));
 assert.ok(workflow.indexOf("Rehearse in-place update") >= 0);
}
for(const name of ["android-apk", "android-preview", "android-upgrade-rehearsal"]){
 const workflow=fs.readFileSync(`.github/workflows/${name}.yml`,"utf8");
 assert.match(workflow,/bash scripts\/install-ci-android-ndk\.sh/);
}
assert.match(y,/verify-upgrade-candidate\.sh/);
assert.match(y,/reactivecircus\/android-emulator-runner@v2/);
assert.match(y,/disable-linux-hw-accel: false/);
assert.match(y,/chmod a\+rw \/dev\/kvm/);
assert.match(e,/adb shell pidof/);
assert.match(e,/pm list packages -U/);
assert.match(e,/adb logcat/);
assert.match(y,/verify-upgrade-on-emulator\.sh/);
assert.match(y,/actions\/upload-artifact@v4/);
assert.doesNotMatch(y,/gh release create|contents: write|secrets\.|--clobber/);
assert.match(g,/apksigner/);
assert.match(g,/OLD_SHA.*!=.*NEW_SHA/);
assert.match(g,/NEW_CODE.*!=.*CANDIDATE_CODE/);
assert.match(g,/exit 1/);
assert.match(e,/adb install -r "\$NEW"/);
assert.match(e,/adb install "\$OLD"/);
assert.match(e,/test "\$old_uid" = "\$new_uid"/);
assert.match(e,/versionCode=\$\{CANDIDATE_CODE:/);
assert.doesNotMatch(e,/adb uninstall|pm clear|rm -rf/);
assert.ok(e.indexOf(' seed\n') < e.indexOf('adb install -r'));
assert.ok(e.indexOf(' verify\n') > e.indexOf('adb install -r'));
console.log("SHALOM: ensayo Android sin publicar ni cambiar los datos reales.");

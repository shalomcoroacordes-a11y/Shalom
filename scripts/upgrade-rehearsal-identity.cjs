"use strict";
// The candidate bump is only in the disposable Actions checkout, never committed.
const fs=require("node:fs"),path=require("node:path");
const {APPS,compareVersion,manifestIdentity}=require("./release-base-guard.cjs");
function plan(stable,candidate){
 if(compareVersion(candidate.version,stable.version)<0||candidate.code<stable.code)throw Error("La candidata no puede retroceder.");
 const next=[...stable.version.split(".").map(Number)];
 next[2]++;
 const result={version:compareVersion(candidate.version,stable.version)>0?candidate.version:next.join("."),code:Math.max(candidate.code,stable.code+1)};
 if(!Number.isSafeInteger(result.code)||result.code>2100000000)throw Error("versionCode Android fuera del rango.");
 return result;
}
function prepare(app,report){
 if(!APPS[app])throw Error("Plataforma de ensayo desconocida.");
 const line=report.split(/\r?\n/).find(l=>l.startsWith(app+": "));
 const match=line?.match(/^(public|admin): ((?:android|admin)-v(\d+\.\d+\.\d+)) \(([a-f0-9]{40})\) -> (\d+\.\d+\.\d+) \/ ([0-9]+)$/);
 if(!match||match[2]!==APPS[app].prefix+match[3])throw Error("Reporte oficial de versión inválido.");
 const code=Number(match[6]),dir=APPS[app].dir,git=require("node:child_process").execFileSync;
 const env=process.env.GITHUB_ENV;
 const names={app:"app.json",pkg:"package.json",lock:"package-lock.json"};
 const load=fn=>Object.fromEntries(Object.entries(names).map(([k,n])=>[k,JSON.parse(fn(n))]));
 const stable=manifestIdentity(load(n=>git("git",["show",match[4]+":"+dir+"/"+n],{encoding:"utf8"})),app);
 const files=load(n=>fs.readFileSync(path.join(dir,n),"utf8"));
 const candidate=manifestIdentity(files,app);
 if(stable.version!==match[3]||candidate.version!==match[5]||candidate.code!==code)throw Error("La identidad local no coincide con la base verificada.");
 if(process.env.GITHUB_ACTIONS!=="true"||!env)throw Error("Solo se puede preparar la identidad en el ensayo de GitHub Actions.");
 const result=plan(stable,candidate);
 files.app.expo.version=files.pkg.version=files.lock.version=files.lock.packages[""].version=result.version;
 files.app.expo.android.versionCode=result.code;
 for(const [k,n] of Object.entries(names))fs.writeFileSync(path.join(dir,n),JSON.stringify(files[k],null,2)+"\n");
 fs.appendFileSync(env,[
  "BASELINE_TAG="+match[2],"BASELINE_VERSION="+stable.version,"BASELINE_CODE="+stable.code,
  "CANDIDATE_VERSION="+result.version,"CANDIDATE_CODE="+result.code,
  "BASELINE_ASSET="+APPS[app].file+stable.version+".apk"
 ].join("\n")+"\n");
 console.log(app+": "+stable.version+" / "+stable.code+" → ensayo "+result.version+" / "+result.code);
}
if(require.main===module){
 try{prepare(process.argv[2],fs.readFileSync(process.argv[3],"utf8"))}catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={plan};

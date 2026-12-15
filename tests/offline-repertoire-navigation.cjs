const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const handlers = {};
const scope = "https://example.org/Shalom/";
const offline = {cached:true};
let online = false;
vm.runInNewContext(fs.readFileSync("offline-sw.js","utf8"), {
  URL, self:{registration:{scope},location:new URL(scope),addEventListener:(name,fn)=>{handlers[name]=fn;}},
  fetch:async req=>{if(online)return req;throw Error("Offline");},
  caches:{open:async()=>({match:async href=>{assert.equal(href,scope+"offline.html");return offline;}})}
});
function request(path, mode="navigate", method="GET"){
  let response;
  handlers.fetch({request:{url:new URL(path,scope).href,mode,method},respondWith:r=>{response=r;}});
  return response;
}
(async()=>{
  assert.equal(await request("repertorios.html?id=test"),offline);
  assert.equal(await request("repertorios.html"),offline);
  assert.equal(request("admin.html"),undefined);
  assert.equal(request("../repertorios.html"),undefined);
  assert.equal(request("repertorios.html","cors"),undefined);
  assert.equal(request("repertorios.html","navigate","POST"),undefined);
  assert.equal(request("https://other.invalid/Shalom/repertorios.html"),undefined);
  online = true;
  assert.equal((await request("repertorios.html?id=a")).url,scope+"repertorios.html?id=a");
  console.log("Only offline public repertoire navigations fall back to the installed shell.");
})().catch(error=>{console.error(error);process.exitCode=1;});

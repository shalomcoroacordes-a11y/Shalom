"use strict";
const assert=require("node:assert/strict");
async function testAdminPlan(api,assert){
 const types=["songs","medleys","artist_featured_songs","contact_messages"],owner="owner",other="other",h=n=>n.repeat(64);
 const manifest=(scope="a",song="b",count=1)=>({owner,scope:h(scope),tables:Object.fromEntries(types.map(t=>[t,{digest:h(t==="songs"?song:"c"),count}]))});
 const before=manifest(),after=manifest("a","d");
 assert(api.plan(before,after,types,owner).download.join()==="songs","only changed table");
 assert(api.plan(before,manifest("e","d"),types,owner).download.length===4,"scope changed");
 assert(api.plan({...before,owner:other},after,types,owner).download.length===4,"foreign cache not reused");
 let fetched=[],reused=[],accesses=0;
 const result=await api.prepare({owner,types,previous:before,readManifest:async()=>after,fetchTable:async(t,o)=>{assert(o===owner);fetched.push(t);return [{id:"updated"}]},readSaved:async(t,o)=>{assert(o===owner);reused.push(t);return [{id:"existing"}]},assertAccess:async o=>{assert(o===owner);accesses++}});
 assert(fetched.join()==="songs"&&reused.length===3&&result.data.songs[0].id==="updated"&&accesses===7,"incremental and permission gates");
 let failed=false;try{await api.prepare({owner,types,previous:before,readManifest:async()=>after,fetchTable:async()=>[{id:"x"}],readSaved:async()=>[{id:"x"}],assertAccess:async()=>{throw Error("revoked")}})}catch(_){failed=true}assert(failed,"revocation");
 let checks=0;fetched=[];
 const retry=await api.prepare({owner,types,previous:before,readManifest:async()=>++checks===1?after:manifest("a","f"),fetchTable:async(t)=>{fetched.push(t);return [{id:"updated"}]},readSaved:async()=>[{id:"existing"}],assertAccess:async()=>{}});
 assert(checks===4&&retry.manifest.tables.songs.digest===h("f")&&fetched.length===2,"retry consistent window");
 failed=false;try{api.validateManifest({...before,owner:other},owner,types)}catch(_){failed=true}assert(failed,"foreign manifest rejected");
}
testAdminPlan(require("../src/admin-catalog-plan"),assert.ok).then(()=>console.log("Admin catalog plan: scope isolation, permission gates and stable manifest passed")).catch(e=>{console.error(e);process.exitCode=1;});

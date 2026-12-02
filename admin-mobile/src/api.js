"use strict";
const {BASE,KEY}=require("./config");
const {mainPayload,relations,ID_FIELDS}=require("./model");
const {readCatalogPages}=require("./catalog-pagination");
const {sourceRows}=require("./chords");
const positionPublication=require("./studio-position-publication");
const {rebindPositions}=require("./studio-codec");
function createApi(fetcher,auth){
 async function raw(path,method="GET",body,preference,owner){
  const s=await auth.requireFresh();
  if(owner!==undefined&&s.user_id!==owner)throw Error("La sesión cambió durante la solicitud");
  const options={method,headers:{apikey:KEY,Authorization:"Bearer "+s.access_token,Accept:"application/json",...(body!==undefined?{"Content-Type":"application/json"}:{}),...(preference?{Prefer:preference}:{})}};
  if(body!==undefined)options.body=JSON.stringify(body);
  const response=await fetcher(BASE+path,options);
  const t=await response.text();
  let result;try{result=t?JSON.parse(t):null;}catch(_){result=t;}
  if(!response.ok){
   const error=new Error(result?.message||result?.error||"Error de servidor ("+response.status+")");
   error.status=response.status;error.code=/CONFLICT/.test(error.message)?"CONFLICT":result?.code;throw error;
  }
  return result;
 }
 const quote=value=>encodeURIComponent(String(value));
 async function list(table,owner){
  // Pin every page to the same account, even if the token is refreshed.
  const session=await auth.requireFresh();
  const expectedOwner=owner===undefined?session.user_id:owner;
  if(expectedOwner!==undefined&&session.user_id!==expectedOwner)throw Error("La sesión cambió durante la descarga");
  return readCatalogPages(table,({order,limit,offset})=>
   raw("/rest/v1/"+quote(table)+"?select=*&order="+quote(order)+"&limit="+limit+"&offset="+offset,"GET",undefined,undefined,expectedOwner));
 }
 async function find(table,id,owner){
  const column=ID_FIELDS[table]||"id";
  const rows=await raw("/rest/v1/"+quote(table)+"?select=*&"+column+"=eq."+quote(id)+"&limit=1","GET",undefined,undefined,owner);
  return rows[0]||null;
 }
 async function publish(table,record,expected,owner){
  const id=record[ID_FIELDS[table]||"id"];
  if(!id)throw Error("Falta identificador de publicación");
  if(table==="artists"){
   return raw("/rest/v1/rpc/admin_publish_artist","POST",{
    p_artist:mainPayload(table,record),p_featured:record.featured_song_ids||[],p_expected:expected||null
   },undefined,owner);
  }
  if(table==="songs"){
   const r=relations(record);
   const body={
    p_song:{...mainPayload(table,record)},
    p_artists:r.song_artists,p_categories:r.song_categories,p_albums:r.album_songs,
    p_links:r.song_links,p_capos:r.song_capo_versions,
    p_expected:expected||null
   };
   if(record._musical_version!=null){
    const v=record._musical_version;
    if(expected||!v.parent_song_id||v.parent_song_id===id||!v.parent_revision||typeof v.label!=="string"||!v.label.trim()||v.label.length>80||!owner)throw Error("Borrador de versión musical inválido.");
    const {p_expected,...payload}=body;
    let confirmed;
    try{
     confirmed=await raw("/rest/v1/rpc/admin_publish_musical_version","POST",{...payload,p_parent_id:v.parent_song_id,p_parent_revision:v.parent_revision,p_label:v.label.trim()},undefined,owner);
    }catch(error){
     if(["PGRST202","42883"].includes(error.code))throw Error("El servidor aún no admite la publicación atómica de versiones. Tu borrador sigue guardado.");
     throw error;
    }
    if(confirmed?.id!==id||confirmed.parent_song_id!==v.parent_song_id||!confirmed.relation_id||!confirmed.updated_at)throw Error("No se confirmó la publicación completa. Conserva el borrador y comprueba el catálogo antes de reintentar.");
    return confirmed;
   }
   if(!expected)return raw("/rest/v1/rpc/admin_publish_song","POST",body,undefined,owner);
   const previous=await find("songs",id,owner);
   if(!previous||previous.updated_at!==expected)throw positionPublication.conflict();
   const rows=await raw("/rest/v1/song_studio_arrangements?select=song_id,song_revision,updated_at,arrangement&song_id=eq."+quote(id)+"&limit=1","GET",undefined,undefined,owner);
   if(!Array.isArray(rows)||rows.length>1)throw Error("No se pudo comprobar el acompañamiento. Conservamos tu borrador.");
   const payload=positionPublication.prepare(body,previous,rows[0],sourceRows,rebindPositions);
   try{
    const confirmed=await raw("/rest/v1/rpc/admin_publish_song_with_studio_positions","POST",payload,undefined,owner);
    if(confirmed?.id!==id||!confirmed.updated_at||confirmed.updated_at===expected)throw Error("El servidor no confirmó la nueva revisión.");
    return confirmed;
   }catch(error){throw positionPublication.explain(error);}
  }
  const previous=await find(table,id,owner);
  const payload=mainPayload(table,record);
  if(previous){
   // COMPARACIÓN ATÓMICA: solo cambiar si la versión de servidor no cambió.
   if(!expected||previous.updated_at!==expected){
    const error=new Error("CONFLICT: alguien actualizó el registro. Revisa sus cambios.");
    error.code="CONFLICT";throw error;
   }
   payload.updated_at=new Date().toISOString();
   const column=ID_FIELDS[table]||"id";
   const path="/rest/v1/"+quote(table)+"?"+column+"=eq."+quote(id)+"&updated_at=eq."+quote(expected)+"&select=*";
   const updated=await raw(path,"PATCH",payload,"return=representation",owner);
   if(!Array.isArray(updated)||updated.length!==1){
    const error=new Error("CONFLICT: el servidor cambió antes de guardar. No se sobrescribió.");
    error.code="CONFLICT";throw error;
   }
   return updated[0];
  }
  if(expected){
   const error=new Error("CONFLICT: el registro se eliminó del servidor.");
   error.code="CONFLICT";throw error;
  }
  const created=await raw("/rest/v1/"+quote(table)+"?select=*","POST",[payload],"return=representation",owner);
  if(!Array.isArray(created)||created.length!==1)throw Error("El servidor no confirmó la creación.");
  return created[0];
 }
 async function remove(table,id,owner){
  if(table==="songs")return recoveryRpc("admin_delete_song_complete",{p_song_id:id},owner);
  const column=ID_FIELDS[table]||"id";
  return raw("/rest/v1/"+quote(table)+"?"+column+"=eq."+quote(id),"DELETE",undefined,"return=representation",owner);
 }
 async function catalogManifest(owner){return raw("/rest/v1/rpc/shalom_admin_catalog_manifest","POST",{},undefined,owner);}
 async function myAccess(owner){return raw("/rest/v1/rpc/admin_my_access","POST",{},undefined,owner);}
 async function redeem(){return raw("/rest/v1/rpc/admin_redeem_invite","POST",{});}
 async function roles(owner){
  const [roles,grants]=await Promise.all([list("admin_roles",owner),list("admin_role_permissions",owner)]);
  return roles.map(role=>({...role,permissions:grants.filter(p=>p.role_id===role.id).map(p=>p.permission)}));
 }
 async function createRole(role,owner){return raw("/rest/v1/rpc/admin_create_role","POST",{p_name:role.name,p_description:role.description||"",p_permissions:role.permissions},undefined,owner);}
 async function changeRole(role,owner){return raw("/rest/v1/rpc/admin_update_role","POST",{p_id:role.id,p_name:role.name,p_description:role.description||"",p_permissions:role.permissions},undefined,owner);}
 async function assignUserRoles(userId,roleIds,owner){return raw("/rest/v1/rpc/admin_assign_user_roles","POST",{p_user_id:userId,p_role_ids:roleIds},undefined,owner);}
 async function setPermissionOverride(userId,permission,allowed,owner){
  return raw("/rest/v1/rpc/admin_set_permission_override","POST",{p_user_id:userId,p_permission:permission,p_allowed:allowed},undefined,owner);
 }
 async function invite(email,roles,owner){
  return raw("/rest/v1/rpc/admin_invite_user","POST",{p_email:email,p_role_ids:roles},undefined,owner);
 }
 async function recoveryRpc(name,body,owner){
  try{
   const confirmed=await raw("/rest/v1/rpc/"+name,"POST",body,undefined,owner);
   if(confirmed!==true)throw Error("El servidor no confirmó la operación de recuperación.");
   return true;
  }catch(error){
   if(error.code==="PGRST202"||error.code==="42883")throw Error("La protección completa de cantos aún no está instalada. No se realizó la operación.");
   throw error;
  }
 }
 async function restoreSong(trashId,owner){return recoveryRpc("admin_restore_song_complete",{p_trash_id:trashId},owner);}
 async function blockUser(id,reason,owner){return raw("/rest/v1/rpc/admin_block_user","POST",{p_user_id:id,p_reason:reason||""},undefined,owner);}
 async function unblockUser(id,owner){return raw("/rest/v1/rpc/admin_unblock_user","POST",{p_user_id:id},undefined,owner);}
 return{raw,list,find,publish,remove,myAccess,catalogManifest,redeem,roles,createRole,changeRole,assignUserRoles,setPermissionOverride,invite,restoreSong,blockUser,unblockUser};
}
module.exports={createApi};

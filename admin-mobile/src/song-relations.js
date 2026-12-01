"use strict";
const KINDS=[["version","Versión musical"],["related","Canto relacionado"],["contains_fragment","Contiene fragmento"]];
const validId=id=>typeof id==="string"&&/^[a-zA-Z0-9_-]{1,128}$/.test(id);
const quote=encodeURIComponent;
function describeRelation(row,id){
 const kind=row.relation_kind??"version",forward=String(row.parent_song_id)===String(id);
 return kind==="contains_fragment"?(forward?"Contiene un fragmento de este canto":"Este canto contiene un fragmento de"):KINDS.find(([key])=>key===kind)?.[1]||"Relación no reconocida";
}
function createSongRelations(api){
 async function read(owner,id){
  if(!validId(id)||!owner)throw Error("Canto o sesión inválidos.");
  const query=column=>api.raw("/rest/v1/song_versions?select=*&"+column+"=eq."+quote(id)+"&order=id.asc&limit=201","GET",undefined,undefined,owner);
  const probe=api.raw("/rest/v1/song_versions?select=relation_kind&limit=1","GET",undefined,undefined,owner).then(()=>true,error=>{
   if(["42703","PGRST204"].includes(error.code))return false;
   throw error;
  });
  const [parents,children,typed]=await Promise.all([query("parent_song_id"),query("version_song_id"),probe]);
  if(![parents,children].every(rows=>Array.isArray(rows)&&rows.length<=200&&rows.every(row=>validId(row.id)&&validId(row.parent_song_id)&&validId(row.version_song_id))))throw Error("No se pudo cargar la lista completa de relaciones.");
  return {typed,rows:[...new Map([...parents,...children].map(row=>[row.id,row])).values()]};
 }
 async function add(owner,id,target,kind,label,notes){
  if(!validId(id)||!validId(target)||id===target||!KINDS.some(([key])=>key===kind))throw Error("Relación inválida.");
  const state=await read(owner,id);
  if(!state.typed&&kind!=="version")throw Error("El servidor aún no admite este tipo de relación.");
  if(state.rows.some(row=>[row.parent_song_id,row.version_song_id].includes(target)))throw Error("Ya existe una relación entre estos cantos.");
  const body={parent_song_id:id,version_song_id:target,label:String(label||"").trim().slice(0,80)||(kind==="version"?"Versión alternativa":null),notes:String(notes||"").trim().slice(0,500)||null,sort_order:state.rows.length,...(state.typed?{relation_kind:kind}:{})};
  const rows=await api.raw("/rest/v1/song_versions?select=*","POST",[body],"return=representation",owner);
  if(!Array.isArray(rows)||rows.length!==1||rows[0].parent_song_id!==id||rows[0].version_song_id!==target||(rows[0].relation_kind??"version")!==kind)throw Error("El servidor no confirmó la relación. Actualiza antes de reintentar.");
  return rows[0];
 }
 async function remove(owner,id,relationId){
  if(!validId(relationId))throw Error("Relación inválida.");
  const state=await read(owner,id),row=state.rows.find(item=>item.id===relationId);
  if(!row)throw Error("La relación ya no existe.");
  const result=await api.raw("/rest/v1/song_versions?id=eq."+quote(row.id)+"&parent_song_id=eq."+quote(row.parent_song_id)+"&version_song_id=eq."+quote(row.version_song_id),"DELETE",undefined,"return=representation",owner);
  if(!Array.isArray(result)||result.length!==1||result[0].id!==row.id)throw Error("No se confirmó la eliminación de la relación.");
 }
 return {read,add,remove};
}
module.exports={KINDS,describeRelation,createSongRelations};

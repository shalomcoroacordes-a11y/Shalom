"use strict";
// A server cursor is not the local file generation or the device clock.
const {compare}=require("./catalog-delta-core");
const STUDIO_TABLE="song_studio_arrangements";
const CURSOR_TABLE="__catalog_sync";
function validateCursor(data,cursor){
 if(cursor==null)return null;
 if(!cursor||typeof cursor.epoch!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(cursor.epoch)||compare(cursor.revision,"0")<0||!Array.isArray(data?.[STUDIO_TABLE]))throw Error("Revisión de catálogo inválida");
 const ids=new Set();
 for(const row of data[STUDIO_TABLE]){
  if(!row||typeof row.song_id!=="string"||!row.song_id||ids.has(row.song_id))throw Error("Registro Studio inválido");
  ids.add(row.song_id);
 }
 return {epoch:cursor.epoch,revision:cursor.revision};
}
module.exports=Object.freeze({STUDIO_TABLE,CURSOR_TABLE,validateCursor});

// Release configuration stays untouched. Only the isolated build uses this identity.
module.exports=({config})=>config.android?.package==="com.shalomcoroacordes.cancionero.preview"
 ?{...config,version:"0.5.0",scheme:"shalompruebas",android:{...config.android,versionCode:59}}
 :config;

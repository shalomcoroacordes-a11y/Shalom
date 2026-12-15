module.exports=({config})=>config.android?.package==="com.shalomcoroacordes.admin.preview"
 ?{...config,version:"0.2.0",android:{...config.android,versionCode:15}}
 :config;

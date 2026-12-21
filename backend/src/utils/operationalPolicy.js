"use strict";
const {httpError}=require("./account");

// Developer-only tools are opt-in and never available in production.
function developerToolsEnabled(env=process.env){
  return env.NODE_ENV!=="production" && env.CRM_DEV_TOOLS_ENABLED==="true";
}
function assertOperationalMode(mode,env=process.env){
  if(mode!=="live"&&!developerToolsEnabled(env))
    throw httpError(403,"Campaign pengujian hanya tersedia pada environment developer.");
}
function requireDeveloperTools(_req,_res,next){
  if(!developerToolsEnabled())return next(httpError(403,"Tindakan ini hanya tersedia pada environment developer."));
  next();
}
module.exports={developerToolsEnabled,assertOperationalMode,requireDeveloperTools};

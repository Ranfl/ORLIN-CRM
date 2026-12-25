const express = require('express');
const Service = require('../models/Service');
const { listPublicServices } = require('../services/publicCatalog.service');
const router = express.Router();

// No authentication: only the explicitly projected active catalog is public.
// The existing global API rate limit, CORS and no-store policy still apply.
router.get('/services', async (_req, res, next) => {
  try {
    const services = await listPublicServices(Service);
    res.set('Cache-Control', 'no-store');
    return res.status(200).json({ success: true, data: { services } });
  } catch (error) {
    return next(error);
  }
});

router.get('/services/featured', async (_req,res,next) => {
  try {
    const {listFeaturedServices}=require('../services/publicCatalog.service');
    const services=await listFeaturedServices(require('../config/database'));
    res.set('Cache-Control','no-store');
    return res.json({success:true,data:{services}});
  } catch(error) { return next(error); }
});

// Unguessable, immutable public marketing image. No customer/session data.
router.get('/campaign-images/:key',async(req,res,next)=>{
  try{
    if(!/^[a-f0-9]{48}$/.test(req.params.key))return res.sendStatus(404);
    const row=await require('../models/Campaign').unscoped().findOne({where:{emailImageKey:req.params.key},attributes:["emailImageData"],logging:false});
    if(!row?.emailImageData)return res.sendStatus(404);
    res.set({"Content-Type":"image/jpeg","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"cross-origin","Cache-Control":"public, max-age=604800, immutable"});
    return res.send(row.emailImageData);
  }catch(e){next(e);}
});
module.exports = router;

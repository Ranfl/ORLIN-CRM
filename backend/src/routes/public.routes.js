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

module.exports = router;

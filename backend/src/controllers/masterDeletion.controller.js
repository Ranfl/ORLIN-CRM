const { removeMasterPermanently } = require("../services/masterDeletion.service");
const makeHandler = (kind, label) => async (req, res, next) => {
  try {
    // Existing router authenticate/authorize middleware is mandatory.
    if (req.user?.role !== "owner") {
      return res.status(403).json({ success: false, message: "Access forbidden" });
    }
    const data = await removeMasterPermanently({
      kind, id: req.validatedId, actorUserId: req.user.id,
    });
    return res.status(200).json({
      success: true, message: label + " berhasil dihapus permanen.", data,
    });
  } catch (error) {
    if ([400, 401, 404, 409, 503].includes(error.status) && error.code) {
      return res.status(error.status).json({ success: false, message: error.message, code: error.code });
    }
    return next(error);
  }
};
module.exports = {
  deleteCustomerPermanently: makeHandler("customer", "Pelanggan"),
  deleteServicePermanently: makeHandler("service", "Layanan"),
};

const { buildDashboardSummary } = require("../services/dashboard.service");
const { dateOnly } = require("../utils/businessDate");
const getDashboardSummary = async (req, res, next) => {
  try {
    const referenceDate =
      req.query.referenceDate === undefined
        ? null
        : dateOnly(req.query.referenceDate);
    const data = await buildDashboardSummary({
      userId: req.user.id,
      requestedReferenceDate: referenceDate,
    });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};
module.exports = { getDashboardSummary };

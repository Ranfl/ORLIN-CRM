const { serviceBody, id } = require("../utils/coreValidation");
const validateService = (req, res, next) => {
  try {
    req.validatedBody = serviceBody(req.body);
    return next();
  } catch (err) {
    return next(err);
  }
};
const validateServiceId = (req, res, next) => {
  try {
    req.validatedId = id(req.params.id);
    return next();
  } catch (err) {
    return next(err);
  }
};
module.exports = { validateService, validateServiceId };

const { customerBody, id } = require("../utils/coreValidation");
const validateCustomer = (req, res, next) => {
  try {
    req.validatedBody = customerBody(req.body);
    return next();
  } catch (err) {
    return next(err);
  }
};
const validateCustomerId = (req, res, next) => {
  try {
    req.validatedId = id(req.params.id);
    return next();
  } catch (err) {
    return next(err);
  }
};
module.exports = { validateCustomer, validateCustomerId };

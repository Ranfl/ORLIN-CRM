const {
  transactionBody,
  cancellationBody,
  id,
} = require("../utils/coreValidation");
const validateTransaction = (req, res, next) => {
  try {
    req.validatedBody = transactionBody(req.body, req.method === "PUT");
    return next();
  } catch (err) {
    return next(err);
  }
};
const validateTransactionId = (req, res, next) => {
  try {
    req.validatedId = id(req.params.id);
    return next();
  } catch (err) {
    return next(err);
  }
};
const validateCancellation = (req, res, next) => {
  try {
    req.validatedBody = cancellationBody(req.body);
    return next();
  } catch (err) {
    return next(err);
  }
};
module.exports = {
  validateTransaction,
  validateTransactionId,
  validateCancellation,
};

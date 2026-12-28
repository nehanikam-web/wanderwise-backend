const { validationResult } = require('express-validator');
const { ApiError } = require('../utils/http');

/** Runs express-validator rules and reports the first problem. */
module.exports = (rules) => [
  ...rules,
  (req, _res, next) => {
    const result = validationResult(req);
    if (result.isEmpty()) return next();
    const errors = result.array();
    next(new ApiError(400, errors[0].msg, errors));
  },
];

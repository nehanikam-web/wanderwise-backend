const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models');
const { ApiError, asyncHandler } = require('../utils/http');

const protect = asyncHandler(async (req, _res, next) => {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!token) throw new ApiError(401, 'Please log in to continue.');

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw new ApiError(401, 'Your session has expired. Please log in again.');
  }

  const user = await User.findById(payload.id);
  if (!user || user.tokenVersion !== payload.v) throw new ApiError(401, 'Your session is no longer valid.');
  if (!user.isActive) throw new ApiError(403, 'This account has been deactivated.');
  req.user = user;
  next();
});

/** Role is read from the database, never from the token or request body. */
const adminOnly = (req, _res, next) =>
  req.user?.role === 'admin' ? next() : next(new ApiError(403, 'Administrator access required.'));

module.exports = { protect, adminOnly };

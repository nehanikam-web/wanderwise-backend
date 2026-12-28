const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User, Notification } = require('../models');
const email = require('../services/emailService');
const { ApiError, asyncHandler } = require('../utils/http');

const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');
const newToken = () => crypto.randomBytes(32).toString('hex');

const sign = (user, remember) =>
  jwt.sign({ id: user._id, v: user.tokenVersion }, env.jwtSecret, { expiresIn: remember ? '30d' : '1d' });

async function sendVerification(user) {
  const token = newToken();
  user.verifyToken = hash(token);
  user.verifyExpires = Date.now() + 24 * 3600e3;
  await user.save();
  return email.send({
    to: user.email,
    subject: 'Verify your WanderWise email',
    title: `Welcome, ${user.name}`,
    lines: ['Confirm your email address. This link expires in 24 hours.'],
    button: { text: 'Verify email', url: `${env.clientUrl}/verify-email/${token}` },
  });
}

exports.register = asyncHandler(async (req, res) => {
  const { name, email: address, password } = req.body;
  if (await User.exists({ email: address })) throw new ApiError(409, 'An account with this email already exists.');
  const user = await User.create({ name, email: address, password });
  const { sent } = await sendVerification(user);
  await Notification.create({ user: user._id, title: 'Welcome to WanderWise', body: 'Start by saving a destination you love.', link: '/destinations' });
  const mustVerify = env.requireVerification;
  res.status(201).json({
    message: sent ? 'Account created. Check your inbox to verify your email.' : 'Account created, but the verification email could not be sent.',
    emailSent: sent,
    token: mustVerify ? null : sign(user),
    user: mustVerify ? null : user.toPublic(),
  });
});

exports.login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+password');
  if (!user || !(await user.matches(req.body.password))) throw new ApiError(401, 'Incorrect email or password.');
  if (!user.isActive) throw new ApiError(403, 'This account has been deactivated.');
  if (env.requireVerification && !user.isVerified && user.role !== 'admin') throw new ApiError(403, 'Please verify your email before logging in.');
  res.json({ token: sign(user, req.body.remember), user: user.toPublic() });
});

exports.me = (req, res) => res.json({ user: req.user.toPublic() });

exports.verifyEmail = asyncHandler(async (req, res) => {
  const user = await User.findOne({ verifyToken: hash(req.params.token), verifyExpires: { $gt: Date.now() } });
  if (!user) throw new ApiError(400, 'This verification link is invalid or has expired.');
  user.isVerified = true;
  user.verifyToken = user.verifyExpires = undefined;
  await user.save();
  res.json({ message: 'Your email has been verified.' });
});

// Public (so that unverified users can request a new link). The reply does not reveal whether an account exists.
exports.resendVerification = asyncHandler(async (req, res) => {
  if (!email.isConfigured()) throw new ApiError(503, 'Email service is not configured on the server.');
  const user = await User.findOne({ email: req.body.email, isVerified: false });
  if (user) await sendVerification(user);
  res.json({ message: 'If that account needs verification, a new link has been sent.' });
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  if (!email.isConfigured() && env.isProd) throw new ApiError(503, 'Email service is not configured on the server.');
  const user = await User.findOne({ email: req.body.email });
  if (user) {
    const token = newToken();
    user.resetToken = hash(token);
    user.resetExpires = Date.now() + 15 * 60e3;
    await user.save();
    await email.send({
      to: user.email,
      subject: 'Reset your WanderWise password',
      title: 'Password reset',
      lines: ['This link expires in 15 minutes. Ignore this email if you did not ask for it.'],
      button: { text: 'Choose a new password', url: `${env.clientUrl}/reset-password/${token}` },
    });
  }
  if (!email.isConfigured()) {
    return res.status(503).json({ message: 'Email is not configured. In development, the reset link is printed in the backend terminal.' });
  }
  res.json({ message: 'If an account exists for that email, a reset link has been sent.' });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ resetToken: hash(req.params.token), resetExpires: { $gt: Date.now() } });
  if (!user) throw new ApiError(400, 'This reset link is invalid or has expired.');
  user.password = req.body.password;
  user.resetToken = user.resetExpires = undefined;
  user.tokenVersion += 1;
  await user.save();
  res.json({ message: 'Password updated. You can now log in.' });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.matches(req.body.currentPassword))) throw new ApiError(400, 'Current password is incorrect.');
  user.password = req.body.password;
  user.tokenVersion += 1;
  await user.save();
  res.json({ message: 'Password changed.', token: sign(user) });
});

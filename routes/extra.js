import { Router } from 'express';
import { body, param } from 'express-validator';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { User, Review } from '../models/index.js';
import { auth, validate, wrap } from '../middleware/index.js';
import { sendMail, mailReady } from '../mail.js';

const router = Router();
const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');
const id = [param('id').isMongoId(), validate];

router.get('/wishlist', auth, wrap(async (req, res) => res.json((await User.findById(req.userId))?.wishlist || [])));
router.post('/wishlist/:id', auth, id, wrap(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(401).json({ message: 'Please sign in again' });
  const has = user.wishlist.some((x) => x.equals(req.params.id));
  has ? user.wishlist.pull(req.params.id) : user.wishlist.push(req.params.id);
  await user.save();
  res.json(user.wishlist);
}));

router.get('/destinations/:id/reviews', id, wrap(async (req, res) =>
  res.json(await Review.find({ destination: req.params.id }).populate('user', 'name').sort('-createdAt'))));
router.post('/destinations/:id/reviews', auth, id,
  body('rating').isInt({ min: 1, max: 5 }).toInt(), body('comment').isString().trim().isLength({ min: 3, max: 500 }), validate,
  wrap(async (req, res) => {
    try {
      const { rating, comment } = req.body;
      res.status(201).json(await Review.create({ user: req.userId, destination: req.params.id, rating, comment }));
    } catch (e) {
      if (e.code !== 11000) throw e;
      res.status(409).json({ message: 'You have already reviewed this place' });
    }
  }));

router.post('/auth/forgot', body('email').isEmail().toLowerCase(), validate, wrap(async (req, res) => {
  if (!mailReady()) return res.status(503).json({ message: 'Email is not configured' });
  const token = crypto.randomBytes(32).toString('hex');
  const user = await User.findOneAndUpdate({ email: req.body.email },
    { resetHash: hash(token), resetExpires: Date.now() + 15 * 60 * 1000 });
  if (user) sendMail(user.email, 'Reset your password',
    `Open this link within 15 minutes:\n${process.env.CLIENT_URL || 'http://localhost:5173'}/login?reset=${token}`);
  res.json({ message: 'If that email is registered, a reset link is on its way' });
}));
router.post('/auth/reset', body('token').isString().isLength({ min: 64, max: 64 }), body('password').isString().isLength({ min: 8, max: 72 }), validate,
  wrap(async (req, res) => {
    const user = await User.findOneAndUpdate(
      { resetHash: hash(req.body.token), resetExpires: { $gt: Date.now() } },
      { password: await bcrypt.hash(req.body.password, 12), $unset: { resetHash: 1, resetExpires: 1 } });
    if (!user) return res.status(400).json({ message: 'This reset link is invalid or expired' });
    res.json({ message: 'Password changed. Sign in now.' });
  }));

export default router;

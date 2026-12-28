import { Router } from 'express';
import { body, param } from 'express-validator';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Admin, User, Booking, TravelPackage } from '../models/index.js';
import { validate, wrap } from '../middleware/index.js';

const router = Router();

router.post('/login', body('email').isEmail().toLowerCase(), body('password').isString().notEmpty(), validate,
  wrap(async (req, res) => {
    const admin = await Admin.findOne({ email: req.body.email }).select('+password');
    if (!admin || !(await bcrypt.compare(req.body.password, admin.password)))
      return res.status(401).json({ message: 'Incorrect email or password' });
    res.json({ token: jwt.sign({ id: admin._id, role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '8h' }) });
  }));

router.use((req, res, next) => {
  try {
    const { role } = jwt.verify(req.headers.authorization?.split(' ')[1], process.env.JWT_SECRET);
    if (role === 'admin') return next();
    res.status(403).json({ message: 'Admin access only' });
  } catch {
    res.status(401).json({ message: 'Please sign in again' });
  }
});

router.get('/overview', wrap(async (req, res) => {
  const [users, bookings, revenue, recent, packages] = await Promise.all([
    User.countDocuments(),
    Booking.countDocuments(),
    Booking.aggregate([{ $match: { status: 'confirmed' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
    Booking.find().sort('-createdAt').limit(10).populate('user', 'name').populate('package', 'title'),
    TravelPackage.find().sort('title'),
  ]);
  res.json({ users, bookings, revenue: revenue[0]?.total || 0, recent, packages });
}));

router.patch('/bookings/:id', param('id').isMongoId(), validate, wrap(async (req, res) => {
  await Booking.findByIdAndUpdate(req.params.id, { status: 'confirmed' });
  res.json({ message: 'Confirmed' });
}));

router.post('/packages',
  body(['title', 'place']).isString().trim().notEmpty(),
  body(['days', 'price']).isInt({ min: 1 }).toInt(),
  body('summary').optional().isString().trim(),
  validate,
  wrap(async (req, res) => {
    const { title, place, days, price, summary } = req.body;
    res.status(201).json(await TravelPackage.create({ title, place, days, price, summary }));
  }));

router.delete('/packages/:id', param('id').isMongoId(), validate, wrap(async (req, res) => {
  if (await Booking.exists({ package: req.params.id }))
    return res.status(409).json({ message: 'This package has bookings, so it cannot be deleted' });
  await TravelPackage.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
}));

export default router;

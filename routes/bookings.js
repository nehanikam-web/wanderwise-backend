import { Router } from 'express';
import { body } from 'express-validator';
import crypto from 'node:crypto';
import { Booking, TravelPackage } from '../models/index.js';
import { auth, validate, wrap } from '../middleware/index.js';


const router = Router();
router.use(auth);

router.get('/', wrap(async (req, res) => {
  res.json(await Booking.find({ user: req.userId }).populate('package').sort('-createdAt'));
}));

router.post('/',
  body('packageId').isMongoId(),
  body('travellers').isInt({ min: 1, max: 10 }).toInt(),
  body('travelDate').isISO8601().custom((d) => new Date(d) > new Date()).withMessage('choose a future date'),
  validate,
  wrap(async (req, res) => {
    const pkg = await TravelPackage.findById(req.body.packageId);
    if (!pkg) return res.status(404).json({ message: 'Package not found' });

    const amount = pkg.price * req.body.travellers; // never trust a client amount
    const reference = 'WW-' + crypto.randomBytes(5).toString('hex').toUpperCase();
    const booking = await Booking.create({
      user: req.userId, package: pkg._id, reference, amount,
      travelDate: req.body.travelDate, travellers: req.body.travellers,
    });
    res.status(201).json({ reference: booking.reference });
  }));

export default router;

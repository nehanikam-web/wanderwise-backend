import { Router } from 'express';
import { body, param } from 'express-validator';
import { Trip } from '../models/index.js';
import { auth, validate, wrap } from '../middleware/index.js';

const router = Router();
router.use(auth);
const rules = [
  body('destination').isMongoId(),
  body('start').isISO8601(),
  body('end').isISO8601().custom((end, { req }) => new Date(end) >= new Date(req.body.start)).withMessage('must be on or after the start date'),
  body('companions').optional().isString().isLength({ max: 200 }),
  body('notes').optional().isString().isLength({ max: 2000 }),
  body('expense').optional().isFloat({ min: 0 }).toFloat(),
  body('stops').optional().isArray({ max: 100 }),
];
const fields = ({ destination, start, end, companions, notes, expense, stops }) => ({ destination, start, end, companions, notes, expense, stops });
const id = param('id').isMongoId();

router.get('/', wrap(async (req, res) => res.json(await Trip.find({ user: req.userId }).populate('destination', 'name').sort('start'))));
router.post('/', rules, validate, wrap(async (req, res) => res.status(201).json(await Trip.create({ ...fields(req.body), user: req.userId }))));
router.put('/:id', id, rules, validate, wrap(async (req, res) => {
  const trip = await Trip.findOneAndUpdate({ _id: req.params.id, user: req.userId }, fields(req.body), { new: true, runValidators: true });
  trip ? res.json(trip) : res.status(404).json({ message: 'Trip not found' });
}));
router.delete('/:id', id, validate, wrap(async (req, res) => {
  await Trip.deleteOne({ _id: req.params.id, user: req.userId });
  res.json({ message: 'Trip deleted' });
}));
export default router;

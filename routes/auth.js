import { Router } from 'express';
import { body } from 'express-validator';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';
import { validate, wrap } from '../middleware/index.js';

import { sendMail } from '../mail.js';

const router = Router();
const rules = [body('email').isEmail().toLowerCase(), body('password').isString().isLength({ min: 8, max: 72 })];
const session = (user) => ({
  name: user.name,
  token: jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1d' }),
});

router.post('/register', rules, body('name').isString().trim().notEmpty(), validate, wrap(async (req, res) => {
  const { name, email, password } = req.body;
  if (await User.exists({ email })) return res.status(409).json({ message: 'Email already registered' });
  const user = await User.create({ name, email, password: await bcrypt.hash(password, 12) });
  sendMail(user.email, 'Welcome to WanderWise', `Hi ${user.name}, your account is ready.`);
  res.status(201).json(session(user));
}));

router.post('/login', rules, validate, wrap(async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+password');
  if (!user || !(await bcrypt.compare(req.body.password, user.password)))
    return res.status(401).json({ message: 'Incorrect email or password' });
  res.json(session(user));
}));

export default router;

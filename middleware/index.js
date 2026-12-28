import jwt from 'jsonwebtoken';
import { validationResult } from 'express-validator';

export const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

export function validate(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();
  const e = errors.array()[0];
  res.status(400).json({ message: `${e.path}: ${e.msg}` });
}

export function auth(req, res, next) {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    req.userId = jwt.verify(token, process.env.JWT_SECRET).id;
    next();
  } catch {
    res.status(401).json({ message: 'Please sign in again' });
  }
}

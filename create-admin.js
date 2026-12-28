import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Admin } from './models/index.js';

const { MONGO_URI, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 10)
  throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (10+ characters) in .env');
await mongoose.connect(MONGO_URI);
await Admin.updateOne({ email: ADMIN_EMAIL.toLowerCase() },
  { password: await bcrypt.hash(ADMIN_PASSWORD, 12) }, { upsert: true });
console.log('Admin ready');
await mongoose.disconnect();

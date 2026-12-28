// Creates (or promotes) the first administrator from values in .env. Nothing is hardcoded.
const mongoose = require('mongoose');
const env = require('../config/env');
const connectDB = require('../config/db');
const { User } = require('../models');

(async () => {
  const { ADMIN_NAME = 'Admin', ADMIN_LOGIN_EMAIL: email, ADMIN_LOGIN_PASSWORD: password } = process.env;
  if (!email || !password || password.length < 10) {
    console.error('Set ADMIN_LOGIN_EMAIL and ADMIN_LOGIN_PASSWORD (10+ characters) in backend/.env first.');
    process.exit(1);
  }
  env.assert();
  await connectDB();
  const user = (await User.findOne({ email: email.toLowerCase() })) || new User({ name: ADMIN_NAME, email });
  user.set({ role: 'admin', isActive: true, isVerified: true, password });
  await user.save();
  console.log(`Admin ready: ${user.email}. You can now remove ADMIN_LOGIN_PASSWORD from .env.`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});

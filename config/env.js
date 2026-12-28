require('dotenv').config();
const e = process.env;

const env = {
  port: Number(e.PORT) || 5000,
  isProd: e.NODE_ENV === 'production',
  mongoUri: e.MONGO_URI,
  jwtSecret: e.JWT_SECRET,
  clientUrl: e.CLIENT_URL || 'http://localhost:5173',
  adminUrl: e.ADMIN_URL || 'http://localhost:5174',
  smtp: { host: e.SMTP_HOST, port: Number(e.SMTP_PORT) || 587, user: e.SMTP_USER, pass: e.SMTP_PASS },
  mailFrom: e.MAIL_FROM || e.SMTP_USER,
  adminEmail: e.ADMIN_EMAIL,
  requireVerification: e.REQUIRE_EMAIL_VERIFICATION === 'true',
  cloudinary: { cloud_name: e.CLOUDINARY_CLOUD_NAME, api_key: e.CLOUDINARY_API_KEY, api_secret: e.CLOUDINARY_API_SECRET },
};

env.assert = () => {
  if (!env.mongoUri) throw new Error('MONGO_URI is missing. Copy .env.example to .env and fill it in.');
  if (!env.jwtSecret || env.jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters.');
};

module.exports = env;

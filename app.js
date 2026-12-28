const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const env = require('./config/env');
const sanitize = require('./middleware/sanitize');
const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: [env.clientUrl, env.adminUrl] }));
app.use(express.json({ limit: '200kb' }));
app.use(mongoSanitize());
app.use(sanitize);
if (!env.isProd) app.use(morgan('dev'));
app.use('/api', rateLimit({ windowMs: 15 * 60e3, limit: 1500, standardHeaders: true, legacyHeaders: false }));

app.locals.cascade = require('./services/cascade');
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.use('/api', async (_req, _res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error(`DB connect failed: ${err.message}`);
    next(err);
  }
});
app.use('/api', require('./routes'));
app.use(notFound);
app.use(errorHandler);

module.exports = app;

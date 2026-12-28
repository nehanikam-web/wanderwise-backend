const mongoose = require('mongoose');
const env = require('./env');

mongoose.set('strictQuery', true);

let connecting = null;

module.exports = function connectDB() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!connecting) {
    connecting = mongoose
      .connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 })
      .then(() => console.log(`MongoDB connected: ${mongoose.connection.name}`))
      .catch((err) => {
        connecting = null;
        throw err;
      });
  }
  return connecting;
};
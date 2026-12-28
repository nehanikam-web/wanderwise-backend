const { Schema, model } = require('mongoose');

module.exports = model(
  'Newsletter',
  new Schema({ email: { type: String, required: true, unique: true, lowercase: true } }, { timestamps: true })
);

const { Schema, model } = require('mongoose');

module.exports = model(
  'Setting',
  new Schema({
    key: { type: String, default: 'site', unique: true },
    announcement: { type: String, default: '' },
    supportEmail: { type: String, default: '' },
    supportPhone: { type: String, default: '' },
    bookingsEnabled: { type: Boolean, default: true },
  })
);

const { Schema, model } = require('mongoose');

module.exports = model(
  'ContactMessage',
  new Schema(
    {
      name: { type: String, required: true },
      email: { type: String, required: true },
      subject: { type: String, required: true },
      message: { type: String, required: true, maxlength: 3000 },
      emailSent: { type: Boolean, default: false },
      isRead: { type: Boolean, default: false },
    },
    { timestamps: true }
  )
);

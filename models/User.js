const { Schema, model } = require('mongoose');
const bcrypt = require('bcryptjs');

const schema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    phone: String,
    city: String,
    bio: { type: String, maxlength: 300 },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    isActive: { type: Boolean, default: true },
    isVerified: { type: Boolean, default: false },
    preferences: { emailUpdates: { type: Boolean, default: true } },
    wishlist: [
      {
        _id: false,
        kind: { type: String, enum: ['destination', 'hotel', 'restaurant', 'attraction'] },
        item: Schema.Types.ObjectId,
      },
    ],
    tokenVersion: { type: Number, default: 0 }, // bumping it logs out old sessions
    verifyToken: { type: String, select: false },
    verifyExpires: { type: Date, select: false },
    resetToken: { type: String, select: false },
    resetExpires: { type: Date, select: false },
  },
  { timestamps: true }
);

schema.pre('save', async function () {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password, 12);
});
schema.methods.matches = function (plain) {
  return bcrypt.compare(plain, this.password);
};
schema.methods.toPublic = function () {
  const { _id, name, email, phone, city, bio, role, isActive, isVerified, preferences, createdAt } = this;
  return { _id, name, email, phone, city, bio, role, isActive, isVerified, preferences, createdAt };
};

module.exports = model('User', schema);

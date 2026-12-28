const { Schema, model } = require('mongoose');

const schema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: ['destination', 'hotel', 'restaurant', 'attraction'], required: true },
    item: { type: Schema.Types.ObjectId, required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, maxlength: 1000 },
    isHidden: { type: Boolean, default: false },
  },
  { timestamps: true }
);
schema.index({ user: 1, item: 1 }, { unique: true });
module.exports = model('Review', schema);

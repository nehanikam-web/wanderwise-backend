const { Schema, model } = require('mongoose');
const { placeFields, finishPlaceSchema } = require('./placeFields');

const schema = new Schema(
  {
    ...placeFields,
    destination: { type: Schema.Types.ObjectId, ref: 'Destination', index: true },
    type: { type: String, default: 'Hotel' },
    stars: { type: Number, min: 1, max: 5, default: 3 },
    amenities: [String],
    phone: String,
    email: String,
  },
  { timestamps: true }
);
finishPlaceSchema(schema);
module.exports = model('Hotel', schema);

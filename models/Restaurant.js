const { Schema, model } = require('mongoose');
const { placeFields, finishPlaceSchema } = require('./placeFields');

const schema = new Schema(
  {
    ...placeFields,
    destination: { type: Schema.Types.ObjectId, ref: 'Destination', index: true },
    cuisines: [String],
    vegetarian: { type: Boolean, default: false },
    openingHours: String,
    phone: String,
  },
  { timestamps: true }
);
finishPlaceSchema(schema);
module.exports = model('Restaurant', schema);

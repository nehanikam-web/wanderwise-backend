const { Schema, model } = require('mongoose');
const { placeFields, finishPlaceSchema } = require('./placeFields');

const schema = new Schema(
  {
    ...placeFields,
    categories: [{ type: String, index: true }],
    bestTime: String,
    thingsToDo: [String],
    travelInfo: [String],
    tips: [String],
    shopping: [String],
  },
  { timestamps: true }
);
finishPlaceSchema(schema);
module.exports = model('Destination', schema);

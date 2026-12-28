const { Schema, model } = require('mongoose');

const schema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, maxlength: 120 },
    destination: { type: Schema.Types.ObjectId, ref: 'Destination', required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    travellers: { type: Number, default: 1, min: 1, max: 30 },
    preferences: [String],
    budget: { type: String, default: 'Comfort' },
    days: [
      {
        _id: false,
        date: Date,
        attractions: [{ type: Schema.Types.ObjectId, ref: 'Attraction' }],
        notes: { type: String, maxlength: 1000 },
      },
    ],
    notes: { type: String, maxlength: 2000 },
  },
  { timestamps: true }
);
module.exports = model('Trip', schema);

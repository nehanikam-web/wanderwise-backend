const { Schema, model } = require('mongoose');
const { slugify } = require('../utils/http');
const { imageSchema } = require('./placeFields');

const schema = new Schema(
  {
    name: { type: String, required: true, maxlength: 160 }, // article title
    slug: { type: String, unique: true },
    category: { type: String, default: 'Guides', index: true },
    shortDescription: { type: String, maxlength: 300 },
    content: { type: String, required: true },
    images: [imageSchema],
    views: { type: Number, default: 0 },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);
schema.pre('validate', function () {
  if (!this.slug && this.name) this.slug = slugify(this.name);
});
module.exports = model('Blog', schema);

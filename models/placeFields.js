const { slugify } = require('../utils/http');

const imageSchema = {
  url: { type: String, required: true },
  publicId: String, // set for Cloudinary uploads
  credit: String, // link to source / licence page
};

/** Fields shared by destinations, hotels, restaurants and attractions. */
const placeFields = {
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, unique: true, index: true },
  city: { type: String, required: true, trim: true },
  state: { type: String, required: true, trim: true, index: true },
  address: String,
  shortDescription: { type: String, maxlength: 240 },
  description: { type: String, maxlength: 5000 },
  images: [imageSchema],
  price: { type: Number, default: 0, min: 0, index: true },
  rating: { type: Number, default: 0, min: 0, max: 5 },
  ratingCount: { type: Number, default: 0 },
  sampleRating: { type: Number, default: 0, min: 0, max: 5 },
  location: { lat: Number, lng: Number },
  views: { type: Number, default: 0 },
  isSample: { type: Boolean, default: false },
};

function finishPlaceSchema(schema) {
  schema.index({ name: 'text', city: 'text', state: 'text', description: 'text' });
  schema.index({ rating: -1 });
  schema.index({ views: -1 });
  schema.pre('validate', function () {
    if (!this.slug && this.name) this.slug = `${slugify(this.name)}-${slugify(this.city || '')}`;
    if (this.isNew && !this.ratingCount) this.rating = this.sampleRating;
  });
}

module.exports = { placeFields, finishPlaceSchema, imageSchema };

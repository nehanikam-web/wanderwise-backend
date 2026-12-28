// One list/get/create/update/delete implementation shared by all content modules.
const mongoose = require('mongoose');
const images = require('../services/imageService');
const { ApiError, asyncHandler, escapeRegex, pageParams } = require('../utils/http');

const csv = (v) => String(v).split(',').map((s) => s.trim()).filter(Boolean);
const byIdOrSlug = (v) => (mongoose.isValidObjectId(v) ? { _id: v } : { slug: String(v) });

const SORTS = {
  popular: { views: -1, rating: -1 },
  rating: { rating: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  newest: { createdAt: -1 },
  name: { name: 1 },
};

function buildFilter(query) {
  const filter = {};
  const q = typeof query.search === 'string' && query.search.trim();
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = ['name', 'city', 'state', 'shortDescription', 'cuisines', 'categories', 'type', 'category'].map((f) => ({ [f]: rx }));
  }
  if (query.state) filter.state = String(query.state);
  if (query.city) filter.city = String(query.city);
  if (query.category) filter.$and = [{ $or: [{ categories: { $in: csv(query.category) } }, { category: { $in: csv(query.category) } }] }];
  if (query.type) filter.type = { $in: csv(query.type) };
  if (query.cuisine) filter.cuisines = { $in: csv(query.cuisine) };
  if (query.amenity) filter.amenities = { $all: csv(query.amenity) };
  if (query.stars) filter.stars = { $in: csv(query.stars).map(Number).filter(Boolean) };
  if (query.vegetarian === 'true') filter.vegetarian = true;
  if (Number(query.minRating)) filter.rating = { $gte: Number(query.minRating) };
  const min = Number(query.minPrice);
  const max = Number(query.maxPrice);
  if (min || max) filter.price = { ...(min && { $gte: min }), ...(max && { $lte: max }) };
  if (query.destination && mongoose.isValidObjectId(query.destination)) filter.destination = query.destination;
  return filter;
}

// Fields a client may never set directly.
const stripProtected = ({ _id, views, ratingCount, rating, createdAt, updatedAt, ...rest }) => rest;

module.exports = function crudFactory(Model) {
  const hasDestination = Boolean(Model.schema.path('destination'));
  const populate = (q) => (hasDestination ? q.populate('destination', 'name slug') : q);

  return {
    list: asyncHandler(async (req, res) => {
      const { page, limit, skip } = pageParams(req.query);
      const filter = buildFilter(req.query);
      const sort = { ...(SORTS[req.query.sort] || SORTS.popular), _id: 1 };
      const [items, total] = await Promise.all([
        populate(Model.find(filter).sort(sort).skip(skip).limit(limit)),
        Model.countDocuments(filter),
      ]);
      res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
    }),

    facets: asyncHandler(async (_req, res) => {
      const fields = ['state', 'city', 'categories', 'category', 'type', 'cuisines', 'amenities'].filter((f) => Model.schema.path(f));
      const values = await Promise.all(fields.map((f) => Model.distinct(f)));
      res.json(Object.fromEntries(fields.map((f, i) => [f, values[i].filter(Boolean).sort()])));
    }),

    get: asyncHandler(async (req, res) => {
      const item = await populate(Model.findOneAndUpdate(byIdOrSlug(req.params.id), { $inc: { views: 1 } }, { returnDocument: 'after', timestamps: false }));
      if (!item) throw new ApiError(404, 'Not found.');
      res.json(item);
    }),

    create: asyncHandler(async (req, res) => {
      const data = stripProtected(req.body);
      if (!data.destination) delete data.destination;
      const item = await Model.create(data);
      res.status(201).json(item);
    }),

    update: asyncHandler(async (req, res) => {
      const item = await Model.findById(req.params.id);
      if (!item) throw new ApiError(404, 'Not found.');
      const before = item.images.map((i) => i.publicId);
      const data = stripProtected(req.body);
      if (data.destination === '') data.destination = null;
      delete data.slug;
      item.set(data);
      if (!item.ratingCount && data.sampleRating !== undefined) item.rating = item.sampleRating;
      await item.save();
      const kept = new Set(item.images.map((i) => i.publicId));
      await images.destroy(before.filter((id) => id && !kept.has(id)));
      res.json(item);
    }),

    remove: asyncHandler(async (req, res) => {
      const item = await Model.findByIdAndDelete(req.params.id);
      if (!item) throw new ApiError(404, 'Not found.');
      await images.destroy(item.images.map((i) => i.publicId));
      if (req.app.locals.cascade) await req.app.locals.cascade(Model.modelName, item._id);
      res.json({ message: 'Deleted.' });
    }),
  };
};

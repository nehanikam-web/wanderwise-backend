const mongoose = require('mongoose');
const { Review, placeModels } = require('../models');
const { ApiError, asyncHandler, pageParams } = require('../utils/http');

/** Real reviews replace the sample rating; with none, the sample rating returns. */
async function refreshRating(kind, itemId) {
  const Model = placeModels[kind];
  const [stats] = await Review.aggregate([
    { $match: { item: new mongoose.Types.ObjectId(String(itemId)), isHidden: false } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const doc = await Model.findById(itemId);
  if (!doc) return;
  doc.ratingCount = stats?.count || 0;
  doc.rating = stats ? Math.round(stats.avg * 10) / 10 : doc.sampleRating;
  await doc.save();
}

exports.forItem = asyncHandler(async (req, res) =>
  res.json(await Review.find({ item: req.params.itemId, isHidden: false }).sort({ createdAt: -1 }).limit(50).populate('user', 'name'))
);

exports.create = asyncHandler(async (req, res) => {
  const { kind, item, rating, comment } = req.body;
  if (!(await placeModels[kind].exists({ _id: item }))) throw new ApiError(404, 'Place not found.');
  if (await Review.exists({ user: req.user._id, item })) throw new ApiError(409, 'You have already reviewed this place. Edit it from your dashboard.');
  const review = await Review.create({ user: req.user._id, kind, item, rating, comment });
  await refreshRating(kind, item);
  res.status(201).json(review);
});

exports.mine = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
  for (const r of reviews) r.place = await placeModels[r.kind].findById(r.item).select('name slug city').lean();
  res.json(reviews);
});

exports.update = asyncHandler(async (req, res) => {
  const review = await Review.findOne({ _id: req.params.id, user: req.user._id });
  if (!review) throw new ApiError(404, 'Review not found.');
  review.set({ rating: req.body.rating, comment: req.body.comment });
  await review.save();
  await refreshRating(review.kind, review.item);
  res.json(review);
});

exports.remove = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'admin' ? { _id: req.params.id } : { _id: req.params.id, user: req.user._id };
  const review = await Review.findOneAndDelete(filter);
  if (!review) throw new ApiError(404, 'Review not found.');
  await refreshRating(review.kind, review.item);
  res.json({ message: 'Review deleted.' });
});

exports.adminList = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const [items, total] = await Promise.all([
    Review.find().sort({ createdAt: -1 }).skip(skip).limit(limit).populate('user', 'name email').lean(),
    Review.countDocuments(),
  ]);
  for (const r of items) r.place = await placeModels[r.kind].findById(r.item).select('name').lean();
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
});

exports.setHidden = asyncHandler(async (req, res) => {
  const review = await Review.findByIdAndUpdate(req.params.id, { isHidden: Boolean(req.body.isHidden) }, { returnDocument: 'after' });
  if (!review) throw new ApiError(404, 'Review not found.');
  await refreshRating(review.kind, review.item);
  res.json(review);
});

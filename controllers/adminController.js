const M = require('../models');
const images = require('../services/imageService');
const email = require('../services/emailService');
const { ApiError, asyncHandler, pageParams, escapeRegex } = require('../utils/http');

const monthly = async (Model, extra = {}) => {
  const since = new Date();
  since.setMonth(since.getMonth() - 5, 1);
  since.setHours(0, 0, 0, 0);
  const rows = await Model.aggregate([
    { $match: { createdAt: { $gte: since } } },
    { $group: { _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } }, count: { $sum: 1 }, ...extra } },
  ]);
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(since.getFullYear(), since.getMonth() + i, 1);
    const row = rows.find((r) => r._id.y === d.getFullYear() && r._id.m === d.getMonth() + 1);
    return { month: d.toLocaleString('en', { month: 'short' }), count: row?.count || 0, value: row?.value || 0 };
  });
};

exports.stats = asyncHandler(async (_req, res) => {
  const [users, destinations, hotels, restaurants, attractions, trips, bookings, reviews, unreadMessages] = await Promise.all([
    M.User.countDocuments({ role: 'user' }),
    M.Destination.countDocuments(),
    M.Hotel.countDocuments(),
    M.Restaurant.countDocuments(),
    M.Attraction.countDocuments(),
    M.Trip.countDocuments(),
    M.Booking.countDocuments(),
    M.Review.countDocuments(),
    M.ContactMessage.countDocuments({ isRead: false }),
  ]);
  const [userGrowth, bookingTrend, mostViewed, recentUsers, recentBookings, recentTrips, recentReviews, bookingStatus] = await Promise.all([
    monthly(M.User),
    monthly(M.Booking, { value: { $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, '$total', 0] } } }),
    M.Destination.find().sort({ views: -1 }).limit(6).select('name views images'),
    M.User.find({ role: 'user' }).sort({ createdAt: -1 }).limit(5).select('name email createdAt'),
    M.Booking.find().sort({ createdAt: -1 }).limit(5).populate('user', 'name').populate('hotel', 'name'),
    M.Trip.find().sort({ createdAt: -1 }).limit(5).populate('user', 'name'),
    M.Review.find().sort({ createdAt: -1 }).limit(5).populate('user', 'name'),
    M.Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);
  const activities = [
    ...recentUsers.map((u) => ({ at: u.createdAt, text: `${u.name} registered` })),
    ...recentBookings.map((b) => ({ at: b.createdAt, text: `${b.user?.name || 'A user'} requested ${b.hotel?.name || 'a hotel'}` })),
    ...recentTrips.map((t) => ({ at: t.createdAt, text: `${t.user?.name || 'A user'} planned “${t.title}”` })),
    ...recentReviews.map((r) => ({ at: r.createdAt, text: `${r.user?.name || 'A user'} left a ${r.rating}★ review` })),
  ].sort((a, b) => b.at - a.at).slice(0, 8);

  res.json({
    totals: { users, destinations, hotels, restaurants, attractions, trips, bookings, reviews, unreadMessages },
    userGrowth, bookingTrend, mostViewed, recentUsers, activities,
    bookingStatus: bookingStatus.map((s) => ({ name: s._id, value: s.count })),
    integrations: { email: email.isConfigured(), cloudinary: images.isConfigured() },
  });
});

exports.users = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const rx = req.query.search ? new RegExp(escapeRegex(req.query.search), 'i') : null;
  const filter = rx ? { $or: [{ name: rx }, { email: rx }] } : {};
  const [items, total] = await Promise.all([
    M.User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    M.User.countDocuments(filter),
  ]);
  res.json({ items: items.map((u) => u.toPublic()), total, page, pages: Math.ceil(total / limit) || 1 });
});

exports.userDetail = asyncHandler(async (req, res) => {
  const user = await M.User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found.');
  const [trips, bookings, reviews] = await Promise.all([M.Trip, M.Booking, M.Review].map((Model) => Model.countDocuments({ user: user._id })));
  res.json({ user: user.toPublic(), counts: { trips, bookings, reviews, wishlist: user.wishlist.length } });
});

exports.setUserActive = asyncHandler(async (req, res) => {
  if (String(req.user._id) === req.params.id) throw new ApiError(400, 'You cannot deactivate your own account.');
  const user = await M.User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found.');
  if (user.role === 'admin') throw new ApiError(400, 'Admin accounts cannot be deactivated here.');
  user.isActive = Boolean(req.body.isActive);
  await user.save();
  res.json({ message: `Account ${user.isActive ? 'activated' : 'deactivated'}.` });
});

/** Generic list/delete for inbox-style collections. */
const simpleList = (Model) =>
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = pageParams(req.query);
    const [items, total] = await Promise.all([Model.find().sort({ createdAt: -1 }).skip(skip).limit(limit), Model.countDocuments()]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
  });
const simpleRemove = (Model) =>
  asyncHandler(async (req, res) => {
    if (!(await Model.findByIdAndDelete(req.params.id))) throw new ApiError(404, 'Not found.');
    res.json({ message: 'Deleted.' });
  });

exports.messages = simpleList(M.ContactMessage);
exports.removeMessage = simpleRemove(M.ContactMessage);
exports.markMessage = asyncHandler(async (req, res) => {
  await M.ContactMessage.findByIdAndUpdate(req.params.id, { isRead: Boolean(req.body.isRead) });
  res.json({ message: 'Updated.' });
});
exports.subscribers = simpleList(M.Newsletter);
exports.removeSubscriber = simpleRemove(M.Newsletter);

exports.saveSettings = asyncHandler(async (req, res) => {
  const { announcement = '', supportEmail = '', supportPhone = '', bookingsEnabled = true } = req.body;
  res.json(await M.Setting.findOneAndUpdate({ key: 'site' }, { announcement, supportEmail, supportPhone, bookingsEnabled }, { upsert: true, returnDocument: 'after' }));
});

exports.upload = asyncHandler(async (req, res) => {
  if (!req.files?.length) throw new ApiError(400, 'Choose at least one image.');
  res.status(201).json(await Promise.all(req.files.map((f) => images.uploadBuffer(f.buffer))));
});
exports.deleteUpload = asyncHandler(async (req, res) => {
  await images.destroy([req.body.publicId]);
  res.json({ message: 'Image removed.' });
});

const { User, Notification, Trip, Booking, Review, placeModels } = require('../models');
const { ApiError, asyncHandler } = require('../utils/http');

exports.updateProfile = asyncHandler(async (req, res) => {
  for (const key of ['name', 'phone', 'city', 'bio']) if (req.body[key] !== undefined) req.user[key] = req.body[key];
  if (req.body.preferences) req.user.preferences.emailUpdates = Boolean(req.body.preferences.emailUpdates);
  await req.user.save();
  res.json({ user: req.user.toPublic() });
});

exports.deleteAccount = asyncHandler(async (req, res) => {
  if (req.user.role === 'admin') throw new ApiError(400, 'Admin accounts cannot be deleted here.');
  const full = await User.findById(req.user._id).select('+password');
  if (!(await full.matches(req.body.password || ''))) throw new ApiError(400, 'Password is incorrect.');
  const user = req.user._id;
  await Promise.all([Trip.deleteMany({ user }), Booking.deleteMany({ user }), Review.deleteMany({ user }), Notification.deleteMany({ user })]);
  await full.deleteOne();
  res.json({ message: 'Account deleted.' });
});

async function loadWishlist(entries) {
  const groups = await Promise.all(
    Object.entries(placeModels).map(async ([kind, Model]) => {
      const ids = entries.filter((e) => e.kind === kind).map((e) => e.item);
      const docs = ids.length ? await Model.find({ _id: { $in: ids } }) : [];
      return docs.map((d) => ({ kind, item: d }));
    })
  );
  return groups.flat();
}

exports.getWishlist = asyncHandler(async (req, res) => res.json(await loadWishlist(req.user.wishlist)));

exports.toggleWishlist = asyncHandler(async (req, res) => {
  const { kind, item } = req.body;
  if (!(await placeModels[kind].exists({ _id: item }))) throw new ApiError(404, 'That place no longer exists.');
  const had = req.user.wishlist.some((w) => String(w.item) === item);
  await User.updateOne({ _id: req.user._id }, had ? { $pull: { wishlist: { item } } } : { $addToSet: { wishlist: { kind, item } } });
  res.json({ saved: !had });
});

exports.wishlistIds = (req, res) => res.json(req.user.wishlist.map((w) => String(w.item)));

exports.summary = asyncHandler(async (req, res) => {
  const user = req.user._id;
  const [trips, bookings, reviews, unread, recentTrips] = await Promise.all([
    Trip.countDocuments({ user }),
    Booking.countDocuments({ user }),
    Review.countDocuments({ user }),
    Notification.countDocuments({ user, isRead: false }),
    Trip.find({ user }).sort({ createdAt: -1 }).limit(3).populate('destination', 'name slug images'),
  ]);
  res.json({ trips, bookings, reviews, unread, wishlist: req.user.wishlist.length, recentTrips });
});

exports.notifications = asyncHandler(async (req, res) =>
  res.json(await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50))
);
exports.readNotification = asyncHandler(async (req, res) => {
  await Notification.updateOne({ _id: req.params.id, user: req.user._id }, { isRead: true });
  res.json({ message: 'ok' });
});
exports.readAllNotifications = asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.user._id }, { isRead: true });
  res.json({ message: 'ok' });
});

const { Booking, Hotel, Notification, Setting } = require('../models');
const email = require('../services/emailService');
const env = require('../config/env');
const { ApiError, asyncHandler, pageParams } = require('../utils/http');

async function notify(booking, user, hotel) {
  const confirmed = booking.status === 'confirmed';
  const title = confirmed ? 'Booking confirmed' : booking.status === 'cancelled' ? 'Booking cancelled' : 'Booking request received';
  await Notification.create({ user: user._id, title, body: hotel.name, link: '/dashboard/bookings' });
  return email.send({
    to: user.email,
    subject: `${title}: ${hotel.name}`,
    title,
    lines: [
      `${hotel.name}, ${hotel.city}`,
      `${booking.checkIn.toDateString()} to ${booking.checkOut.toDateString()} · ${booking.rooms} room(s) · ${booking.guests} guest(s)`,
      `Estimated total: Rs. ${booking.total.toLocaleString('en-IN')}. No payment has been taken.`,
      'This is a demonstration platform, not a real hotel reservation.',
    ],
    button: { text: 'My bookings', url: `${env.clientUrl}/dashboard/bookings` },
  });
}

exports.create = asyncHandler(async (req, res) => {
  const settings = await Setting.findOne({ key: 'site' });
  if (settings && !settings.bookingsEnabled) throw new ApiError(403, 'Bookings are paused at the moment.');
  const hotel = await Hotel.findById(req.body.hotel);
  if (!hotel) throw new ApiError(404, 'Hotel not found.');
  const checkIn = new Date(req.body.checkIn);
  const checkOut = new Date(req.body.checkOut);
  const nights = Math.round((checkOut - checkIn) / 86400e3);
  if (nights < 1 || nights > 30) throw new ApiError(400, 'Check-out must be 1 to 30 nights after check-in.');
  if (checkIn < new Date(new Date().toISOString().slice(0, 10))) throw new ApiError(400, 'Check-in cannot be in the past.');
  const rooms = Number(req.body.rooms) || 1;
  const booking = await Booking.create({
    user: req.user._id, hotel: hotel._id, checkIn, checkOut, rooms,
    guests: req.body.guests,
    total: hotel.price * nights * rooms, // always calculated on the server
  });
  const { sent } = await notify(booking, req.user, hotel);
  res.status(201).json({ booking, emailSent: sent });
});

exports.mine = asyncHandler(async (req, res) =>
  res.json(await Booking.find({ user: req.user._id }).sort({ createdAt: -1 }).populate('hotel', 'name slug city images price'))
);

exports.cancel = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ _id: req.params.id, user: req.user._id }).populate('hotel', 'name city');
  if (!booking) throw new ApiError(404, 'Booking not found.');
  if (booking.status === 'cancelled') throw new ApiError(400, 'This booking is already cancelled.');
  booking.status = 'cancelled';
  await booking.save();
  const { sent } = await notify(booking, req.user, booking.hotel);
  res.json({ booking, emailSent: sent });
});

exports.adminList = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const filter = ['pending', 'confirmed', 'cancelled'].includes(req.query.status) ? { status: req.query.status } : {};
  const [items, total] = await Promise.all([
    Booking.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('user', 'name email').populate('hotel', 'name city'),
    Booking.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
});

exports.setStatus = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id).populate('user').populate('hotel', 'name city');
  if (!booking || !booking.user || !booking.hotel) throw new ApiError(404, 'Booking not found.');
  booking.status = req.body.status;
  await booking.save();
  const { sent } = await notify(booking, booking.user, booking.hotel);
  res.json({ message: `Booking ${booking.status}.${sent ? ' Email sent.' : ' Email was not sent.'}`, emailSent: sent });
});

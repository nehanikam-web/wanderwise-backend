const { Trip, Destination, Notification } = require('../models');
const email = require('../services/emailService');
const env = require('../config/env');
const { ApiError, asyncHandler } = require('../utils/http');

const withRefs = (q) => q.populate('destination', 'name slug images city state').populate('days.attractions', 'name slug type');

async function readBody(body) {
  const { title, destination, startDate, endDate, travellers, preferences, budget, days, notes } = body;
  const start = new Date(startDate);
  const end = new Date(endDate);
  const length = Math.round((end - start) / 86400e3) + 1;
  if (length < 1 || length > 30) throw new ApiError(400, 'A trip must be between 1 and 30 days, ending on or after its start date.');
  const place = await Destination.findById(destination);
  if (!place) throw new ApiError(404, 'Destination not found.');
  return {
    place,
    data: {
      title: title || `${place.name} getaway`,
      destination, startDate: start, endDate: end, travellers, preferences, budget, notes,
      days: Array.from({ length }, (_, i) => ({
        date: new Date(start.getTime() + i * 86400e3),
        attractions: days?.[i]?.attractions || [],
        notes: days?.[i]?.notes || '',
      })),
    },
  };
}

exports.list = asyncHandler(async (req, res) => res.json(await withRefs(Trip.find({ user: req.user._id }).sort({ startDate: 1 }))));

// Every lookup is scoped to the owner, so one user can never touch another's trip.
exports.get = asyncHandler(async (req, res) => {
  const trip = await withRefs(Trip.findOne({ _id: req.params.id, user: req.user._id }));
  if (!trip) throw new ApiError(404, 'Trip not found.');
  res.json(trip);
});

exports.create = asyncHandler(async (req, res) => {
  const { data, place } = await readBody(req.body);
  const trip = await Trip.create({ ...data, user: req.user._id });
  await Notification.create({ user: req.user._id, title: 'Trip saved', body: `${trip.title} is in your itinerary list.`, link: '/dashboard/trips' });
  let emailSent = false;
  if (req.user.preferences.emailUpdates) {
    ({ sent: emailSent } = await email.send({
      to: req.user.email,
      subject: `Your trip to ${place.name}`,
      title: trip.title,
      lines: [`${trip.startDate.toDateString()} to ${trip.endDate.toDateString()}, ${trip.travellers} traveller(s).`],
      button: { text: 'View trip', url: `${env.clientUrl}/dashboard/trips` },
    }));
  }
  res.status(201).json({ trip, emailSent });
});

exports.update = asyncHandler(async (req, res) => {
  const { data } = await readBody(req.body);
  const trip = await Trip.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, data, { returnDocument: 'after', runValidators: true });
  if (!trip) throw new ApiError(404, 'Trip not found.');
  res.json({ trip });
});

exports.remove = asyncHandler(async (req, res) => {
  const trip = await Trip.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!trip) throw new ApiError(404, 'Trip not found.');
  res.json({ message: 'Trip deleted.' });
});

const { ContactMessage, Newsletter, Setting, placeModels } = require('../models');
const email = require('../services/emailService');
const external = require('../services/externalService');
const env = require('../config/env');
const { ApiError, asyncHandler } = require('../utils/http');

exports.contact = asyncHandler(async (req, res) => {
  const { name, email: from, subject, message } = req.body;
  const saved = await ContactMessage.create({ name, email: from, subject, message });
  const { sent } = await email.send({
    to: env.adminEmail,
    replyTo: from,
    subject: `[Contact] ${subject}`,
    title: `Message from ${name}`,
    lines: [from, message],
  });
  saved.emailSent = sent;
  await saved.save();
  res.status(201).json({
    emailSent: sent,
    message: sent ? 'Your message has been emailed to our team.' : 'Your message was saved for our team, but the email notification could not be sent.',
  });
});

exports.subscribe = asyncHandler(async (req, res) => {
  const address = req.body.email.toLowerCase();
  if (await Newsletter.exists({ email: address })) return res.json({ message: 'You are already subscribed.' });
  await Newsletter.create({ email: address });
  res.status(201).json({ message: 'Subscribed. Welcome aboard!' });
});

const coords = (q) => {
  const lat = Number(q.lat);
  const lng = Number(q.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new ApiError(400, 'Valid lat and lng are required.');
  return [lat, lng];
};

exports.nearby = asyncHandler(async (req, res) => res.json(await external.nearby(String(req.query.type), ...coords(req.query))));
exports.weather = asyncHandler(async (req, res) => res.json(await external.weather(...coords(req.query))));

exports.mapPoints = asyncHandler(async (_req, res) => {
  const groups = await Promise.all(
    Object.entries(placeModels).map(async ([kind, Model]) => {
      const docs = await Model.find({ 'location.lat': { $ne: null } }).select('name slug city state location isSample').lean();
      return docs.map((d) => ({ id: d._id, type: kind, name: d.name, slug: d.slug, city: d.city, state: d.state, lat: d.location.lat, lng: d.location.lng, isSample: d.isSample }));
    })
  );
  res.json(groups.flat());
});

exports.settings = asyncHandler(async (_req, res) => res.json((await Setting.findOne({ key: 'site' })) || {}));

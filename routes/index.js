const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { body, param } = require('express-validator');
const validate = require('../middleware/validate');
const { protect, adminOnly } = require('../middleware/auth');
const upload = require('../middleware/upload');
const M = require('../models');
const crud = require('../controllers/crudFactory');
const auth = require('../controllers/authController');
const user = require('../controllers/userController');
const trip = require('../controllers/tripController');
const booking = require('../controllers/bookingController');
const review = require('../controllers/reviewController');
const pub = require('../controllers/publicController');
const admin = require('../controllers/adminController');

const limiter = (max) => rateLimit({ windowMs: 15 * 60e3, limit: max, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many requests. Please try again later.' } });
const strict = limiter(30);
const forms = limiter(20);

const email = body('email').isEmail().withMessage('Enter a valid email address.').bail().toLowerCase();
const password = body('password').isString().isLength({ min: 8, max: 72 }).withMessage('Password must be 8–72 characters.')
  .matches(/(?=.*[A-Za-z])(?=.*\d)/).withMessage('Password needs at least one letter and one number.');
const required = (field, label, max = 200) => body(field).isString().trim().notEmpty().withMessage(`${label} is required.`).isLength({ max }).withMessage(`${label} is too long.`);
const mongoId = (field) => body(field).isMongoId().withMessage(`A valid ${field} is required.`);
const idParam = validate([param('id').isMongoId().withMessage('Invalid id.')]);
const stars = body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be 1 to 5.');
const kind = body('kind').isIn(Object.keys(M.placeModels)).withMessage('Unknown place type.');

// ---- Auth ----
router.post('/auth/register', strict, validate([required('name', 'Name', 80), email, password]), auth.register);
router.post('/auth/login', strict, validate([email, body('password').isString().notEmpty().withMessage('Password is required.')]), auth.login);
router.post('/auth/forgot-password', strict, validate([email]), auth.forgotPassword);
router.post('/auth/reset-password/:token', strict, validate([password]), auth.resetPassword);
router.post('/auth/verify-email/:token', strict, auth.verifyEmail);
router.post('/auth/resend-verification', strict, validate([email]), auth.resendVerification);
router.get('/auth/me', protect, auth.me);
router.put('/auth/password', protect, validate([body('currentPassword').isString().notEmpty().withMessage('Current password is required.'), password]), auth.changePassword);

// ---- Public content (read) + admin content (write) ----
const content = { destinations: M.Destination, hotels: M.Hotel, restaurants: M.Restaurant, attractions: M.Attraction, blogs: M.Blog };
for (const [path, Model] of Object.entries(content)) {
  const c = crud(Model);
  router.get(`/${path}`, c.list);
  router.get(`/${path}/facets`, c.facets);
  router.get(`/${path}/:id`, c.get);
  router.post(`/admin/${path}`, protect, adminOnly, c.create);
  router.put(`/admin/${path}/:id`, protect, adminOnly, idParam, c.update);
  router.delete(`/admin/${path}/:id`, protect, adminOnly, idParam, c.remove);
}

router.get('/map-points', pub.mapPoints);
router.get('/nearby', limiter(100), pub.nearby);
router.get('/weather', limiter(100), pub.weather);
router.get('/settings', pub.settings);
router.post('/contact', forms, validate([required('name', 'Name', 80), email, required('subject', 'Subject', 150), required('message', 'Message', 3000)]), pub.contact);
router.post('/newsletter', forms, validate([email]), pub.subscribe);
router.get('/reviews/item/:itemId', validate([param('itemId').isMongoId()]), review.forItem);

// ---- Signed-in user ----
router.put('/users/profile', protect, validate([body('name').optional().trim().notEmpty().withMessage('Name cannot be empty.')]), user.updateProfile);
router.delete('/users/me', protect, user.deleteAccount);
router.get('/users/summary', protect, user.summary);
router.get('/users/wishlist', protect, user.getWishlist);
router.get('/users/wishlist/ids', protect, user.wishlistIds);
router.post('/users/wishlist', protect, validate([kind, mongoId('item')]), user.toggleWishlist);
router.get('/users/notifications', protect, user.notifications);
router.put('/users/notifications/read-all', protect, user.readAllNotifications);
router.put('/users/notifications/:id', protect, idParam, user.readNotification);

const tripRules = validate([
  mongoId('destination'),
  body('startDate').isISO8601().withMessage('Start date is required.'),
  body('endDate').isISO8601().withMessage('End date is required.'),
  body('travellers').isInt({ min: 1, max: 30 }).withMessage('Travellers must be 1 to 30.'),
]);
router.get('/trips', protect, trip.list);
router.get('/trips/:id', protect, idParam, trip.get);
router.post('/trips', protect, tripRules, trip.create);
router.put('/trips/:id', protect, idParam, tripRules, trip.update);
router.delete('/trips/:id', protect, idParam, trip.remove);

router.get('/bookings', protect, booking.mine);
router.post('/bookings', protect, validate([
  mongoId('hotel'),
  body('checkIn').isISO8601().withMessage('Check-in date is required.'),
  body('checkOut').isISO8601().withMessage('Check-out date is required.'),
  body('guests').isInt({ min: 1, max: 20 }).withMessage('Guests must be 1 to 20.'),
  body('rooms').isInt({ min: 1, max: 10 }).withMessage('Rooms must be 1 to 10.'),
]), booking.create);
router.put('/bookings/:id/cancel', protect, idParam, booking.cancel);

const reviewText = required('comment', 'Comment', 1000);
router.get('/reviews/mine', protect, review.mine);
router.post('/reviews', protect, validate([kind, mongoId('item'), stars, reviewText]), review.create);
router.put('/reviews/:id', protect, idParam, validate([stars, reviewText]), review.update);
router.delete('/reviews/:id', protect, idParam, review.remove);

// ---- Admin only ----
const a = require('express').Router();
a.use(protect, adminOnly);
a.get('/stats', admin.stats);
a.get('/users', admin.users);
a.get('/users/:id', idParam, admin.userDetail);
a.put('/users/:id/active', idParam, admin.setUserActive);
a.get('/bookings', booking.adminList);
a.put('/bookings/:id', idParam, validate([body('status').isIn(['pending', 'confirmed', 'cancelled']).withMessage('Invalid status.')]), booking.setStatus);
a.get('/reviews', review.adminList);
a.put('/reviews/:id', idParam, review.setHidden);
a.delete('/reviews/:id', idParam, review.remove);
a.get('/messages', admin.messages);
a.put('/messages/:id', idParam, admin.markMessage);
a.delete('/messages/:id', idParam, admin.removeMessage);
a.get('/subscribers', admin.subscribers);
a.delete('/subscribers/:id', idParam, admin.removeSubscriber);
a.put('/settings', admin.saveSettings);
a.post('/uploads', upload.array('images', 8), admin.upload);
a.delete('/uploads', admin.deleteUpload);
router.use('/admin', a);

module.exports = router;

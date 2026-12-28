const multer = require('multer');
const { ApiError } = require('../utils/http');

module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 8 },
  fileFilter: (_req, file, cb) =>
    /^image\/(jpe?g|png|webp|avif)$/.test(file.mimetype)
      ? cb(null, true)
      : cb(new ApiError(400, 'Only JPG, PNG, WEBP or AVIF images are allowed.')),
});

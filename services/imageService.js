const cloudinary = require('cloudinary').v2;
const env = require('../config/env');
const { ApiError } = require('../utils/http');

cloudinary.config(env.cloudinary);

const isConfigured = () => Object.values(env.cloudinary).every(Boolean);

function assertConfigured() {
  if (!isConfigured()) throw new ApiError(503, 'Cloudinary is not configured. Add the CLOUDINARY_* variables, or add images by URL.');
}

function uploadBuffer(buffer) {
  assertConfigured();
  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ folder: 'wanderwise', resource_type: 'image' }, (err, result) =>
        err ? reject(new ApiError(502, `Upload failed: ${err.message}`)) : resolve({ url: result.secure_url, publicId: result.public_id })
      )
      .end(buffer);
  });
}

async function destroy(publicIds = []) {
  if (!isConfigured()) return;
  await Promise.allSettled(publicIds.filter(Boolean).map((id) => cloudinary.uploader.destroy(id)));
}

module.exports = { isConfigured, uploadBuffer, destroy, cloudinary };

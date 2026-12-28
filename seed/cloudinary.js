// Copies all photos to Cloudinary and saves the new URLs. Safe to run again: finished photos are skipped.
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const env = require('../config/env');
const connectDB = require('../config/db');
const M = require('../models');
const { isConfigured, uploadBuffer, cloudinary } = require('../services/imageService');
const { wikiImages } = require('./images');

const UA = { 'User-Agent': 'WanderWise-portfolio-seed/1.0' };
const FOOD_JS = path.join(__dirname, '../../frontend/src/services/food.js');
const FOOD_JSON = path.join(__dirname, '../../frontend/src/services/foodPhotos.json');
const done = new Map();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const onCloud = (url) => url.includes('res.cloudinary.com');

async function get(url) {
  for (let attempt = 1; ; attempt += 1) {
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) });
    if (res.ok) return res;
    if (res.status !== 429 || attempt === 4) throw new Error(`HTTP ${res.status}`);
    await wait(5000 * attempt);
  }
}

async function upload(url) {
  if (!done.has(url)) {
    const buffer = Buffer.from(await (await get(url)).arrayBuffer());
    done.set(url, await uploadBuffer(buffer));
    await wait(1000);
  }
  return done.get(url);
}

(async () => {
  env.assert();
  if (!isConfigured()) throw new Error('Add the three CLOUDINARY_* values to backend/.env first.');
  cloudinary.config(env.cloudinary);
  await connectDB();
  let failed = 0;

  for (const Model of [M.Destination, M.Hotel, M.Restaurant, M.Attraction, M.Blog]) {
    for (const doc of await Model.find().lean()) {
      let images = doc.images || [];
      if (!images.length) images = await wikiImages(doc.name, 4);
      if (!images.length && doc.destination) images = (await M.Destination.findById(doc.destination).lean())?.images?.slice(0, 1) || [];
      const next = [];
      for (const image of images) {
        if (onCloud(image.url)) {
          next.push(image);
          continue;
        }
        try {
          // No publicId: a photo can be shared by several records, so deleting one must not remove it.
          next.push({ url: (await upload(image.url)).url, credit: image.credit });
        } catch (e) {
          failed += 1;
          next.push(image);
          console.log(`  failed: ${doc.name} (${e.message})`);
        }
      }
      await Model.updateOne({ _id: doc._id }, { images: next }, { timestamps: false });
      console.log(`${Model.modelName}: ${doc.name} (${next.length} photos)`);
    }
  }

  const photos = fs.existsSync(FOOD_JSON) ? JSON.parse(fs.readFileSync(FOOD_JSON, 'utf8')) : {};
  const food = JSON.parse(fs.readFileSync(FOOD_JS, 'utf8').split('export const FOOD = ')[1].trim().replace(/;$/, ''));
  for (const [name, article] of Object.values(food).flat()) {
    if (photos[article]) continue;
    try {
      const page = await (await get(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(article)}`)).json();
      if (!page.thumbnail) continue;
      photos[article] = (await upload(page.thumbnail.source)).url;
      fs.writeFileSync(FOOD_JSON, JSON.stringify(photos, null, 2));
      console.log(`Food: ${name}`);
    } catch (e) {
      failed += 1;
      console.log(`  failed: ${name} (${e.message})`);
    }
  }

  console.log(failed ? `Finished, ${failed} photos failed. Run it again to retry them.` : 'Finished.');
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});

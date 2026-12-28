// Loads demonstration data. Replaces content collections only; users, trips etc. are cleared with --reset.
const mongoose = require('mongoose');
const env = require('../config/env');
const connectDB = require('../config/db');
const M = require('../models');
const { destinations, blogs } = require('./data');
const { wikiImages } = require('./images');

const HOTEL_KINDS = [
  ['Grand Residency', 'Hotel', 4, 1.0, ['Free Wi-Fi', 'Restaurant', 'Parking', 'Room service']],
  ['Palm & Pine Resort', 'Resort', 5, 1.9, ['Free Wi-Fi', 'Pool', 'Spa', 'Restaurant', 'Parking']],
];
const FOODS = [
  ['The Spice Courtyard', ['North Indian', 'Mughlai'], false, 1200, 'Thali', '11:00 AM – 11:00 PM'],
  ['Green Leaf Kitchen', ['South Indian', 'Vegetarian'], true, 600, 'Masala dosa', '7:30 AM – 10:00 PM'],
];
const around = (d, i) => ({ lat: +(d.lat + Math.cos(i * 2.1) * 0.018).toFixed(5), lng: +(d.lng + Math.sin(i * 2.1) * 0.018).toFixed(5) });

(async () => {
  env.assert();
  await connectDB();
  const reset = process.argv.includes('--reset');
  const content = [M.Destination, M.Hotel, M.Restaurant, M.Attraction, M.Blog];
  const personal = [M.Trip, M.Booking, M.Review, M.Notification];
  if (!reset && (await M.Destination.countDocuments())) {
    console.log('Data already exists. Run "npm run seed -- --reset" to replace it (also clears trips, bookings and reviews).');
    return mongoose.disconnect();
  }
  await Promise.all([...content, ...(reset ? personal : [])].map((m) => m.deleteMany({})));
  if (reset) await M.User.updateMany({}, { wishlist: [] });
  await Promise.all(content.map((m) => m.init()));

  const hotelPics = await wikiImages('Resort', 6);
  const roomPics = await wikiImages('Hotel', 6);
  let n = 0;
  for (const d of destinations) {
    const pics = await wikiImages(d.wiki, 6);
    const base = { city: d.name, state: d.state, isSample: true };
    const dest = await M.Destination.create({
      ...base,
      name: d.name,
      shortDescription: d.description,
      description: `${d.description} ${d.name} suits travellers looking for ${d.categories.join(' and ').toLowerCase()} experiences. The usual favourite season is ${d.bestTime}.`,
      categories: d.categories,
      price: d.price,
      sampleRating: d.rating,
      bestTime: d.bestTime,
      location: { lat: d.lat, lng: d.lng },
      images: pics,
      views: Math.round(d.rating * 100 - 380),
      thingsToDo: [...d.attractions.map(([a]) => `Visit ${a}`), 'Try the local cuisine', 'Explore the local markets'],
      travelInfo: ['Carry a government photo ID for hotel check-in.', 'UPI is widely accepted, but keep some cash for small vendors.', 'National emergency number in India: 112.'],
      tips: [`Book stays early for ${d.bestTime}.`, 'Check the weather and local advisories before setting out.', 'Start sightseeing early to avoid queues.'],
      shopping: [`${d.name} main bazaar`, 'Local handicraft emporiums'],
    });

    for (const [i, [label, type, stars, factor, amenities]] of HOTEL_KINDS.entries()) {
      await M.Hotel.create({
        ...base,
        name: `${d.name} ${label}`,
        destination: dest._id,
        type, stars, amenities,
        price: Math.round((d.price * 0.3 * factor) / 100) * 100,
        sampleRating: +(4 + ((n + i) % 8) / 10).toFixed(1),
        address: `Sample address, ${d.name}, ${d.state}`,
        shortDescription: `A fictional ${type.toLowerCase()} in ${d.name}, included for demonstration.`,
        description: `${d.name} ${label} is a fictional sample property used to demonstrate search, booking and reviews. It is not a real business.`,
        location: around(d, i + 1),
        images: [hotelPics, roomPics].flatMap((p) => (p.length ? [p[(n + i) % p.length]] : [])),
        phone: '+91 00000 00000',
        email: 'stay@example.com',
      });
    }
    for (const [i, [label, cuisines, vegetarian, price, wiki, openingHours]] of FOODS.entries()) {
      await M.Restaurant.create({
        ...base,
        name: `${label}, ${d.name}`,
        destination: dest._id,
        cuisines, vegetarian, price, openingHours,
        sampleRating: +(4 + ((n + i + 3) % 8) / 10).toFixed(1),
        address: `Sample address, ${d.name}, ${d.state}`,
        shortDescription: `A fictional ${cuisines[0]} restaurant for demonstration.`,
        description: `${label} is a fictional sample restaurant. It is not a real business.`,
        location: around(d, i + 3),
        images: await wikiImages(wiki, 3),
        phone: '+91 00000 00000',
      });
    }
    for (const [i, [name, type]] of d.attractions.entries()) {
      const own = await wikiImages(name, 3);
      await M.Attraction.create({
        ...base,
        name, type,
        destination: dest._id,
        price: 0,
        sampleRating: +(4.2 + ((n + i) % 7) / 10).toFixed(1),
        duration: '2–3 hours',
        shortDescription: `A popular ${type.toLowerCase()} experience around ${d.name}.`,
        description: `${name} is a well-known ${type.toLowerCase()} stop for visitors to ${d.name}. Check official sources for timings and entry fees. The map position is approximate.`,
        location: around(d, i + 5),
        images: own.length ? own : pics.slice(i + 1, i + 2),
      });
    }
    n += 1;
    console.log(`  ${n}/${destinations.length} ${d.name} (${pics.length} photos)`);
  }

  for (const [name, category, shortDescription, wiki, content_] of blogs) {
    await M.Blog.create({ name, category, shortDescription, content: content_, images: await wikiImages(wiki, 2), isSample: true });
  }

  const counts = await Promise.all(content.map((m) => m.countDocuments()));
  console.log(content.map((m, i) => `${m.modelName}: ${counts[i]}`).join(' | '));
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

import { readFileSync } from 'node:fs';
import 'dotenv/config';
import mongoose from 'mongoose';
import { TravelPackage, Destination } from './models/index.js';

const rows = [
  ['Goa coast break', 'Goa', 4, 14500, 'Beaches, Old Goa churches and a river cruise'],
  ['Pink City heritage', 'Jaipur', 3, 11200, 'Amber Fort, City Palace and local bazaars'],
  ['Himalayan escape', 'Manali', 5, 18900, 'Solang Valley, Old Manali and mountain walks'],
  ['Backwater slow trip', 'Kerala', 5, 22400, 'Alleppey houseboat and Fort Kochi'],
];
await mongoose.connect(process.env.MONGO_URI);
for (const [title, place, days, price, summary] of rows)
  await TravelPackage.updateOne({ title }, { place, days, price, summary }, { upsert: true });
for (const line of readFileSync(new URL('./destinations.txt', import.meta.url), 'utf8').trim().split(/\r?\n/)) {
  const [name, state, category, bestTime, lat, lng, attractions, special, rail, dayCost] = line.split('|');
  await Destination.updateOne({ name }, { state, category, bestTime, lat, lng, special, rail, dayCost,
    attractions: attractions.split(',') }, { upsert: true });
}
console.log('Sample packages and destinations added');
await mongoose.disconnect();

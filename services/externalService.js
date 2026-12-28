// Live third-party data: OpenStreetMap (Overpass) for nearby places, Open-Meteo for weather.
// Neither needs an API key. Results are cached to respect their fair-use limits.
const { ApiError } = require('../utils/http');

const cache = new Map();
async function cached(key, ttlMs, load) {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = await load();
  if (cache.size > 500) cache.clear();
  cache.set(key, { value, expires: Date.now() + ttlMs });
  return value;
}

async function getJson(url, options = {}) {
  try {
    const res = await fetch(url, {
      ...options,
      headers: { 'User-Agent': 'WanderWise-portfolio/1.0', ...options.headers },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    throw new ApiError(502, `Live data is unavailable right now (${err.message}).`);
  }
}

const TYPES = {
  hospital: '["amenity"="hospital"]',
  atm: '["amenity"="atm"]',
  fuel: '["amenity"="fuel"]',
  shop: '["shop"~"mall|supermarket|department_store"]',
};

const distanceKm = (a, b) => {
  const rad = (d) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(h)) * 10) / 10;
};

function nearby(type, lat, lng) {
  const filter = TYPES[type];
  if (!filter) throw new ApiError(400, 'Unknown place type.');
  return cached(`${type}:${lat.toFixed(3)}:${lng.toFixed(3)}`, 6 * 3600e3, async () => {
    const query = `[out:json][timeout:15];nwr${filter}(around:12000,${lat},${lng});out center 40;`;
    const data = await getJson('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
    });
    return data.elements
      .map((el) => {
        const pos = { lat: el.lat ?? el.center?.lat, lng: el.lon ?? el.center?.lon };
        return {
          id: el.id,
          type,
          name: el.tags?.name || el.tags?.operator || `Unnamed ${type}`,
          ...pos,
          distanceKm: distanceKm({ lat, lng }, pos),
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 20);
  });
}

function weather(lat, lng) {
  return cached(`w:${lat.toFixed(2)}:${lng.toFixed(2)}`, 30 * 60e3, async () => {
    const data = await getJson(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=4`
    );
    return { current: data.current, daily: data.daily, source: 'Open-Meteo' };
  });
}

module.exports = { nearby, weather };

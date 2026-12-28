// End-to-end API checks. Run a seeded server first, then: npm run test:api
// Needs ADMIN_LOGIN_EMAIL / ADMIN_LOGIN_PASSWORD (after npm run create-admin).
require('dotenv').config();
const assert = require('node:assert/strict');

const BASE = process.env.API_URL || `http://localhost:${process.env.PORT || 5000}/api`;
let passed = 0;
let failed = 0;

async function call(method, path, body, token) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failed++;
    console.log(`  ✗ ${name}: ${e.message}`);
  }
}

const expect = async (status, ...args) => {
  const r = await call(...args);
  assert.equal(r.status, status, `${args[0]} ${args[1]} → ${r.status} ${JSON.stringify(r.data).slice(0, 200)}`);
  return r.data;
};
const day = (n) => new Date(Date.now() + n * 86400e3).toISOString().slice(0, 10);

(async () => {
  let user, admin, dest, hotel, attraction, trip, booking, review, created;
  const email = `test${Date.now()}@example.com`;

  await test('health', () => expect(200, 'GET', '/health'));
  await test('20+ destinations, paginated', async () => {
    const d = await expect(200, 'GET', '/destinations?limit=9');
    assert.ok(d.total >= 20);
    assert.equal(d.items.length, 9);
  });
  await test('search, state, category, budget and sort work', async () => {
    assert.equal((await expect(200, 'GET', '/destinations?search=goa')).items[0].name, 'Goa');
    assert.ok((await expect(200, 'GET', '/destinations?state=Kerala')).items.every((i) => i.state === 'Kerala'));
    assert.ok((await expect(200, 'GET', '/destinations?category=Beach&maxPrice=15000')).items.every((i) => i.categories.includes('Beach') && i.price <= 15000));
    const s = (await expect(200, 'GET', '/destinations?sort=price_asc&limit=50')).items.map((i) => i.price);
    assert.deepEqual(s, [...s].sort((a, b) => a - b));
    dest = (await expect(200, 'GET', '/destinations/goa-goa'));
  });
  await test('hotels, restaurants, attractions, blogs, facets, map', async () => {
    const h = await expect(200, 'GET', `/hotels?destination=${dest._id}`);
    hotel = h.items[0];
    assert.ok((await expect(200, 'GET', '/hotels')).total >= 30);
    assert.ok((await expect(200, 'GET', '/restaurants')).total >= 30);
    assert.ok((await expect(200, 'GET', '/restaurants?vegetarian=true')).items.every((r) => r.vegetarian));
    const a = await expect(200, 'GET', '/attractions?limit=100');
    assert.ok(a.total >= 40);
    attraction = a.items.find((x) => x.destination._id === dest._id);
    assert.ok((await expect(200, 'GET', '/hotels/facets')).amenities.length);
    assert.ok((await expect(200, 'GET', '/blogs')).total >= 3);
    assert.ok((await expect(200, 'GET', '/map-points')).length > 100);
  });
  await test('register validates input and creates a user', async () => {
    await expect(400, 'POST', '/auth/register', { name: 'A', email: 'bad', password: 'Passw0rd123' });
    await expect(400, 'POST', '/auth/register', { name: 'A', email, password: 'short' });
    const r = await expect(201, 'POST', '/auth/register', { name: 'Test Traveller', email, password: 'Passw0rd123', role: 'admin' });
    assert.equal(r.user.role, 'user');
    assert.equal(r.emailSent, Boolean(r.emailSent));
    await expect(409, 'POST', '/auth/register', { name: 'B', email, password: 'Passw0rd123' });
  });
  await test('login, me, wrong password, NoSQL injection blocked', async () => {
    await expect(401, 'POST', '/auth/login', { email, password: 'wrongpass1' });
    await expect(400, 'POST', '/auth/login', { email: { $ne: null }, password: 'x' });
    user = (await expect(200, 'POST', '/auth/login', { email, password: 'Passw0rd123' })).token;
    await expect(200, 'GET', '/auth/me', null, user);
    await expect(401, 'GET', '/auth/me');
  });
  await test('normal user cannot reach any admin API', async () => {
    for (const [m, p] of [['GET', '/admin/stats'], ['GET', '/admin/users'], ['POST', '/admin/destinations'], ['DELETE', `/admin/destinations/${dest._id}`], ['PUT', '/admin/settings'], ['POST', '/admin/uploads']]) {
      await expect(403, m, p, m === 'GET' ? null : {}, user);
    }
    await expect(401, 'GET', '/admin/stats');
  });
  await test('wishlist toggles and persists', async () => {
    assert.equal((await expect(200, 'POST', '/users/wishlist', { kind: 'destination', item: dest._id }, user)).saved, true);
    assert.equal((await expect(200, 'GET', '/users/wishlist', null, user))[0].item.name, 'Goa');
    assert.equal((await expect(200, 'POST', '/users/wishlist', { kind: 'destination', item: dest._id }, user)).saved, false);
  });
  await test('trip create, edit, list, ownership, delete', async () => {
    const body = { destination: dest._id, startDate: day(10), endDate: day(12), travellers: 2, days: [{ attractions: [attraction._id], notes: 'Arrive' }] };
    trip = (await expect(201, 'POST', '/trips', body, user)).trip;
    assert.equal(trip.days.length, 3);
    await expect(200, 'PUT', `/trips/${trip._id}`, { ...body, title: 'Edited', travellers: 4 }, user);
    assert.equal((await expect(200, 'GET', `/trips/${trip._id}`, null, user)).title, 'Edited');
    await expect(400, 'POST', '/trips', { ...body, endDate: day(5) }, user);
    const other = (await expect(201, 'POST', '/auth/register', { name: 'Other', email: `o${email}`, password: 'Passw0rd123' })).token;
    await expect(404, 'DELETE', `/trips/${trip._id}`, null, other);
    await expect(200, 'DELETE', `/trips/${trip._id}`, null, user);
  });
  await test('booking total is computed by the server', async () => {
    const r = await expect(201, 'POST', '/bookings', { hotel: hotel._id, checkIn: day(5), checkOut: day(7), guests: 2, rooms: 2, total: 1 }, user);
    booking = r.booking;
    assert.equal(booking.total, hotel.price * 4);
    await expect(400, 'POST', '/bookings', { hotel: hotel._id, checkIn: day(-3), checkOut: day(1), guests: 2, rooms: 1 }, user);
  });
  await test('review create, duplicate blocked, rating updates, delete restores', async () => {
    review = await expect(201, 'POST', '/reviews', { kind: 'hotel', item: hotel._id, rating: 2, comment: 'Test <script>x</script>' }, user);
    assert.ok(!review.comment.includes('<'));
    await expect(409, 'POST', '/reviews', { kind: 'hotel', item: hotel._id, rating: 5, comment: 'Again' }, user);
    assert.equal((await expect(200, 'GET', `/hotels/${hotel._id}`)).rating, 2);
    await expect(200, 'DELETE', `/reviews/${review._id}`, null, user);
    assert.equal((await expect(200, 'GET', `/hotels/${hotel._id}`)).rating, hotel.sampleRating);
  });
  await test('contact and newsletter; email status is honest', async () => {
    const c = await expect(201, 'POST', '/contact', { name: 'T', email, subject: 'Hi', message: 'Hello' });
    assert.equal(typeof c.emailSent, 'boolean');
    await expect(201, 'POST', '/newsletter', { email });
    await expect(200, 'POST', '/newsletter', { email });
  });
  await test('admin login and dashboard', async () => {
    admin = (await expect(200, 'POST', '/auth/login', { email: process.env.ADMIN_LOGIN_EMAIL, password: process.env.ADMIN_LOGIN_PASSWORD })).token;
    const s = await expect(200, 'GET', '/admin/stats', null, admin);
    assert.ok(s.totals.destinations >= 20 && s.userGrowth.length === 6);
  });
  await test('admin CRUD on destinations, hotels, restaurants, attractions, blogs', async () => {
    for (const [path, extra] of [['destinations', { categories: ['Beach'] }], ['hotels', { stars: 4 }], ['restaurants', { cuisines: ['Goan'] }], ['attractions', {}], ['blogs', { content: 'Body' }]]) {
      created = await expect(201, 'POST', `/admin/${path}`, { name: `Zz ${path} ${Date.now()}`, city: 'Goa', state: 'Goa', ...extra }, admin);
      const u = await expect(200, 'PUT', `/admin/${path}/${created._id}`, { shortDescription: 'Updated', images: [{ url: 'https://example.com/a.jpg' }] }, admin);
      assert.equal(u.shortDescription, 'Updated');
      await expect(200, 'DELETE', `/admin/${path}/${created._id}`, null, admin);
      await expect(404, 'GET', `/${path}/${created._id}`);
    }
  });
  await test('admin manages bookings, users, messages, subscribers, settings', async () => {
    await expect(200, 'PUT', `/admin/bookings/${booking._id}`, { status: 'confirmed' }, admin);
    const u = (await expect(200, 'GET', `/admin/users?search=${email}`, null, admin)).items.find((x) => x.email === email);
    await expect(200, 'GET', `/admin/users/${u._id}`, null, admin);
    await expect(200, 'PUT', `/admin/users/${u._id}/active`, { isActive: false }, admin);
    await expect(403, 'GET', '/auth/me', null, user);
    await expect(200, 'PUT', `/admin/users/${u._id}/active`, { isActive: true }, admin);
    for (const p of ['messages', 'subscribers', 'reviews', 'bookings']) await expect(200, 'GET', `/admin/${p}`, null, admin);
    await expect(200, 'PUT', '/admin/settings', { announcement: '', bookingsEnabled: true }, admin);
  });
  await test('notifications, summary, password change invalidates old token', async () => {
    assert.ok((await expect(200, 'GET', '/users/notifications', null, user)).length);
    await expect(200, 'GET', '/users/summary', null, user);
    const r = await expect(200, 'PUT', '/auth/password', { currentPassword: 'Passw0rd123', password: 'N3wPassword!' }, user);
    await expect(401, 'GET', '/auth/me', null, user);
    await expect(200, 'DELETE', '/users/me', { password: 'N3wPassword!' }, r.token);
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();

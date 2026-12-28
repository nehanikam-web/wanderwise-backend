// Fetches freely licensed photos from Wikipedia / Wikimedia Commons and keeps a link to each
// file page for attribution. If offline, records use the bundled fallback artwork instead.
const API = 'https://en.wikipedia.org/api/rest_v1/page/media-list/';
const memo = new Map();

async function wikiImages(title, count = 4) {
  if (process.env.SEED_OFFLINE === 'true') return [];
  if (!memo.has(title)) {
    memo.set(title, (async () => {
      try {
        const get = () =>
          fetch(API + encodeURIComponent(title.replace(/ /g, '_')), {
            headers: { 'User-Agent': 'WanderWise-portfolio-seed/1.0' },
            signal: AbortSignal.timeout(12000),
          });
        let res = await get();
        if (res.status === 429) {
          await new Promise((done) => setTimeout(done, 5000)); // rate limited: wait and retry once
          res = await get();
        }
        if (!res.ok) return [];
        const { items = [] } = await res.json();
        return items
          .filter((i) => i.type === 'image' && /\.jpe?g$/i.test(i.title || '') && !/map|flag|logo|seal|emblem|diagram|portrait/i.test(i.title) && i.srcset?.length)
          .sort((a, b) => Number(b.leadImage || false) - Number(a.leadImage || false))
          .map((i) => ({
            url: `https:${i.srcset[i.srcset.length - 1].src}`.replace('https:https:', 'https:'),
            credit: `https://commons.wikimedia.org/wiki/${encodeURIComponent(i.title.replace(/ /g, '_'))}`,
          }));
      } catch {
        return [];
      }
    })());
  }
  return (await memo.get(title)).slice(0, count);
}

module.exports = { wikiImages };

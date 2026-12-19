// Talks to the SCOUTS South Africa Wiki through its public MediaWiki API.
// Responses are cached on the device so badges keep working offline (at camp).
// Badge content is fetched live and never bundled with the app's source code,
// because the requirements and badge designs are copyright SCOUTS South Africa.

import { db } from './db.js';

export const WIKI = 'https://scoutwiki.scouts.org.za';
const API = WIKI + '/w/api.php';
const DAY = 24 * 60 * 60 * 1000;

/**
 * Why the wiki couldn't be reached, in words for a scout. When the device is
 * online the wiki itself is down or turning the app away (for example a
 * security check on the wiki's side), so "connect to the internet" is wrong.
 */
export function unreachable() {
  return navigator.onLine === false
    ? { icon: '📡', short: 'No internet connection', text: 'You seem to be offline. Connect to the internet and try again.' }
    : { icon: '🛠️', short: "Can't reach the Scout Wiki right now", text: "You're online, but the Scout Wiki isn't answering the app right now. It may be down or busy. Try again later. Badges you've opened before still work." };
}

/** "Dec 2026" for a snapshot date. */
export const snapshotMonth = (d) => new Date(d + 'T12:00').toLocaleDateString(undefined, { month: 'short', year: 'numeric' });

export const pageUrl = (title) => `${WIKI}/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;

async function apiGet(params) {
  const url = new URL(API);
  for (const [k, v] of Object.entries({ ...params, format: 'json', formatversion: '2', origin: '*' })) {
    url.searchParams.set(k, v);
  }
  const res = await fetch(url, { headers: { 'Api-User-Agent': 'BadgeLog/0.1 (open-source scout badge app)' } });
  if (!res.ok) throw new Error(`Wiki returned ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error.info || 'Wiki error');
  return data;
}

const refreshing = new Set();

// --- Saved copy (snapshot) -------------------------------------------------
// snapshot/ holds the badge pages from an offline copy of the wiki, built by
// tools/build_snapshot.py. It's only used when the live wiki can't be reached
// and the device has no copy of its own.

let snapIndex = null;
function snapshotIndex() {
  snapIndex ||= fetch('snapshot/index.json')
    .then((r) => { if (!r.ok) throw new Error('No saved copy'); return r.json(); })
    .catch((e) => { snapIndex = null; throw e; });
  return snapIndex;
}

/** When the saved copy was made (YYYY-MM-DD), or null if there isn't one. */
export async function snapshotDate() {
  try { return (await snapshotIndex()).built; } catch { return null; }
}

/**
 * Fetch with a device cache. Fresh copies are used for `maxAge`; after that we
 * try the network and fall back to the old copy when offline.
 * With `background`, an old copy is shown straight away and quietly
 * refreshed for next time (used for badge lists, which are slow to build).
 */
async function cached(key, maxAge, fetcher, { background = false, fallback = null } = {}) {
  const hit = await db.get('wiki', key).catch(() => null);
  if (hit && Date.now() - hit.at < maxAge) return hit.value;
  const fetchAndStore = async () => {
    const value = await fetcher();
    await db.put('wiki', { key, at: Date.now(), value });
    return value;
  };
  if (hit && background) {
    if (!refreshing.has(key)) {
      refreshing.add(key);
      fetchAndStore().catch(() => {}).finally(() => refreshing.delete(key));
    }
    return hit.value;
  }
  try {
    return await fetchAndStore();
  } catch (err) {
    if (hit) return { ...hit.value, stale: true };
    if (fallback) {
      let value;
      try {
        const idx = await snapshotIndex();
        value = await fallback(idx);
      } catch { /* not in the saved copy either */ }
      if (value) return { ...value, snapshot: (await snapshotIndex()).built };
    }
    throw err;
  }
}

/** Is this page already saved on the device? */
export async function isCached(title) {
  return !!(await db.get('wiki', 'page:' + title).catch(() => null));
}

/** Run a query that may need several requests, calling `each` with every batch. */
async function queryAll(params, each) {
  let cont = {};
  for (;;) {
    const data = await apiGet({ action: 'query', ...params, ...cont });
    each(data);
    if (!data.continue) return;
    cont = data.continue;
  }
}

// Pictures that appear on many pages and are never the badge itself.
const NOT_BADGE = /copyright|safefromharm|ambox|wiki[-_ ]?logo|question|warning|stub|edit|icon|arrow|pdf|flag[-_ ]of/i;

/** Choose the file on a page that is most likely the badge picture. */
function pickImage(title, files) {
  const words = title.toLowerCase().replace(/badge|award|scout|interest|scoutcraft|cub|meerkat|rover|challenge|-/g, ' ')
    .split(/\s+/).filter((w) => w.length > 2);
  let best = null;
  let bestScore = -1;
  for (const f of files) {
    if (NOT_BADGE.test(f) || !/\.(png|jpe?g|gif|svg|webp)$/i.test(f)) continue;
    const name = f.toLowerCase().replace(/[_-]/g, ' ');
    let score = 0;
    for (const w of words) if (name.includes(w)) score += 2;
    if (/badge|award|emblem|bar|star|wolf/.test(name)) score += 1;
    if (score > bestScore) { best = f; bestScore = score; }
  }
  return best;
}

/**
 * Badge pictures for a list of page titles: finds each page's badge image and
 * asks the wiki for a small thumbnail of it. Returns { title: url | null }.
 */
async function badgeImages(titles) {
  const filesOf = new Map(titles.map((t) => [t, []]));
  const pageImage = {}; // the wiki's own choice of picture, when it has one
  const redirectTo = {};
  for (let i = 0; i < titles.length; i += 50) {
    await queryAll({
      titles: titles.slice(i, i + 50).join('|'), redirects: '1',
      prop: 'images|pageimages', imlimit: 'max', piprop: 'name', pilimit: 'max',
    }, (data) => {
      for (const r of data.query?.redirects || []) redirectTo[r.from] = r.to;
      for (const p of data.query?.pages || []) {
        for (const t of titles) {
          if ((redirectTo[t] || t) !== p.title) continue;
          filesOf.get(t).push(...(p.images || []).map((im) => im.title));
          if (p.pageimage) pageImage[t] = 'File:' + p.pageimage.replace(/_/g, ' ');
        }
      }
    });
  }
  const chosen = {};
  for (const [t, files] of filesOf) {
    chosen[t] = pageImage[t] && !NOT_BADGE.test(pageImage[t]) ? pageImage[t] : pickImage(t, files);
  }
  const wanted = [...new Set(Object.values(chosen).filter(Boolean))];
  const urls = {};
  for (let i = 0; i < wanted.length; i += 50) {
    await queryAll({ titles: wanted.slice(i, i + 50).join('|'), prop: 'imageinfo', iiprop: 'url', iiurlwidth: '160' }, (data) => {
      const norm = {};
      for (const n of data.query?.normalized || []) norm[n.to] = n.from;
      for (const p of data.query?.pages || []) {
        const info = p.imageinfo?.[0];
        if (info) urls[norm[p.title] || p.title] = info.thumburl || info.url;
      }
    });
  }
  const map = {};
  for (const t of titles) map[t] = chosen[t] ? urls[chosen[t]] || null : null;
  return map;
}

/** All pages in a category, each with its badge picture where we can find one. */
export function categoryPages(category) {
  return cached('cat3:' + category, 3 * DAY, async () => {
    const titles = [];
    await queryAll({ list: 'categorymembers', cmtitle: 'Category:' + category, cmnamespace: '0', cmlimit: 'max' }, (data) => {
      for (const m of data.query?.categorymembers || []) titles.push(m.title);
    });
    const images = await badgeImages(titles);
    return { pages: titles.map((title) => ({ title, thumb: images[title] })) };
  }, {
    background: true,
    fallback: (idx) => idx.categories[category]
      && { pages: idx.categories[category].map((title) => ({ title, thumb: idx.thumbs[title] || null })) },
  });
}

/** Badge pictures for a list of titles (used for advancement levels). */
export function thumbnails(titles) {
  return cached('thumbs3:' + titles.join('|'), 7 * DAY, async () => ({ map: await badgeImages(titles) }), {
    background: true,
    fallback: (idx) => ({ map: Object.fromEntries(titles.map((t) => [t, idx.thumbs[idx.redirects[t] || t] || null])) }),
  });
}

/** A page's rendered HTML, as the wiki shows it. */
export function page(title, { refresh = false } = {}) {
  return cached('page:' + title, refresh ? 0 : 7 * DAY, async () => {
    const data = await apiGet({
      action: 'parse', page: title, redirects: '1',
      prop: 'text|displaytitle|revid', disableeditsection: '1', disabletoc: '1',
    });
    return { title: data.parse.title, html: data.parse.text, revid: data.parse.revid };
  }, {
    fallback: async (idx) => {
      const file = idx.pages[idx.redirects[title] || title];
      if (!file) return null;
      const res = await fetch('snapshot/' + file);
      if (!res.ok) return null;
      const p = await res.json();
      return { title: p.title, html: p.html, revid: null };
    },
  });
}

/** Full-text search across the wiki. Returns page titles in rank order. */
export async function search(query) {
  const data = await apiGet({
    action: 'query', list: 'search', srsearch: query, srlimit: '100',
    srnamespace: '0', srprop: '',
  });
  return (data.query?.search || []).map((r) => r.title);
}

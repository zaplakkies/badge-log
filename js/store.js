// Reading and changing the scout's own log.

import { db, getKV, setKV, uid } from './db.js';
import { SECTIONS, SECTION_LIST } from './sections.js';
import { summarise } from './game.js';
import * as wiki from './wiki.js';
import { parsePage } from './parse.js';

export const getProfile = () => getKV('profile');
export const saveProfile = (p) => setKV('profile', p);

export function kindOf(title) {
  return SECTION_LIST.some((s) => s.advancement.includes(title)) ? 'advancement' : 'badge';
}

export function sectionOf(title, fallback) {
  for (const s of SECTION_LIST) {
    if (s.advancement.includes(title)) return s.id;
    if (title.startsWith(s.member + ' ')) return s.id;
  }
  if (/Scout Interest Badge$|Scoutcraft Badge$/.test(title)) return 'scout';
  if (/^Rover /.test(title)) return 'rover';
  return fallback;
}

export const getBadge = (title) => db.get('badges', title);
export const allBadges = () => db.all('badges');

/** Load a page and its checklist (from the device cache when offline). */
export async function loadPage(title, opts) {
  const p = await wiki.page(title, opts);
  const parsed = parsePage(p.html);
  return { title: p.title, revid: p.revid, stale: !!p.stale, snapshot: p.snapshot || null, ...parsed };
}

/** Add a badge to the scout's log with the checklist from the wiki. */
export async function startBadge(title, { thumb = null, section, requirements } = {}) {
  const existing = await getBadge(title);
  if (existing) return existing;
  const reqs = requirements || (await loadPage(title)).requirements;
  const badge = {
    title,
    section: sectionOf(title, section),
    kind: kindOf(title),
    status: 'working',
    thumb,
    startedAt: new Date().toISOString(),
    completedAt: null,
    items: reqs.map((r) => ({ ...r, done: false, doneAt: null, note: '' })),
  };
  await db.put('badges', badge);
  return badge;
}

export async function saveBadge(badge) {
  await db.put('badges', badge);
  return badge;
}

/** Tick or untick one requirement. Returns the updated badge. */
export async function setItemDone(title, itemId, done, when = null) {
  const b = await getBadge(title);
  const it = b.items.find((i) => i.id === itemId);
  if (!it) return b;
  it.done = done;
  it.doneAt = done ? when || new Date().toISOString() : null;
  if (!done && b.status === 'done') {
    b.status = 'working';
    b.completedAt = null;
  }
  return saveBadge(b);
}

/**
 * A date the scout picked (YYYY-MM-DD) as a timestamp. Today keeps the real
 * time; past days use midday so time zones can't shift them to another day.
 */
export function stamp(day) {
  if (!day) return new Date().toISOString();
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return day === todayStr ? now.toISOString() : new Date(day + 'T12:00').toISOString();
}

/** Nothing can be done after the badge was finished: pull later ticks back. */
function clampToFinish(b) {
  if (!b.completedAt) return;
  for (const it of b.items) {
    if (it.done && it.doneAt && it.doneAt > b.completedAt) it.doneAt = b.completedAt;
  }
}

export async function finishBadge(title, done = true, day = null) {
  const b = await getBadge(title);
  b.status = done ? 'done' : 'working';
  b.completedAt = done ? stamp(day) : null;
  clampToFinish(b);
  return saveBadge(b);
}

/** Change the date a ticked requirement was done. */
export async function setItemDate(title, itemId, day) {
  const b = await getBadge(title);
  const it = b.items.find((i) => i.id === itemId);
  if (it && it.done) it.doneAt = stamp(day);
  return saveBadge(b);
}

/** "I've already done this badge": tick everything left and finish it on `day`. */
export async function completeAll(title, day) {
  const b = await getBadge(title);
  const when = stamp(day);
  for (const it of b.items) {
    if (!it.done) { it.done = true; it.doneAt = when; }
  }
  b.status = 'done';
  b.completedAt = when;
  clampToFinish(b);
  return saveBadge(b);
}

/** The latest date any requirement of this badge was ticked (YYYY-MM-DD). */
export function lastTickDay(b) {
  const dates = b.items.filter((i) => i.doneAt).map((i) => i.doneAt).sort();
  if (!dates.length) return null;
  const d = new Date(dates[dates.length - 1]);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function removeBadge(title) {
  await db.del('badges', title);
  for (const p of await db.all('photos')) if (p.badge === title) await db.del('photos', p.id);
}

/** Bring a badge's checklist up to date with the wiki, keeping what's ticked. */
export async function refreshBadge(title) {
  const b = await getBadge(title);
  const { requirements } = await loadPage(title, { refresh: true });
  const old = b.items;
  const byText = new Map(old.map((i) => [i.text, i]));
  const byId = new Map(old.map((i) => [i.id, i]));
  const items = requirements.map((r) => {
    const prev = byId.get(r.id) || byText.get(r.text);
    return prev ? { ...r, done: prev.done, doneAt: prev.doneAt, note: prev.note } : { ...r, done: false, doneAt: null, note: '' };
  });
  // keep the scout's own items and anything ticked that no longer matches
  const kept = new Set(items.map((i) => i.id));
  for (const i of old) {
    if (!kept.has(i.id) && (i.custom || i.done) && !items.some((n) => n.text === i.text)) items.push(i);
  }
  b.items = items;
  return saveBadge(b);
}

export async function addCustomItem(title, text) {
  const b = await getBadge(title);
  b.items.push({ id: 'custom:' + uid(), group: 'My own tasks', text, sub: [], custom: true, done: false, doneAt: null, note: '' });
  return saveBadge(b);
}

export async function setItemNote(title, itemId, note) {
  const b = await getBadge(title);
  const it = b.items.find((i) => i.id === itemId);
  if (it) it.note = note;
  return saveBadge(b);
}

export async function deleteItem(title, itemId) {
  const b = await getBadge(title);
  b.items = b.items.filter((i) => i.id !== itemId);
  return saveBadge(b);
}

// Photos ---------------------------------------------------------------

export async function addPhoto(badge, itemId, blob, caption = '') {
  const photo = { id: uid(), badge, itemId: itemId || null, blob, caption, createdAt: new Date().toISOString() };
  await db.put('photos', photo);
  return photo;
}
export const allPhotos = () => db.all('photos');
export async function photosFor(badge) {
  return (await allPhotos()).filter((p) => p.badge === badge);
}
export const deletePhoto = (id) => db.del('photos', id);

// Plans ----------------------------------------------------------------

export const allPlans = () => db.all('plans');
export async function savePlan(plan) {
  const p = { id: uid(), createdAt: new Date().toISOString(), done: false, doneAt: null, ...plan };
  await db.put('plans', p);
  return p;
}
export async function setPlanDone(id, done) {
  const p = await db.get('plans', id);
  p.done = done;
  p.doneAt = done ? new Date().toISOString() : null;
  await db.put('plans', p);
  return p;
}
export const deletePlan = (id) => db.del('plans', id);

// Meetings -------------------------------------------------------------

export const allMeetings = () => db.all('meetings');
export async function logMeeting({ date, notes, ticks }) {
  const m = { id: uid(), date, notes, ticks: ticks || [], createdAt: new Date().toISOString() };
  for (const t of m.ticks) {
    await setItemDone(t.badge, t.itemId, true, stamp(date));
  }
  await db.put('meetings', m);
  return m;
}
export const deleteMeeting = (id) => db.del('meetings', id);

// Progress and rewards --------------------------------------------------

export async function progress() {
  const [badges, photos, plans, meetings] = await Promise.all([allBadges(), allPhotos(), allPlans(), allMeetings()]);
  return summarise({ badges, photos, plans, meetings });
}

/** Achievements unlocked since we last looked (for a "new achievement" toast). */
export async function newAchievements(summary) {
  const seen = new Set(await getKV('seenAchievements', []));
  const fresh = summary.achievements.filter((a) => a.unlocked && !seen.has(a.id));
  if (fresh.length) await setKV('seenAchievements', [...seen, ...fresh.map((a) => a.id)]);
  return fresh;
}

/**
 * The scout's advancement track for their section, and how journey()
 * needs it: progress per level (requirement counts for levels not started
 * yet come from the wiki, cached on the device) plus recent pace.
 */
export async function advancementTrack(sectionId) {
  const sec = SECTIONS[sectionId];
  const mine = new Map((await allBadges()).map((b) => [b.title, b]));
  const levels = await Promise.all(sec.advancement.map(async (title) => {
    const b = mine.get(title);
    if (b) {
      const p = badgeProgress(b);
      return { title, total: p.total, done: p.done, status: b.status, completedAt: b.completedAt, thumb: b.thumb, started: true };
    }
    let total = null;
    try { total = (await loadPage(title)).requirements.length; } catch { /* offline and never loaded */ }
    return { title, total, done: 0, status: 'not-started', started: false };
  }));
  const since = Date.now() - 8 * 7 * 864e5;
  let recentTicks = 0;
  for (const title of sec.advancement) {
    for (const it of mine.get(title)?.items || []) {
      if (it.done && it.doneAt && new Date(it.doneAt) >= since) recentTicks++;
    }
  }
  return { levels, recentTicks };
}

export function badgeProgress(b) {
  const total = b.items.length;
  const done = b.items.filter((i) => i.done).length;
  return { total, done, fraction: total ? done / total : b.status === 'done' ? 1 : 0 };
}

// Backup ---------------------------------------------------------------

const toDataUrl = (blob) => new Promise((r) => {
  const fr = new FileReader();
  fr.onload = () => r(fr.result);
  fr.readAsDataURL(blob);
});

export async function exportBackup() {
  const out = { app: 'badge-log', version: 1, exportedAt: new Date().toISOString() };
  for (const s of ['kv', 'badges', 'plans', 'meetings']) out[s] = await db.all(s);
  out.photos = await Promise.all((await allPhotos()).map(async (p) => ({ ...p, blob: await toDataUrl(p.blob) })));
  return new Blob([JSON.stringify(out)], { type: 'application/json' });
}

function dataUrlToBlob(url) {
  const [head, body] = String(url).split(',');
  const type = (head.match(/^data:([^;]+)/) || [])[1] || 'application/octet-stream';
  const bin = atob(body || '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

export async function importBackup(file) {
  // Read and check the whole file first, so a bad file can't wipe the log.
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('That file is not a Badge Log backup.');
  }
  if (data.app !== 'badge-log') throw new Error('That file is not a Badge Log backup.');
  const photos = (data.photos || []).map((p) => ({ ...p, blob: dataUrlToBlob(p.blob) }));

  for (const s of ['kv', 'badges', 'plans', 'meetings', 'photos']) await db.clear(s);
  for (const s of ['kv', 'badges', 'plans', 'meetings']) for (const row of data[s] || []) await db.put(s, row);
  for (const p of photos) await db.put('photos', p);
}

export async function wipeEverything() {
  for (const s of db.STORES) await db.clear(s);
}

export { SECTIONS };

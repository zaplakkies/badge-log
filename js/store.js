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
  return { title: p.title, revid: p.revid, stale: !!p.stale, ...parsed };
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

export async function finishBadge(title, done = true) {
  const b = await getBadge(title);
  b.status = done ? 'done' : 'working';
  b.completedAt = done ? new Date().toISOString() : null;
  return saveBadge(b);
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
    await setItemDone(t.badge, t.itemId, true, new Date(date + 'T19:00').toISOString());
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

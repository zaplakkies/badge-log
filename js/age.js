// Age, time left in a section, and how fast to go to finish on time.
//
// We only know the scout's birth month (YYYY-MM), so the birthday is taken
// as the 1st of that month. That makes every deadline the earliest it could
// be, so the app never tells a scout they have more time than they do.

import { SECTIONS, LEVEL_AGES } from './sections.js';

const DAY = 864e5;
const WEEK = 7 * DAY;

export function birthDate(birth) {
  if (!/^\d{4}-\d{2}$/.test(birth || '')) return null;
  const [y, m] = birth.split('-').map(Number);
  return new Date(y, m - 1, 1);
}

/** The date the scout turns `years` (fractions allowed, e.g. 10.5). */
export function dateAtAge(birth, years) {
  const b = birthDate(birth);
  if (!b) return null;
  const whole = Math.floor(years);
  const d = new Date(b.getFullYear() + whole, b.getMonth(), 1);
  const months = Math.round((years - whole) * 12);
  if (months) d.setMonth(d.getMonth() + months);
  // weeks before a birthday, e.g. 7 - 6/52
  const leftover = (years - whole) * 12 - months;
  if (Math.abs(leftover) > 0.01) d.setTime(d.getTime() + leftover * (365.25 / 12) * DAY);
  return d;
}

/** Age in whole years and months on `when`. */
export function ageOn(birth, when = new Date()) {
  const b = birthDate(birth);
  if (!b) return null;
  let months = (when.getFullYear() - b.getFullYear()) * 12 + (when.getMonth() - b.getMonth());
  if (when.getDate() < b.getDate()) months--;
  return { years: Math.floor(months / 12), months: months % 12, total: months / 12 };
}

export function ageText(a) {
  if (!a) return '';
  return a.months ? `${a.years} years ${a.months} month${a.months > 1 ? 's' : ''}` : `${a.years} years`;
}

/** "1 year 4 months", "7 weeks", "3 days" between now and `date`. */
export function spanText(date, from = new Date()) {
  const ms = date - from;
  if (ms <= 0) return 'no time';
  const days = Math.ceil(ms / DAY);
  if (days < 14) return `${days} day${days > 1 ? 's' : ''}`;
  if (days < 70) return `${Math.round(days / 7)} weeks`;
  let months = (date.getFullYear() - from.getFullYear()) * 12 + date.getMonth() - from.getMonth();
  if (date.getDate() < from.getDate()) months--;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y && `${y} year${y > 1 ? 's' : ''}`, m && `${m} month${m > 1 ? 's' : ''}`].filter(Boolean).join(' ');
}

/** When each advancement level opens and is due, for this scout. */
export function levelWindow(birth, title) {
  const rule = LEVEL_AGES[title];
  if (!rule || !birthDate(birth)) return { note: rule?.note || '' };
  return {
    note: rule.note,
    opens: rule.from != null ? dateAtAge(birth, rule.from) : null,
    due: rule.by != null ? dateAtAge(birth, rule.by) : null,
  };
}

/**
 * Everything the "journey" card needs: age, time left in the section, and
 * how many requirements a month will finish the advancement track in time.
 *
 * `levels` is the advancement track in order:
 *   [{ title, total, done, status, recentDone }] (total may be null if unknown)
 */
export function journey(profile, levels, recentTicks, now = new Date()) {
  const sec = SECTIONS[profile.section];
  const birth = profile.birth;
  const age = ageOn(birth, now);
  if (!age) return { needsBirth: true, sec };

  const out = dateAtAge(birth, sec.ageOut);
  const start = dateAtAge(birth, sec.ageFrom);
  const left = out - now;
  const span = out - start;
  const progressInSection = Math.min(1, Math.max(0, 1 - left / span));

  const remaining = levels.reduce((n, l) => n + (l.status === 'done' ? 0 : Math.max(0, (l.total ?? 0) - l.done)), 0);
  const unknown = levels.some((l) => l.status !== 'done' && l.total == null);
  const weeksLeft = Math.max(0, left / WEEK);
  const monthsLeft = weeksLeft / 4.345;
  const neededPerMonth = monthsLeft > 0 ? remaining / monthsLeft : Infinity;
  // recent pace: requirements dated in the last 8 weeks, as a monthly rate
  const recentPerMonth = (recentTicks / 8) * 4.345;

  let mood;
  if (remaining === 0 && !unknown) mood = 'done';
  else if (left <= 0) mood = 'over';
  else if (unknown) mood = 'unknown'; // can't work out a pace without every level's requirements
  else if (recentPerMonth >= neededPerMonth) mood = 'ahead';
  else if (recentPerMonth >= neededPerMonth * 0.6) mood = 'close';
  else mood = 'push';

  return {
    sec,
    age,
    tooOld: left <= 0,
    tooYoung: now < start,
    ageOutDate: out,
    timeLeft: spanText(out, now),
    progressInSection,
    remaining,
    unknown,
    neededPerMonth,
    recentPerMonth,
    mood,
    levels: levels.map((l) => ({ ...l, ...levelWindow(birth, l.title) })),
  };
}

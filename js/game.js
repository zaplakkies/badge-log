// Points, levels, streaks and achievements.
//
// Everything is calculated from what the scout has logged (ticked items,
// finished badges, meetings, plans), never stored as a running total. That way
// unticking something takes its points away again, and there is nothing to
// "farm". There are no leaderboards: scouts only compete with themselves.

export const POINTS = {
  requirement: 10,     // each ticked requirement
  badge: 50,           // each finished badge
  advancement: 150,    // each finished advancement level
  meeting: 20,         // each meeting logged
  photo: 5,            // each requirement with at least one photo
  planDone: 15,        // each plan finished
  planOnTime: 15,      // ...extra when finished by its deadline
};

export const LEVELS = [
  { at: 0, name: 'Trail Starter', icon: '🌱' },
  { at: 100, name: 'Path Finder', icon: '🥾' },
  { at: 250, name: 'Tracker', icon: '👣' },
  { at: 500, name: 'Navigator', icon: '🧭' },
  { at: 900, name: 'Trailblazer', icon: '🔥' },
  { at: 1400, name: 'Pathmaster', icon: '🗺️' },
  { at: 2100, name: 'Summit Seeker', icon: '⛰️' },
  { at: 3000, name: 'Peak Climber', icon: '🏔️' },
  { at: 4200, name: 'Star Gazer', icon: '✨' },
  { at: 6000, name: 'Legend of the Trail', icon: '🏆' },
];

export function levelFor(points) {
  let i = 0;
  while (i + 1 < LEVELS.length && points >= LEVELS[i + 1].at) i++;
  const cur = LEVELS[i];
  const next = LEVELS[i + 1] || null;
  const progress = next ? (points - cur.at) / (next.at - cur.at) : 1;
  return { index: i + 1, ...cur, next, progress };
}

/** Monday-based week number since 1970, for streaks. */
function weekOf(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return Math.round(d.getTime() / (7 * 864e5));
}

/** Consecutive weeks (ending this week or last week) with any badge work or meeting. */
export function weekStreak(dates) {
  const weeks = new Set(dates.filter(Boolean).map(weekOf));
  let w = weekOf(new Date());
  if (!weeks.has(w)) w -= 1; // this week isn't over yet: don't break the streak
  let n = 0;
  while (weeks.has(w)) { n++; w--; }
  return n;
}

export function summarise({ badges, photos, plans, meetings }) {
  const reqDone = [];
  let badgesDone = 0;
  let advDone = 0;
  for (const b of badges) {
    for (const it of b.items || []) if (it.done) reqDone.push(it);
    if (b.status === 'done') {
      if (b.kind === 'advancement') advDone++;
      else badgesDone++;
    }
  }
  const photoItems = new Set(photos.map((p) => `${p.badge}|${p.itemId || ''}`));
  const plansDone = plans.filter((p) => p.done);
  const onTime = plansDone.filter((p) => p.due && p.doneAt && p.doneAt.slice(0, 10) <= p.due);

  const points =
    reqDone.length * POINTS.requirement +
    badgesDone * POINTS.badge +
    advDone * POINTS.advancement +
    meetings.length * POINTS.meeting +
    photoItems.size * POINTS.photo +
    plansDone.length * POINTS.planDone +
    onTime.length * POINTS.planOnTime;

  const activity = [
    ...reqDone.map((r) => r.doneAt),
    ...meetings.map((m) => m.date),
  ];
  const streak = weekStreak(activity);

  const stats = {
    points,
    requirements: reqDone.length,
    badgesDone,
    advDone,
    meetings: meetings.length,
    photos: photos.length,
    plansDone: plansDone.length,
    onTime: onTime.length,
    started: badges.filter((b) => b.status !== 'done').length,
    streak,
  };
  return { ...stats, level: levelFor(points), achievements: achievements(stats) };
}

const ACHIEVEMENTS = [
  { id: 'first-step', icon: '👣', name: 'First Step', desc: 'Tick off your first requirement', test: (s) => s.requirements >= 1 },
  { id: 'ten-ticks', icon: '✅', name: 'Getting Things Done', desc: 'Tick off 10 requirements', test: (s) => s.requirements >= 10 },
  { id: 'fifty-ticks', icon: '💪', name: 'Hard Worker', desc: 'Tick off 50 requirements', test: (s) => s.requirements >= 50 },
  { id: 'first-badge', icon: '🎖️', name: 'First Badge', desc: 'Finish your first badge', test: (s) => s.badgesDone >= 1 },
  { id: 'five-badges', icon: '🏅', name: 'Badge Collector', desc: 'Finish 5 badges', test: (s) => s.badgesDone >= 5 },
  { id: 'ten-badges', icon: '🎒', name: 'Full Sash', desc: 'Finish 10 badges', test: (s) => s.badgesDone >= 10 },
  { id: 'level-up', icon: '⭐', name: 'Moving Up', desc: 'Finish an advancement level', test: (s) => s.advDone >= 1 },
  { id: 'meeting-1', icon: '📋', name: 'Present!', desc: 'Log your first meeting', test: (s) => s.meetings >= 1 },
  { id: 'meeting-10', icon: '📅', name: 'Regular', desc: 'Log 10 meetings', test: (s) => s.meetings >= 10 },
  { id: 'streak-4', icon: '🔥', name: 'On a Roll', desc: 'Keep a 4-week streak', test: (s) => s.streak >= 4 },
  { id: 'streak-10', icon: '🌋', name: 'Unstoppable', desc: 'Keep a 10-week streak', test: (s) => s.streak >= 10 },
  { id: 'photo-1', icon: '📸', name: 'Say Cheese', desc: 'Add your first photo', test: (s) => s.photos >= 1 },
  { id: 'photo-20', icon: '🖼️', name: 'Photographer', desc: 'Add 20 photos', test: (s) => s.photos >= 20 },
  { id: 'plan-1', icon: '🗓️', name: 'Planner', desc: 'Finish a plan you made', test: (s) => s.plansDone >= 1 },
  { id: 'on-time-3', icon: '⏰', name: 'Right on Time', desc: 'Finish 3 plans by their deadline', test: (s) => s.onTime >= 3 },
  { id: 'busy', icon: '🧺', name: 'Busy Bee', desc: 'Work on 3 badges at once', test: (s) => s.started >= 3 },
];

function achievements(stats) {
  return ACHIEVEMENTS.map((a) => ({ ...a, unlocked: a.test(stats) }));
}

// The "Your Cubs journey" card on Home: age, time left in the section,
// progress through the advancement levels, and a friendly pace target.

import { html, ring, niceDate } from '../ui.js';
import { SECTIONS, shortName } from '../sections.js';
import { journey, ageText } from '../age.js';
import * as store from '../store.js';

const month = (d) => d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });

function paceText(j) {
  const need = j.neededPerMonth;
  const target = need <= 1 ? 'just 1 requirement a month' : `about ${Math.ceil(need)} requirements a month`;
  const recent = Math.round(j.recentPerMonth);
  const did = recent ? `You've been doing about ${recent} a month lately.` : '';
  switch (j.mood) {
    case 'done':
      return { icon: '🏆', text: `You've finished every advancement level in ${j.sec.name}. Amazing work!`, cls: 'good' };
    case 'over':
      return j.sec.next
        ? { icon: '🎉', text: `You're old enough to go up to ${SECTIONS[j.sec.next].name}! Chat to your leader about going up.`, cls: 'good' }
        : { icon: '🎉', text: `You've reached the end of your ${j.sec.name} years. Thank you for everything you've done!`, cls: 'good' };
    case 'unknown':
      return { icon: '🧭', text: `To work out your pace, the app needs each level's requirements from the Scout Wiki. Open each level once while the wiki is reachable.`, cls: '' };
    case 'ahead':
      return { icon: '🌟', text: `You're on track! Keep going at ${target} and you'll finish before you move up. ${did}`, cls: 'good' };
    case 'close':
      return { icon: '👍', text: `Nearly there! ${cap(target)} will finish your advancement in time. ${did}`, cls: '' };
    default:
      return { icon: '💪', text: `You can do it! ${cap(target)} will finish your advancement before you move up. Pick one to do this week.`, cls: 'push' };
  }
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function levelLine(l, sid, now) {
  const opensLater = l.opens && l.opens > now && l.status !== 'done';
  const dueSoon = l.due && l.status !== 'done' && l.due - now < 120 * 864e5;
  let when = '';
  if (l.status === 'done') when = `Finished ${niceDate(l.completedAt)}`;
  else if (opensLater) when = `Opens ${month(l.opens)}`;
  else if (l.due) when = `Finish before ${month(l.due)}`;
  const count = l.status === 'done' ? '' : l.total != null ? `${l.done} of ${l.total}` : '';
  const mark = l.status === 'done'
    ? html`<span class="lvl-mark done" aria-hidden="true">✔</span>`
    : l.started ? ring(l.total ? l.done / l.total : 0, 34) : html`<span class="lvl-mark ${opensLater ? 'locked' : ''}" aria-hidden="true">${opensLater ? '🔒' : '○'}</span>`;
  return html`<a class="lvl-row" href="#/page/${encodeURIComponent(l.title)}">
    ${mark}
    <span class="grow"><b>${shortName(l.title, sid)}</b>
      <small class="muted">${[count, when].filter(Boolean).join(' · ')}${l.note && !l.started ? html`<br>${l.note}` : ''}</small></span>
    ${dueSoon ? html`<span class="chip soon">Soon</span>` : ''}
  </a>`;
}

export async function journeyCard(profile) {
  const sec = SECTIONS[profile.section];
  const { levels, recentTicks } = await store.advancementTrack(profile.section);
  const j = journey(profile, levels, recentTicks);
  const now = new Date();

  if (j.needsBirth) {
    const done = levels.filter((l) => l.status === 'done').length;
    return html`<section class="card journey">
      <h2>Your ${sec.name} journey</h2>
      <p>${done} of ${levels.length} advancement levels finished.</p>
      <div class="banner">
        <p>🎂 Add your birth month to see how much time you have left in ${sec.name}, and how fast to go to finish your advancement.</p>
        <a class="btn primary" href="#/welcome">Add birth month</a>
      </div>
      <div class="lvl-list">${levels.map((l) => levelLine(l, sec.id, now))}</div>
    </section>`;
  }

  const pace = paceText(j);
  return html`<section class="card journey">
    <h2>Your ${sec.name} journey</h2>
    <p>You're <b>${ageText(j.age)}</b> old.
      ${j.tooOld ? '' : sec.next
        ? html`You go up to ${SECTIONS[sec.next].name} in <b>${j.timeLeft}</b> (around ${month(j.ageOutDate)}).`
        : html`You have <b>${j.timeLeft}</b> left in ${sec.name}.`}</p>
    <div class="timeline" aria-hidden="true">
      <span>${sec.ageFrom}</span>
      <div class="bar"><i style="width:${j.progressInSection * 100}%"></i><b style="left:${j.progressInSection * 100}%">${profile.avatar}</b></div>
      <span>${sec.ageOut}</span>
    </div>
    <div class="banner ${pace.cls}"><p>${pace.icon} ${pace.text}</p>
      ${!levels.some((l) => l.started) ? html`<p class="small">Already done some of these? Open a level and tap <b>“I already have it”</b> to add it with the date you finished.</p>` : ''}</div>
    <div class="lvl-list">${j.levels.map((l) => levelLine(l, sec.id, now))}</div>
    ${j.remaining ? html`<p class="muted small">${j.remaining} advancement requirement${j.remaining > 1 ? 's' : ''} left${j.unknown ? ', plus levels not loaded yet' : ''}.</p>` : ''}
  </section>`;
}

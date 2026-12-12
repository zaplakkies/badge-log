import { html, dialog, confirmBox, toast, niceDate, today, ring, blobUrl } from '../ui.js';
import { shortName } from '../sections.js';
import * as store from '../store.js';
import { checkRewards } from '../app.js';

/**
 * Log a meeting: the date, what happened, and which requirements were done
 * there. Ticking them here ticks them in the badge too.
 */
export async function meetingDialog() {
  const badges = (await store.allBadges()).filter((b) => b.status !== 'done' && b.items.some((i) => !i.done));
  const open = badges.flatMap((b) => b.items.filter((i) => !i.done).map((i) => ({ badge: b.title, itemId: i.id, text: i.text })));
  const f = await dialog(html`
    <h2>Log a meeting</h2>
    <label>Date<input type="date" name="date" required value="${today()}" max="${today()}"></label>
    <label>What did you do?<textarea name="notes" rows="3" maxlength="2000" placeholder="e.g. Learnt lashings, played a wide game"></textarea></label>
    ${open.length ? html`
      <fieldset class="pick-reqs"><legend>Did you finish any requirements? Tick them:</legend>
        ${badges.map((b) => html`
          <details><summary>${shortName(b.title, b.section)} <small class="muted">${b.items.filter((i) => !i.done).length} left</small></summary>
          ${open.map((o, n) => (o.badge === b.title ? html`
            <label class="tick small"><input type="checkbox" name="tick" value="${n}"><span>${o.text}</span></label>` : ''))}
          </details>`)}
      </fieldset>` : html`<p class="muted small">Add badges to your log to tick off requirements at meetings.</p>`}
  `.toString(), { submitLabel: 'Save meeting' });
  if (!f) return false;
  const ticks = f.getAll('tick').map((n) => open[Number(n)]).filter(Boolean).map(({ badge, itemId }) => ({ badge, itemId }));
  await store.logMeeting({ date: f.get('date'), notes: f.get('notes').trim(), ticks });
  toast(`Meeting logged${ticks.length ? `, ${ticks.length} ticked` : ''}`, '📋');
  return true;
}

export default async function logView({ rerender }) {
  const [badges, meetings, photos] = await Promise.all([store.allBadges(), store.allMeetings(), store.allPhotos()]);
  const working = badges.filter((b) => b.status !== 'done').sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const done = badges.filter((b) => b.status === 'done').sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));
  meetings.sort((a, b) => b.date.localeCompare(a.date));
  photos.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const row = (b) => {
    const p = store.badgeProgress(b);
    return html`<a class="item" href="#/page/${encodeURIComponent(b.title)}">
      ${b.status === 'done' ? html`<span class="emoji">🏅</span>` : ring(p.fraction, 40)}
      <span class="grow"><b>${shortName(b.title, b.section)}</b>
        <small class="muted">${b.status === 'done' ? `Finished ${niceDate(b.completedAt)}` : `${p.done} of ${p.total} done · started ${niceDate(b.startedAt)}`}</small></span>
      ${b.thumb ? html`<img class="thumb-sm" src="${b.thumb}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
    </a>`;
  };

  return {
    html: html`
      <h1>My log</h1>
      <div class="row wrap gap"><button class="btn primary" id="log-meeting">📋 Log a meeting</button>
        <a class="btn" href="#/logbook">📖 Make my logbook</a></div>

      <h2>In progress <small class="muted">${working.length}</small></h2>
      ${working.length ? html`<div class="list">${working.map(row)}</div>` : html`<p class="muted">Nothing yet. <a href="#/badges">Find a badge</a> to work on.</p>`}

      <h2>Finished <small class="muted">${done.length}</small></h2>
      ${done.length ? html`<div class="list">${done.map(row)}</div>` : html`<p class="muted">Your finished badges will show up here.</p>`}

      <h2>Meetings <small class="muted">${meetings.length}</small></h2>
      ${meetings.length ? html`<div class="list">${meetings.map((m) => html`
        <div class="item" data-meeting="${m.id}">
          <span class="emoji">📋</span>
          <span class="grow"><b>${niceDate(m.date)}</b>
            ${m.notes ? html`<small>${m.notes}</small>` : ''}
            ${m.ticks?.length ? html`<small class="muted">✅ ${m.ticks.length} requirement${m.ticks.length > 1 ? 's' : ''} ticked</small>` : ''}</span>
          <button class="icon-btn" data-del="${m.id}" aria-label="Delete meeting">🗑️</button>
        </div>`)}</div>` : html`<p class="muted">Log your meetings to build a streak 🔥</p>`}

      <h2>Photos <small class="muted">${photos.length}</small></h2>
      ${photos.length ? html`<div class="photo-grid">${photos.map((p) => html`
        <a class="photo" href="#/page/${encodeURIComponent(p.badge)}" title="${p.badge}"><img src="${blobUrl(p.blob)}" alt="Photo for ${p.badge}" loading="lazy"></a>`)}</div>`
        : html`<p class="muted">Add photos from a badge's checklist with 📷.</p>`}
    `,
    mount(root) {
      root.querySelector('#log-meeting').onclick = async () => {
        if (await meetingDialog()) { await checkRewards(); rerender(); }
      };
      root.querySelectorAll('[data-del]').forEach((b) => {
        b.onclick = async () => {
          if (await confirmBox('Delete this meeting? Requirements you ticked stay ticked.', 'Delete', true)) {
            await store.deleteMeeting(b.dataset.del);
            await checkRewards();
            rerender({ keepScroll: true });
          }
        };
      });
    },
  };
}

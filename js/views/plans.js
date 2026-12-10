import { html, dialog, confirmBox, toast, celebrate, niceDate, dueText, today, download } from '../ui.js';
import { shortName } from '../sections.js';
import * as store from '../store.js';
import { checkRewards } from '../app.js';
import { APP_NAME } from '../config.js';

async function planDialog() {
  const badges = (await store.allBadges()).filter((b) => b.status !== 'done');
  return dialog(html`
    <h2>New plan</h2>
    <label>What's your goal?<input name="title" required maxlength="100" placeholder="e.g. Finish my Hiking badge"></label>
    ${badges.length ? html`<label>For which badge? (optional)
      <select name="badge"><option value="">None</option>
        ${badges.map((b) => html`<option value="${b.title}">${shortName(b.title, b.section)}</option>`)}
      </select></label>` : ''}
    <label>Deadline<input type="date" name="due" required min="${today()}"></label>
    <label>Steps or notes (optional)<textarea name="notes" rows="3" maxlength="1000" placeholder="What do you need? Who can help?"></textarea></label>
  `.toString(), { submitLabel: 'Save plan' });
}

/** A calendar file so the deadline shows up in the phone's own calendar app. */
function icsFor(p) {
  const d = p.due.replace(/-/g, '');
  const next = new Date(p.due + 'T00:00');
  next.setDate(next.getDate() + 1);
  const end = `${next.getFullYear()}${String(next.getMonth() + 1).padStart(2, '0')}${String(next.getDate()).padStart(2, '0')}`;
  const escIcs = (s) => String(s || '').replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${APP_NAME}//EN`,
    'BEGIN:VEVENT', `UID:${p.id}@badge-log`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${escIcs('🎯 ' + p.title)}`, `DESCRIPTION:${escIcs(p.notes)}`,
    'BEGIN:VALARM', 'TRIGGER:-P2D', 'ACTION:DISPLAY', `DESCRIPTION:${escIcs(p.title)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
}

export default async function plansView({ rerender }) {
  const plans = await store.allPlans();
  const open = plans.filter((p) => !p.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const done = plans.filter((p) => p.done).sort((a, b) => b.doneAt.localeCompare(a.doneAt));

  const card = (p) => {
    const d = p.due && !p.done ? dueText(p.due) : null;
    return html`<div class="card plan ${p.done ? 'is-done' : ''}" data-id="${p.id}">
      <label class="tick">
        <input type="checkbox" data-act="done" ${p.done ? 'checked' : ''}>
        <span class="grow"><b>${p.title}</b>
          ${p.badge ? html`<a class="small" href="#/page/${encodeURIComponent(p.badge)}">${shortName(p.badge, store.sectionOf(p.badge))}</a>` : ''}</span>
      </label>
      ${p.notes ? html`<p class="small pre">${p.notes}</p>` : ''}
      <div class="row between">
        ${p.done
          ? html`<small class="muted">Done ${niceDate(p.doneAt)}${p.due && p.doneAt.slice(0, 10) <= p.due ? ' · on time ⏰' : ''}</small>`
          : html`<span class="chip ${d.cls}">${d.text} · ${niceDate(p.due)}</span>`}
        <span>
          ${!p.done ? html`<button class="icon-btn" data-act="cal" aria-label="Add to my calendar" title="Add to my calendar">📅</button>` : ''}
          <button class="icon-btn" data-act="del" aria-label="Delete plan">🗑️</button>
        </span>
      </div>
    </div>`;
  };

  return {
    html: html`
      <h1>My plans</h1>
      <p class="muted">Set your own goals and deadlines. Finishing on time earns bonus points ⏰</p>
      <button class="btn primary" id="new-plan">➕ New plan</button>
      <h2>To do <small class="muted">${open.length}</small></h2>
      ${open.length ? html`<div class="stack">${open.map(card)}</div>` : html`<p class="muted">No plans yet.</p>`}
      ${done.length ? html`<h2>Done <small class="muted">${done.length}</small></h2><div class="stack">${done.map(card)}</div>` : ''}
    `,
    mount(root) {
      root.querySelector('#new-plan').onclick = async () => {
        const f = await planDialog();
        if (!f) return;
        await store.savePlan({ title: f.get('title').trim(), badge: f.get('badge') || null, due: f.get('due'), notes: f.get('notes').trim() });
        toast('Plan saved', '🗓️');
        await checkRewards();
        rerender();
      };
      root.addEventListener('click', async (e) => {
        const el = e.target.closest('[data-act]');
        if (!el) return;
        const id = el.closest('[data-id]').dataset.id;
        const plan = plans.find((p) => p.id === id);
        if (el.dataset.act === 'done') {
          const p = await store.setPlanDone(id, el.checked);
          if (p.done) {
            const onTime = p.due && p.doneAt.slice(0, 10) <= p.due;
            if (onTime) celebrate();
            toast(onTime ? 'Done on time! +30 points' : 'Plan done! +15 points', onTime ? '⏰' : '✅');
          }
          await checkRewards();
          rerender({ keepScroll: true });
        } else if (el.dataset.act === 'cal') {
          download(`${plan.title.replace(/[^\w -]/g, '').slice(0, 40) || 'plan'}.ics`, new Blob([icsFor(plan)], { type: 'text/calendar' }));
        } else if (el.dataset.act === 'del') {
          if (await confirmBox('Delete this plan?', 'Delete', true)) {
            await store.deletePlan(id);
            await checkRewards();
            rerender({ keepScroll: true });
          }
        }
      });
    },
  };
}

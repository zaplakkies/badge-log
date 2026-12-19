import { html, ring, dueText, niceDate } from '../ui.js';
import * as store from '../store.js';
import { SECTIONS, shortName } from '../sections.js';
import { meetingDialog } from './log.js';
import { checkRewards } from '../app.js';
import { journeyCard } from './journey.js';
import { isInstalled } from './install.js';

export default async function home({ profile, rerender }) {
  const [summary, badges, plans, journey] = await Promise.all([store.progress(), store.allBadges(), store.allPlans(), journeyCard(profile)]);
  const sec = SECTIONS[profile.section];
  const lvl = summary.level;
  const working = badges.filter((b) => b.status !== 'done')
    .sort((a, b) => store.badgeProgress(b).fraction - store.badgeProgress(a).fraction);
  const upcoming = plans.filter((p) => !p.done && p.due).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 3);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return {
    html: html`
      <header class="hello">
        <span class="avatar">${profile.avatar}</span>
        <div><p class="muted">${greet},</p><h1>${profile.name}</h1></div>
      </header>

      <a class="card level-card" href="#/me">
        <div class="row between">
          <div><span class="lvl-icon">${lvl.icon}</span> <b>Level ${lvl.index}: ${lvl.name}</b></div>
          <b class="pts">${summary.points} pts</b>
        </div>
        <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(lvl.progress * 100)}"><i style="width:${lvl.progress * 100}%"></i></div>
        <p class="muted small">${lvl.next ? `${lvl.next.at - summary.points} points to ${lvl.next.name}` : 'Top level reached. Legend!'}</p>
        <div class="row gap stats">
          <span title="Weeks in a row with badge work or a meeting">🔥 ${summary.streak} week streak</span>
          <span>✅ ${summary.requirements} ticked</span>
          <span>🎖️ ${summary.badgesDone + summary.advDone} earned</span>
        </div>
      </a>

      ${journey}

      <div class="row gap quick">
        <button class="btn primary" id="log-meeting">📋 Log a meeting</button>
        <a class="btn" href="#/badges">🔍 Find a badge</a>
      </div>
      ${isInstalled() ? '' : html`<p class="install-hint"><a href="#/install">📲 Put Badge Log on your home screen</a> so it opens like an app and works at camp.</p>`}

      <p class="muted small">📒 This is your own log. It isn't sent to Scouts Digital: your leader records official advancement there.</p>

      <h2>Working on</h2>
      ${working.length ? html`<div class="list">${working.slice(0, 6).map((b) => {
        const p = store.badgeProgress(b);
        return html`<a class="item" href="#/page/${encodeURIComponent(b.title)}">
          ${ring(p.fraction, 44, p.total ? `${p.done}/${p.total}` : '')}
          <span class="grow"><b>${shortName(b.title, b.section)}</b><small class="muted">${b.kind === 'advancement' ? 'Advancement' : 'Badge'}</small></span>
          ${b.thumb ? html`<img class="thumb-sm" src="${b.thumb}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
        </a>`;
      })}</div>` : html`<div class="empty small"><p>You're not working on anything yet.</p>
        <a class="btn primary" href="#/badges">Start with your ${sec.name} advancement</a></div>`}

      <h2>Coming up</h2>
      ${upcoming.length ? html`<div class="list">${upcoming.map((p) => {
        const d = dueText(p.due);
        return html`<a class="item" href="#/plans"><span class="emoji">🗓️</span>
          <span class="grow"><b>${p.title}</b><small class="muted">${niceDate(p.due)}</small></span>
          <span class="chip ${d.cls}">${d.text}</span></a>`;
      })}</div>` : html`<p class="muted">No deadlines yet. <a href="#/plans">Make a plan</a> to stay on track.</p>`}
    `,
    mount(root) {
      root.querySelector('#log-meeting').onclick = async () => {
        if (await meetingDialog()) { await checkRewards(); rerender(); }
      };
    },
  };
}

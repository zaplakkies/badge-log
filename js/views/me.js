import { html, toast, confirmBox, download, today } from '../ui.js';
import { SECTIONS } from '../sections.js';
import { POINTS, LEVELS } from '../game.js';
import * as store from '../store.js';
import * as wiki from '../wiki.js';
import { sectionBadges } from './browse.js';
import { APP_NAME, REPO_URL } from '../config.js';
import { ageOn } from '../age.js';

export default async function me({ profile, rerender, go }) {
  const s = await store.progress();
  const sec = SECTIONS[profile.section];
  const unlocked = s.achievements.filter((a) => a.unlocked).length;
  const age = ageOn(profile.birth);
  let usage = '';
  try {
    const est = await navigator.storage.estimate();
    usage = `${(est.usage / 1048576).toFixed(1)} MB used on this device`;
  } catch { /* not supported */ }

  return {
    html: html`
      <header class="hello">
        <span class="avatar">${profile.avatar}</span>
        <div><h1>${profile.name}</h1><p class="muted">${sec.emoji} ${sec.name}${age ? ` · ${age.years} years old` : ''}</p></div>
        <a class="btn ghost small" href="#/welcome">Edit</a>
      </header>

      <div class="card level-card">
        <div class="row between"><b>${s.level.icon} Level ${s.level.index}: ${s.level.name}</b><b class="pts">${s.points} pts</b></div>
        <div class="bar"><i style="width:${s.level.progress * 100}%"></i></div>
        <div class="level-track">${LEVELS.map((l, i) => html`<span class="${i < s.level.index ? 'reached' : ''}" title="${l.name} (${l.at} pts)">${l.icon}</span>`)}</div>
      </div>

      <h2>Achievements <small class="muted">${unlocked} of ${s.achievements.length}</small></h2>
      <div class="ach-grid">${s.achievements.map((a) => html`
        <div class="ach ${a.unlocked ? 'on' : ''}" title="${a.desc}">
          <span class="ach-icon">${a.unlocked ? a.icon : '🔒'}</span><b>${a.name}</b><small>${a.desc}</small>
        </div>`)}</div>

      <details class="card">
        <summary><b>How to earn points</b></summary>
        <ul class="points-list">
          <li>✅ Tick off a requirement <b>+${POINTS.requirement}</b></li>
          <li>🎖️ Finish a badge <b>+${POINTS.badge}</b></li>
          <li>⭐ Finish an advancement level <b>+${POINTS.advancement}</b></li>
          <li>📋 Log a meeting <b>+${POINTS.meeting}</b></li>
          <li>📷 Add a photo to a requirement <b>+${POINTS.photo}</b></li>
          <li>🗓️ Finish a plan <b>+${POINTS.planDone}</b>, or <b>+${POINTS.planDone + POINTS.planOnTime}</b> if it's on time</li>
          <li>🔥 Do badge work or log a meeting every week to keep your streak</li>
        </ul>
      </details>

      <h2>Offline</h2>
      <div class="card stack">
        <p>Save all the ${sec.name} badges on this device so you can use them at camp without signal.</p>
        <button class="btn" id="offline">📥 Save ${sec.name} badges for offline</button>
        <p class="muted small" id="offline-status">${usage}</p>
      </div>

      <h2>Backup</h2>
      <div class="card stack">
        <p>Your log only lives on this device. Save a backup file now and then, so you don't lose it if your phone breaks.
          You can also send the file to your leader, or open it on a new phone.</p>
        <div class="row wrap gap">
          <button class="btn" id="export">💾 Save backup</button>
          <label class="btn">📂 Restore backup<input type="file" id="import" accept="application/json,.json" hidden></label>
        </div>
      </div>

      ${window.installPrompt ? html`<button class="btn primary" id="install">📲 Install ${APP_NAME} on this device</button>` : ''}
      <a class="btn" href="#/install">❓ How to install the app</a>

      <h2>About</h2>
      <div class="card stack small">
        <p><b>${APP_NAME}</b> is a free, open-source app made by volunteers. It is not an official SCOUTS South Africa app.</p>
        <p>Badge requirements and pictures come live from the <a href="${wiki.WIKI}" target="_blank" rel="noopener">SCOUTS South Africa Wiki</a> and are © SCOUTS South Africa. When the wiki can't be reached, the app uses a saved copy of the badge pages.</p>
        <p>🔒 <b>Privacy:</b> there are no accounts, no tracking and no adverts. Everything you add stays on this device. The app only talks to the Scout Wiki to load badges.</p>
        <p>✍️ Ticking things off here is your own log. It is <b>not</b> sent to Scouts Digital: your leader still checks, signs off and records badges there.</p>
        <p><a href="${REPO_URL}" target="_blank" rel="noopener">Source code</a></p>
      </div>

      <details class="danger-zone">
        <summary>Delete everything</summary>
        <p class="small">Removes your profile, log, photos and plans from this device. This can't be undone, so save a backup first.</p>
        <button class="btn danger" id="wipe">Delete all my data</button>
      </details>
    `,
    mount(root) {
      root.querySelector('#offline').onclick = async (e) => {
        const btn = e.currentTarget;
        const status = root.querySelector('#offline-status');
        btn.disabled = true;
        try {
          const titles = (await sectionBadges(sec)).flatMap((g) => g.badges.map((b) => b));
          let n = 0;
          for (const b of titles) {
            if (!(await wiki.isCached(b.title))) await wiki.page(b.title);
            // also warm the image cache
            if (b.thumb) fetch(b.thumb, { mode: 'no-cors' }).catch(() => {});
            status.textContent = `Saving… ${++n} of ${titles.length}`;
          }
          status.textContent = `✔ All ${titles.length} ${sec.name} badges saved for offline use.`;
        } catch {
          status.textContent = `Stopped: ${wiki.unreachable().short.toLowerCase()}. Try again later; what was saved is kept.`;
        }
        btn.disabled = false;
      };
      root.querySelector('#export').onclick = async () => {
        const blob = await store.exportBackup();
        const name = `badge-log-backup-${today()}.json`;
        const file = new File([blob], name, { type: 'application/json' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], title: name }); return; } catch (err) {
            if (err.name === 'AbortError') return;
          }
        }
        download(name, blob);
      };
      root.querySelector('#import').onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (!(await confirmBox('Restoring replaces everything currently in the app with the backup. Continue?', 'Restore', true))) return;
        try {
          await store.importBackup(file);
          toast('Backup restored', '📂');
          go('#/');
        } catch (err) {
          toast(err.message || 'That file could not be read', '⚠️');
        }
      };
      const install = root.querySelector('#install');
      if (install) install.onclick = async () => {
        window.installPrompt.prompt();
        await window.installPrompt.userChoice;
        window.installPrompt = null;
        rerender();
      };
      root.querySelector('#wipe').onclick = async () => {
        if (await confirmBox('Really delete everything? This cannot be undone.', 'Delete everything', true)) {
          await store.wipeEverything();
          go('#/welcome');
        }
      };
    },
  };
}

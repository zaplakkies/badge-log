import { getKV, setKV, requestPersistentStorage } from './db.js';
import * as store from './store.js';
import { $, toast, celebrate, releaseUrls, html } from './ui.js';
import { APP_NAME } from './config.js';

import welcome from './views/welcome.js';
import home from './views/home.js';
import browse from './views/browse.js';
import badge from './views/badge.js';
import log from './views/log.js';
import plans from './views/plans.js';
import me from './views/me.js';
import logbook from './views/logbook.js';
import install from './views/install.js';

const routes = [
  [/^#\/welcome$/, welcome],
  [/^#\/?$/, home],
  [/^#\/badges(?:\/(\w+))?$/, browse],
  [/^#\/page\/(.+)$/, badge],
  [/^#\/log$/, log],
  [/^#\/logbook(?:\/(.+))?$/, logbook],
  [/^#\/plans$/, plans],
  [/^#\/me$/, me],
  [/^#\/install$/, install],
];

const view = $('#view');
let rendering = 0;

export function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

export async function render(opts = {}) {
  const token = ++rendering;
  const keepScroll = opts.keepScroll === true;
  const scrollY = window.scrollY;
  const hash = location.hash || '#/';
  const profile = await store.getProfile();
  if (!profile && hash !== '#/welcome') return go('#/welcome');

  let match = null;
  let handler = home;
  for (const [re, fn] of routes) {
    match = hash.match(re);
    if (match) { handler = fn; break; }
  }
  const params = match ? match.slice(1).map((p) => (p ? decodeURIComponent(p) : p)) : [];

  document.body.dataset.section = profile?.section || 'scout';
  document.querySelectorAll('nav.tabs a').forEach((a) => {
    const tab = a.getAttribute('href');
    const active = tab === '#/' ? hash === '#/' || hash === '#' : hash.startsWith(tab);
    a.classList.toggle('active', active);
    if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  $('nav.tabs').hidden = hash === '#/welcome';

  releaseUrls();
  const ctx = { profile, params, go, rerender: render, isCurrent: () => token === rendering };
  // Show a loading message if the screen takes a moment (first visit, slow signal).
  const slow = keepScroll ? null : setTimeout(() => {
    if (token === rendering) view.innerHTML = '<div class="empty"><p class="big spin">🧭</p><p class="muted">Loading from the Scout Wiki…</p></div>';
  }, 250);
  try {
    const out = await handler(ctx);
    clearTimeout(slow);
    if (token !== rendering) return;
    if (out !== undefined) {
      // A fresh element each time, so event handlers from the previous
      // screen are thrown away with it instead of piling up.
      const screen = document.createElement('div');
      screen.className = 'screen';
      screen.innerHTML = String(out.html ?? out);
      view.replaceChildren(screen);
      out.mount?.(screen);
    }
    if (keepScroll) window.scrollTo(0, scrollY);
    else {
      window.scrollTo(0, 0);
      view.focus({ preventScroll: true });
    }
  } catch (err) {
    clearTimeout(slow);
    console.error(err);
    if (token !== rendering) return;
    view.innerHTML = String(html`<div class="empty"><p class="big">😕</p>
      <p>Something went wrong.</p><p class="muted">${err.message}</p>
      <button class="btn" data-reload>Try again</button></div>`);
  }
}

/** After the scout does something, celebrate new levels and achievements. */
export async function checkRewards() {
  const s = await store.progress();
  const lastLevel = await getKV('lastLevel', 1);
  if (s.level.index > lastLevel) {
    celebrate();
    toast(`Level up! You're now a ${s.level.name}`, s.level.icon);
  }
  if (s.level.index !== lastLevel) await setKV('lastLevel', s.level.index);
  const fresh = await store.newAchievements(s);
  fresh.forEach((a, i) => setTimeout(() => toast(`Achievement: ${a.name}`, a.icon), 700 * (i + (s.level.index > lastLevel ? 1 : 0))));
  updatePoints(s);
  return s;
}

function updatePoints(s) {
  const el = $('#points');
  if (el) el.textContent = `${s.level.icon} ${s.points}`;
}

window.addEventListener('hashchange', render);
// "Try again" buttons on error screens (inline onclick is blocked by our security policy).
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-reload]')) render();
});
document.title = APP_NAME;

(async () => {
  render();
  store.progress().then(updatePoints).catch(() => {});
  requestPersistentStorage();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('Offline support unavailable', e));
  }
})();

// Let screens offer "Install app" when the browser supports it.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.installPrompt = e;
});

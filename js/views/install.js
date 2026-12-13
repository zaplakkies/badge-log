// "How to install" help: steps for the device in hand first, the rest folded.

import { html, raw } from '../ui.js';
import { APP_NAME } from '../config.js';

export function isInstalled() {
  return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

function detect() {
  const ua = navigator.userAgent;
  const iPad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (/iPhone|iPod/.test(ua) || iPad) return /CriOS|FxiOS|EdgiOS/.test(ua) ? 'ios-other' : 'ios';
  if (/Android/.test(ua)) return /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox/.test(ua) ? 'firefox' : 'android';
  return 'computer';
}

const GUIDES = {
  android: {
    title: 'Android phone or tablet (Chrome)',
    steps: [
      'Open this page in <b>Chrome</b>.',
      'Tap the <b>⋮</b> menu (top right).',
      'Tap <b>Install app</b>. On some devices it says <b>Add to home screen</b>, then <b>Install</b>.',
      `Confirm. ${APP_NAME} appears on your home screen and in your app list.`,
    ],
    tip: 'If you only see <b>Add to home screen</b> with no Install option, that is fine: tap it, then <b>Add</b>. It makes a shortcut that opens the same app. If neither option is in the menu, see <b>Can\u2019t install it?</b> below.',
  },
  samsung: {
    title: 'Samsung Internet',
    steps: [
      'Tap the <b>☰</b> menu (bottom right).',
      'Tap <b>Add page to</b>, then <b>Home screen</b>.',
      'Tap <b>Add</b>.',
    ],
  },
  firefox: {
    title: 'Firefox on Android',
    steps: ['Tap the <b>⋮</b> menu.', 'Tap <b>Install</b> or <b>Add to Home screen</b>.', 'Tap <b>Add</b>.'],
  },
  ios: {
    title: 'iPhone or iPad (Safari)',
    steps: [
      'Open this page in <b>Safari</b>.',
      'Tap the <b>Share</b> button (a square with an arrow pointing up). On iPad it is at the top; on iPhone at the bottom.',
      'Scroll down and tap <b>Add to Home Screen</b>.',
      'Tap <b>Add</b>.',
    ],
    tip: 'On newer iPhones and iPads you can also do this from Chrome: Share ↑ → Add to Home Screen. If you don’t see it, use Safari.',
  },
  'ios-other': {
    title: 'iPhone or iPad (Chrome or another browser)',
    steps: [
      'Tap the <b>Share</b> button ↑ (in the address bar or the menu).',
      'Tap <b>Add to Home Screen</b>, then <b>Add</b>.',
      'If that option is missing, open this page in <b>Safari</b> and follow the Safari steps.',
    ],
  },
  computer: {
    title: 'Computer (Chrome or Edge)',
    steps: [
      'Look for the <b>install icon</b> at the right end of the address bar (a screen with a down arrow).',
      'Or open the <b>⋮</b> / <b>…</b> menu and choose <b>Install Badge Log</b> (in Chrome it may be under <b>Cast, save and share</b>).',
      'Click <b>Install</b>.',
    ],
  },
};

const ORDER = ['android', 'ios', 'samsung', 'ios-other', 'firefox', 'computer'];

const guide = (g) => html`<ol class="steps">${g.steps.map((s) => html`<li>${raw(s)}</li>`)}</ol>
  ${g.tip ? html`<p class="note">${raw(g.tip)}</p>` : ''}`;

export default async function install() {
  const here = detect();
  const others = ORDER.filter((k) => k !== here);
  return {
    html: html`
      <a class="back" href="#/me">‹ Me</a>
      <h1>Install ${APP_NAME}</h1>
      ${isInstalled()
        ? html`<div class="banner good"><p>✅ You're using the installed app. Nothing more to do!</p></div>`
        : html`<p>Installing puts ${APP_NAME} on your home screen like any other app. It opens full screen and works at camp without internet.
          It's free, there's no app store, and it takes a few seconds.</p>`}

      ${window.installPrompt && !isInstalled() ? html`
        <div class="card stack"><p><b>Quickest way:</b> this device can install it in one tap.</p>
          <button class="btn primary" id="install-now">📲 Install now</button></div>` : ''}

      <section class="card">
        <h2>${GUIDES[here].title}</h2>
        ${guide(GUIDES[here])}
      </section>

      <section class="card">
        <h2>Can't install it?</h2>
        <ul class="help">
          <li><b>Use the right browser.</b> On Android use Chrome; on iPhone and iPad use Safari. Pages opened inside other apps
            (WhatsApp, Facebook, email) can't be installed: tap <b>⋮</b> → <b>Open in Chrome</b> (or Safari) first.</li>
          <li><b>Not in private or incognito mode.</b> Installing is switched off there, and nothing you add would be kept.</li>
          <li><b>Give it a moment.</b> On the very first visit Chrome may only show <b>Add to home screen</b>. Browse a few screens,
            then look in the menu again.</li>
          <li><b>Chrome shows neither option? (child accounts / Family Link)</b> On tablets set up for a child with
            Family Link, Chrome can hide <b>Install app</b> and <b>Add to home screen</b> for every website. Another browser
            usually still works: use <b>Samsung Internet</b> (☰ → <b>Add page to</b> → <b>Home screen</b>). It comes with Samsung
            devices and is free on Google Play for other Android tablets (a parent approves the download in Family Link).
            <b>Firefox</b> also works. Start using ${APP_NAME} in that browser from the beginning, because your log is kept
            per browser (or move it with a backup, see below).</li>
          <li><b>Google Kids Space</b> only shows apps installed from Google Play, so a home-screen shortcut won't appear
            inside Kids Space. Use ${APP_NAME} with Kids Space switched off for now.</li>
          <li><b>School or work devices</b> are often locked down the same way. Ask whoever manages the device.</li>
          <li><b>Still stuck?</b> You don't have to install it. Everything works in the browser too: just bookmark this page.
            Your log is saved in that browser on this device, so keep using the same one.</li>
        </ul>
      </section>

      <details class="more">
        <summary>Steps for other devices</summary>
        ${others.map((k) => html`<section><h3>${GUIDES[k].title}</h3>${guide(GUIDES[k])}</section>`)}
      </details>

      <section class="card">
        <h2>Already started in the browser?</h2>
        <p>Your log is kept by the browser you used.</p>
        <ul class="help">
          <li><b>Android and computers:</b> the installed app shares the browser's storage, so your log is already there.</li>
          <li><b>iPhone and iPad:</b> the home-screen app has its own storage and starts empty. Before installing, go to
            <a href="#/me">Me</a> → <b>Save backup</b>, then open the new app and use <b>Restore backup</b>.</li>
          <li>Moving to a different browser or device works the same way: save a backup, then restore it there.</li>
        </ul>
      </section>`,
    mount(root) {
      const b = root.querySelector('#install-now');
      if (b) b.onclick = async () => {
        window.installPrompt.prompt();
        await window.installPrompt.userChoice;
        window.installPrompt = null;
        location.reload();
      };
    },
  };
}

import { html, $ } from '../ui.js';
import { SECTION_LIST } from '../sections.js';
import { APP_NAME } from '../config.js';
import * as store from '../store.js';

const AVATARS = ['🦁', '🐺', '🦊', '🐻', '🦉', '🦅', '🐢', '🐬', '🦓', '🐘', '🦒', '🐆'];

export default async function welcome({ profile, go }) {
  const p = profile || {};
  return {
    html: html`
      <section class="welcome">
        <p class="big">🏕️</p>
        <h1>${profile ? 'Edit your profile' : `Welcome to ${APP_NAME}`}</h1>
        <p class="lead">Find badges, tick off what you've done, add photos, and plan what's next.</p>
        <form id="welcome-form" class="card stack">
          <label>What should we call you?
            <input name="name" required maxlength="30" autocomplete="nickname" value="${p.name || ''}" placeholder="Your first name or nickname">
          </label>
          <fieldset>
            <legend>Which section are you in?</legend>
            <div class="choice-grid">
              ${SECTION_LIST.map((s) => html`
                <label class="choice" style="--c:${s.color}">
                  <input type="radio" name="section" value="${s.id}" required ${p.section === s.id ? 'checked' : ''}>
                  <span class="emoji">${s.emoji}</span>
                  <b>${s.name}</b>
                  <small>ages ${s.ages}</small>
                </label>`)}
            </div>
          </fieldset>
          <fieldset>
            <legend>Pick your trail buddy</legend>
            <div class="avatar-grid">
              ${AVATARS.map((a, i) => html`
                <label class="avatar-pick"><input type="radio" name="avatar" value="${a}" ${(p.avatar ? p.avatar === a : i === 0) ? 'checked' : ''}><span>${a}</span></label>`)}
            </div>
          </fieldset>
          <p class="note">🔒 Everything you add stays on this device. There's no account and nothing is uploaded.</p>
          <button class="btn primary big-btn">${profile ? 'Save' : "Let's go!"}</button>
        </form>
      </section>`,
    mount(root) {
      $('#welcome-form', root).addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = new FormData(e.target);
        await store.saveProfile({
          ...p,
          name: f.get('name').trim(),
          section: f.get('section'),
          avatar: f.get('avatar'),
          createdAt: p.createdAt || new Date().toISOString(),
        });
        go('#/');
      });
    },
  };
}

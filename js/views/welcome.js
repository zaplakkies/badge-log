import { html, $, confirmBox } from '../ui.js';
import { ageOn } from '../age.js';
import { SECTION_LIST } from '../sections.js';
import { APP_NAME } from '../config.js';
import * as store from '../store.js';

const AVATARS = ['🦁', '🐺', '🦊', '🐻', '🦉', '🦅', '🐢', '🐬', '🦓', '🐘', '🦒', '🐆'];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default async function welcome({ profile, go }) {
  const p = profile || {};
  const [bYear, bMonth] = (p.birth || '').split('-');
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 31 }, (_, i) => thisYear - 4 - i); // ages 4 to 35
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
            <legend>When were you born?</legend>
            <div class="row gap">
              <select name="birthMonth" required aria-label="Birth month">
                <option value="">Month</option>
                ${MONTHS.map((m, i) => html`<option value="${String(i + 1).padStart(2, '0')}" ${bMonth === String(i + 1).padStart(2, '0') ? 'selected' : ''}>${m}</option>`)}
              </select>
              <select name="birthYear" required aria-label="Birth year">
                <option value="">Year</option>
                ${years.map((y) => html`<option value="${y}" ${bYear === String(y) ? 'selected' : ''}>${y}</option>`)}
              </select>
            </div>
            <small class="muted">Only month and year. It stays on this device and is used to show how much time you have left in your section.</small>
          </fieldset>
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
        const birth = `${f.get('birthYear')}-${f.get('birthMonth')}`;
        const section = f.get('section');
        const sec = SECTION_LIST.find((s) => s.id === section);
        const age = ageOn(birth);
        if (age && (age.total < sec.ageFrom - 1 || age.total >= sec.ageOut + 1)) {
          const ok = await confirmBox(`That makes you ${age.years}. ${sec.name} is usually for ages ${sec.ages}. Is that right?`, 'Yes, save');
          if (!ok) return;
        }
        await store.saveProfile({
          ...p,
          name: f.get('name').trim(),
          birth,
          section,
          avatar: f.get('avatar'),
          createdAt: p.createdAt || new Date().toISOString(),
        });
        go('#/');
      });
    },
  };
}

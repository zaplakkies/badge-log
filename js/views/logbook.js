// Logbook helper: everything a scout needs to write (or print) a logbook,
// e.g. for Leaping Wolf or a Springbok expedition. Badges and levels in date
// order, each requirement with the date it was done, notes, and photos that
// can be copied, saved or shared.

import { html, $, toast, niceDate, blobUrl, download, dialog } from '../ui.js';
import { SECTIONS, shortName } from '../sections.js';
import * as store from '../store.js';

// What to include; kept while the app is open.
const opts = { reqs: true, notes: true, photos: true, meetings: false };

const day = (iso) => (iso ? niceDate(iso) : '');
const fileSafe = (s) => s.replace(/[^\w-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'photo';
const isoDay = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
// A badge "started" on its first ticked requirement if that is earlier than
// the day it was added to the app (catching up on old work).
const started = (b) => [b.startedAt, ...b.items.map((i) => i.doneAt)].filter(Boolean).sort()[0] || '';
// The date that places a badge in the logbook: when it was finished, or started.
const when = (b) => b.completedAt || started(b);

function photoName(b, p, n) {
  const it = b.items.find((i) => i.id === p.itemId);
  const date = it?.doneAt || b.completedAt || p.createdAt;
  return `${fileSafe(shortName(b.title, b.section))}-${isoDay(date)}-${n}.jpg`;
}

/** Plain text for one badge, for pasting into a document. */
function badgeText(b, photos) {
  const lines = [];
  const name = shortName(b.title, b.section);
  lines.push(name.toUpperCase());
  lines.push(b.status === 'done' ? `Finished: ${day(b.completedAt)}` : `Started: ${day(started(b))} (still in progress)`);
  if (opts.reqs) {
    let group = null;
    b.items.forEach((it, i) => {
      if (it.group && it.group !== group) { group = it.group; lines.push('', group); }
      const mark = it.done ? `✔ ${day(it.doneAt)}` : '☐ not yet';
      lines.push(`${i + 1}. ${it.text} (${mark})`);
      for (const x of it.sub || []) lines.push(`   - ${x}`);
      if (opts.notes && it.note) lines.push(`   Note: ${it.note}`);
    });
  }
  if (opts.photos && photos.length) lines.push('', `Photos: ${photos.length}`);
  return lines.join('\n');
}

function summaryText(badges) {
  return badges.map((b) => `${shortName(b.title, b.section)} (${b.kind === 'advancement' ? 'advancement' : 'badge'}): ${b.status === 'done' ? `finished ${day(b.completedAt)}` : `started ${day(started(b))}, in progress`}`).join('\n');
}

async function copyText(text, what) {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${what} copied. Paste it into your logbook.`, '📋');
  } catch {
    // Clipboard blocked: show the text so it can be selected by hand.
    await dialog(html`<h2>Copy this</h2><textarea rows="12" readonly>${text}</textarea>`.toString(), { submitLabel: 'Done' });
  }
}

/** Copy a photo so it can be pasted into another app. Clipboards only take PNG. */
async function copyPhoto(blob) {
  try {
    const bmp = await createImageBitmap(blob);
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    c.getContext('2d').drawImage(bmp, 0, 0);
    const png = await new Promise((r) => c.toBlob(r, 'image/png'));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    toast('Photo copied. Paste it into your logbook.', '📋');
    return true;
  } catch {
    toast("This device can't copy photos. Use Save instead.", '💾');
    return false;
  }
}

/** Save photos: share sheet on phones (Save to Photos/Files), else downloads. */
async function savePhotos(list) {
  const files = list.map(({ blob, name }) => new File([blob], name, { type: blob.type || 'image/jpeg' }));
  if (navigator.canShare && navigator.canShare({ files })) {
    try { await navigator.share({ files }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  for (const f of files) {
    download(f.name, f);
    await new Promise((r) => setTimeout(r, 400)); // browsers block rapid multiple downloads
  }
  toast(files.length > 1 ? `${files.length} photos saved` : 'Photo saved', '💾');
}

export default async function logbook({ profile, params, rerender }) {
  const focus = params[0] || 'all';
  const [all, photos, meetings] = await Promise.all([store.allBadges(), store.allPhotos(), store.allMeetings()]);
  const sec = SECTIONS[profile.section];

  let badges = all;
  if (focus === 'advancement') badges = all.filter((b) => b.kind === 'advancement');
  else if (focus !== 'all') badges = all.filter((b) => b.title === focus);
  badges = [...badges].sort((a, b) => when(a).localeCompare(when(b)));

  const photosOf = (b) => photos.filter((p) => p.badge === b.title).sort((x, y) => x.createdAt.localeCompare(y.createdAt));
  const reqLabel = new Map();
  for (const b of all) b.items.forEach((it, i) => reqLabel.set(`${b.title}|${it.id}`, i + 1));
  const shownMeetings = opts.meetings ? [...meetings].sort((a, b) => a.date.localeCompare(b.date)) : [];
  const title = focus === 'all' ? 'My logbook' : focus === 'advancement' ? 'My advancement logbook' : `${shortName(focus, store.sectionOf(focus, profile.section))} logbook`;

  const entry = (b) => {
    const ph = photosOf(b);
    let group = null;
    return html`<article class="lb-entry" data-title="${b.title}">
      <header class="row between gap">
        <div>
          <h2>${shortName(b.title, b.section)}</h2>
          <p class="muted small">${b.kind === 'advancement' ? 'Advancement' : 'Badge'} ·
            ${b.status === 'done' ? html`<b>Finished ${day(b.completedAt)}</b>` : html`Started ${day(started(b))}, in progress`}</p>
        </div>
        <button class="btn small no-print" data-act="copy-badge">📋 Copy</button>
      </header>
      ${opts.reqs ? html`<ol class="lb-reqs">${b.items.map((it) => {
        const head = it.group && it.group !== group ? (group = it.group) : null;
        const itemPhotos = opts.photos ? ph.filter((p) => p.itemId === it.id) : [];
        return html`${head ? html`<li class="lb-group">${head}</li>` : ''}
          <li class="${it.done ? 'done' : 'todo'}">
            <span class="lb-date">${it.done ? day(it.doneAt) : 'not yet'}</span>
            <span>${it.text}
              ${it.sub?.length ? html`<ul class="lb-sub">${it.sub.map((x) => html`<li>${x}</li>`)}</ul>` : ''}
              ${opts.notes && it.note ? html`<span class="lb-note">${it.note}</span>` : ''}
              ${itemPhotos.length ? html`<span class="lb-photos">${itemPhotos.map((p) => html`
                <button class="photo" data-act="photo" data-photo="${p.id}"><img src="${blobUrl(p.blob)}" alt="Photo for: ${it.text.slice(0, 60)}"></button>`)}</span>` : ''}
            </span>
          </li>`;
      })}</ol>` : ''}
      ${opts.photos && ph.some((p) => !p.itemId || !opts.reqs) ? html`
        <div class="lb-photos">${ph.filter((p) => !p.itemId || !opts.reqs).map((p) => html`
          <button class="photo" data-act="photo" data-photo="${p.id}"><img src="${blobUrl(p.blob)}" alt="Photo for ${shortName(b.title, b.section)}"></button>`)}</div>` : ''}
      ${opts.photos && ph.length > 1 ? html`<button class="btn small no-print" data-act="save-all">💾 Save all ${ph.length} photos</button>` : ''}
    </article>`;
  };

  return {
    html: html`
      <a class="back no-print" href="#/log">‹ My log</a>
      <h1>${title}</h1>
      <p class="muted no-print">Everything you need for your logbook: what you did, when you did it, your notes and photos.
        Copy it into a document, save your photos, or print it.</p>

      <div class="card stack no-print lb-controls">
        <label>Show
          <select id="focus">
            <option value="all" ${focus === 'all' ? 'selected' : ''}>Everything in my log</option>
            <option value="advancement" ${focus === 'advancement' ? 'selected' : ''}>Advancement levels only</option>
            ${[...all].sort((a, b) => a.title.localeCompare(b.title)).map((b) => html`
              <option value="${b.title}" ${focus === b.title ? 'selected' : ''}>${shortName(b.title, b.section)}${b.status === 'done' ? ' ✔' : ''}</option>`)}
          </select>
        </label>
        <div class="row wrap gap lb-opts">
          ${[['reqs', 'Requirements'], ['notes', 'Notes'], ['photos', 'Photos'], ['meetings', 'Meetings']].map(([k, label]) => html`
            <label class="check"><input type="checkbox" data-opt="${k}" ${opts[k] ? 'checked' : ''}> ${label}</label>`)}
        </div>
        <div class="row wrap gap">
          <button class="btn primary" data-act="print">🖨️ Print or save as PDF</button>
          <button class="btn" data-act="copy-all">📋 Copy all text</button>
        </div>
      </div>

      ${badges.length ? html`
        <section class="lb-summary">
          <div class="row between gap"><h2>Badges and dates</h2>
            <button class="btn small no-print" data-act="copy-summary">📋 Copy</button></div>
          <table>
            <thead><tr><th>Badge</th><th>Type</th><th>Date</th></tr></thead>
            <tbody>${badges.map((b) => html`<tr>
              <td>${shortName(b.title, b.section)}</td>
              <td>${b.kind === 'advancement' ? 'Advancement' : 'Badge'}</td>
              <td>${b.status === 'done' ? day(b.completedAt) : html`<span class="muted">in progress</span>`}</td>
            </tr>`)}</tbody>
          </table>
        </section>
        ${badges.map(entry)}` : html`
        <div class="empty small"><p>Nothing in your log yet.</p>
          <a class="btn primary" href="#/badges/${sec.id}">Find a badge</a></div>`}

      ${shownMeetings.length ? html`<section class="lb-entry">
        <h2>Meetings</h2>
        <ol class="lb-reqs">${shownMeetings.map((m) => html`<li class="done">
          <span class="lb-date">${niceDate(m.date)}</span>
          <span>${m.notes || 'Meeting'}${m.ticks?.length ? html`<span class="lb-note">Ticked: ${m.ticks.map((t) => `${shortName(t.badge, store.sectionOf(t.badge))} #${reqLabel.get(`${t.badge}|${t.itemId}`) || '?'}`).join(', ')}</span>` : ''}</span>
        </li>`)}</ol>
      </section>` : ''}

      <p class="credit">${profile.name} · printed from Badge Log on ${niceDate(new Date().toISOString())}.
        Badge requirements © SCOUTS South Africa.</p>`,

    mount(root) {
      $('#focus', root).onchange = (e) => {
        location.hash = e.target.value === 'all' ? '#/logbook' : '#/logbook/' + encodeURIComponent(e.target.value);
      };
      root.querySelectorAll('[data-opt]').forEach((c) => {
        c.onchange = () => { opts[c.dataset.opt] = c.checked; rerender({ keepScroll: true }); };
      });
      root.addEventListener('click', async (e) => {
        const el = e.target.closest('[data-act]');
        if (!el) return;
        const entryEl = el.closest('[data-title]');
        const b = entryEl ? badges.find((x) => x.title === entryEl.dataset.title) : null;
        switch (el.dataset.act) {
          case 'print':
            return window.print();
          case 'copy-summary':
            return copyText(summaryText(badges), 'Badge list');
          case 'copy-badge':
            return copyText(badgeText(b, photosOf(b)), shortName(b.title, b.section));
          case 'copy-all':
            return copyText([summaryText(badges), ...badges.map((x) => badgeText(x, photosOf(x)))].join('\n\n────────\n\n'), 'Logbook');
          case 'save-all': {
            const ph = photosOf(b);
            return savePhotos(ph.map((p, i) => ({ blob: p.blob, name: photoName(b, p, i + 1) })));
          }
          case 'photo': {
            const p = photos.find((x) => x.id === el.dataset.photo);
            const owner = all.find((x) => x.title === p.badge);
            const n = photosOf(owner).indexOf(p) + 1;
            const it = owner.items.find((i) => i.id === p.itemId);
            return photoDialog(p, owner, it, photoName(owner, p, n));
          }
        }
      });
    },
  };
}

/** Big photo with Copy / Save buttons. */
async function photoDialog(p, b, item, name) {
  const dlg = document.createElement('dialog');
  dlg.className = 'sheet';
  dlg.innerHTML = String(html`<div class="stack">
    <img class="photo-full" src="${blobUrl(p.blob)}" alt="">
    <p class="small"><b>${shortName(b.title, b.section)}</b>${item?.doneAt ? ` · done ${niceDate(item.doneAt)}` : ''}
      ${item ? html`<br><span class="muted">${item.text}</span>` : ''}</p>
    <div class="row wrap gap end">
      <button class="btn" data-x="close">Close</button>
      ${'ClipboardItem' in window ? html`<button class="btn" data-x="copy">📋 Copy</button>` : ''}
      <button class="btn primary" data-x="save">💾 Save</button>
    </div></div>`);
  document.body.append(dlg);
  dlg.addEventListener('close', () => dlg.remove());
  dlg.addEventListener('click', async (e) => {
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'close') dlg.close();
    if (x === 'copy') { if (await copyPhoto(p.blob)) dlg.close(); }
    if (x === 'save') { await savePhotos([{ blob: p.blob, name }]); dlg.close(); }
  });
  dlg.showModal();
}

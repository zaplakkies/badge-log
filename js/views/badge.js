import { html, raw, $, toast, celebrate, dialog, confirmBox, shrinkImage, blobUrl, niceDate, today } from '../ui.js';
import { SECTIONS, shortName } from '../sections.js';
import * as wiki from '../wiki.js';
import * as store from '../store.js';
import { checkRewards } from '../app.js';

let tab = 'checklist';
let lastTitle = '';
// The day new ticks are dated. Today unless the scout is catching up on
// older work; it stays set while they move between badges, until the app
// is reopened or they switch back.
let tickDay = today();

/** Ask for a date the scout did something. Resolves YYYY-MM-DD or null. */
async function askDate(heading, text, value, profile) {
  const min = profile?.birth ? profile.birth + '-01' : '2000-01-01';
  const f = await dialog(html`<h2>${heading}</h2>${text ? html`<p class="muted">${text}</p>` : ''}
    <label>Date<input type="date" name="day" required value="${value || today()}" min="${min}" max="${today()}"></label>`.toString(),
  { submitLabel: 'Save' });
  return f ? f.get('day') : null;
}

export default async function badgeView(ctx) {
  const title = ctx.params[0];
  if (title !== lastTitle) { tab = 'checklist'; lastTitle = title; }

  const mine = await store.getBadge(title);
  let page = null;
  let error = null;
  try {
    page = await store.loadPage(title);
  } catch (e) {
    error = e;
  }
  if (!page && !mine) {
    // The wiki answered but has no such page (vs. no connection at all).
    const missing = error && !(error instanceof TypeError);
    return html`<a class="back" href="#/badges">‹ Badges</a>
      <div class="empty"><p class="big">${missing ? '🤷' : wiki.unreachable().icon}</p><p>Couldn't load “${title}”.</p>
      <p class="muted">${missing
        ? "The Scout Wiki doesn't have this page. It may have been renamed or removed."
        : `This page hasn't been saved on this device yet. ${wiki.unreachable().text}`}</p>
      ${missing ? html`<a class="btn" href="#/badges">Back to badges</a>` : html`<button class="btn" data-reload>Try again</button>`}</div>`;
  }

  const sid = mine?.section || store.sectionOf(title, ctx.profile.section);
  const sec = SECTIONS[sid] || SECTIONS[ctx.profile.section];
  let thumb = mine?.thumb || null;
  if (!thumb) {
    try { thumb = (await wiki.thumbnails([title])).map[title] || null; } catch { /* offline */ }
  }
  const photos = mine ? await store.photosFor(title) : [];
  const items = mine ? mine.items : (page?.requirements || []).map((r) => ({ ...r, done: false }));
  const prog = mine ? store.badgeProgress(mine) : { done: 0, total: items.length, fraction: 0 };
  const allDone = mine && prog.total > 0 && prog.done === prog.total && mine.status !== 'done';
  const kind = store.kindOf(title);

  // Group items under their headings, keeping wiki order.
  const groups = [];
  for (const it of items) {
    let g = groups.find((x) => x.name === it.group);
    if (!g) groups.push((g = { name: it.group, items: [] }));
    g.items.push(it);
  }

  const itemPhotos = (id) => photos.filter((p) => p.itemId === id);

  if (tickDay > today()) tickDay = today();
  const pastDay = tickDay !== today();
  const dateBar = mine && mine.status !== 'done' && items.length ? html`
    <div class="date-bar ${pastDay ? 'past' : ''}">
      <span>📅 New ticks are dated <b>${pastDay ? niceDate(tickDay) : 'today'}</b></span>
      ${pastDay
        ? html`<span><button class="link" data-act="tick-date">Change</button> · <button class="link" data-act="tick-today">Today</button></span>`
        : html`<button class="link" data-act="tick-date">Did it earlier?</button>`}
    </div>` : '';

  const checklist = html`
    ${mine ? html`
      ${dateBar}
      <div class="progress-line">
        <div class="bar"><i style="width:${prog.fraction * 100}%"></i></div>
        <span>${prog.done} of ${prog.total} done</span>
      </div>` : html`
      <p class="note">Here's what this ${kind === 'advancement' ? 'level' : 'badge'} asks for. Add it to your log to start ticking things off.</p>`}

    ${allDone ? html`<div class="banner good">
      <p><b>🎉 Everything is ticked!</b> Mark it as finished, then show your leader so they can sign it off and record it in Scouts Digital.</p>
      <button class="btn primary" data-act="finish">Mark as finished</button></div>` : ''}
    ${mine?.status === 'done' ? html`<div class="banner good">
      <p><b>🏅 Finished ${niceDate(mine.completedAt)}.</b> Remember: this app doesn't update Scouts Digital. Your leader does the official sign-off and records it there.</p>
      <button class="link" data-act="unfinish">Not finished after all?</button></div>` : ''}

    ${items.length ? groups.map((g) => html`
      <section class="req-group">
        ${g.name ? html`<h3>${g.name}</h3>` : ''}
        <ol class="checklist">
          ${g.items.map((it) => html`
            <li class="req ${it.done ? 'done' : ''}" data-id="${it.id}">
              <label class="tick">
                <input type="checkbox" data-act="tick" ${it.done ? 'checked' : ''} ${mine ? '' : 'disabled'}>
                <span class="req-text">${it.text}
                  ${it.sub?.length ? html`<ul class="sub">${it.sub.map((s) => html`<li>${s}</li>`)}</ul>` : ''}
                </span>
              </label>
              ${mine ? html`
                <div class="req-tools">
                  ${it.doneAt ? html`<button class="link small done-date" data-act="item-date" aria-label="Change the date you did this">✔ ${niceDate(it.doneAt)}</button>` : ''}
                  <button class="icon-btn" data-act="photo" aria-label="Add a photo">📷${itemPhotos(it.id).length ? html`<sup>${itemPhotos(it.id).length}</sup>` : ''}</button>
                  <button class="icon-btn" data-act="note" aria-label="Write a note">📝</button>
                  ${it.custom ? html`<button class="icon-btn" data-act="del-item" aria-label="Delete this task">🗑️</button>` : ''}
                </div>
                ${it.note ? html`<p class="req-note">${it.note}</p>` : ''}
                ${itemPhotos(it.id).length ? html`<div class="photo-strip">${itemPhotos(it.id).map((p) => html`
                  <button class="photo" data-act="view-photo" data-photo="${p.id}"><img src="${blobUrl(p.blob)}" alt="${p.caption || 'Photo'}"></button>`)}</div>` : ''}
              ` : ''}
            </li>`)}
        </ol>
      </section>`) : html`
      <div class="empty small"><p>We couldn't turn this page into a checklist automatically.</p>
      <p class="muted">Read the <button class="link" data-act="tab-page">wiki page</button>${mine ? ' and add your own tasks below.' : ', then add it to your log and write your own tasks.'}</p></div>`}

    ${mine ? html`
      <div class="row wrap gap tools">
        <button class="btn" data-act="add-item">➕ Add my own task</button>
        <button class="btn" data-act="plan">🗓️ Set a deadline</button>
        <button class="btn" data-act="photo-general">📷 Add photo</button>
        <a class="btn" href="#/logbook/${encodeURIComponent(title)}">📖 Logbook</a>
        ${mine.status !== 'done' ? html`<button class="btn" data-act="have-it">✔ I already finished this</button>` : ''}
      </div>
      ${photos.filter((p) => !p.itemId).length ? html`<h3>Photos</h3><div class="photo-strip">${photos.filter((p) => !p.itemId).map((p) => html`
        <button class="photo" data-act="view-photo" data-photo="${p.id}"><img src="${blobUrl(p.blob)}" alt="${p.caption || 'Photo'}"></button>`)}</div>` : ''}
      <details class="more">
        <summary>More options</summary>
        <div class="stack">
          <button class="btn" data-act="refresh">🔄 Update checklist from the wiki</button>
          <button class="btn danger-outline" data-act="remove">Remove from my log</button>
        </div>
      </details>` : ''}`;

  const wikiPage = html`<article class="wiki-content">${page ? raw(page.html) : html`<p class="muted">Not saved for offline reading yet.</p>`}</article>`;

  return {
    html: html`
      <a class="back" href="#/badges/${sec.id}">‹ ${sec.name} badges</a>
      <header class="badge-head">
        <div class="badge-img lg">${thumb ? html`<img src="${thumb}" alt="" referrerpolicy="no-referrer">` : html`<span class="ph">${sec.emoji}</span>`}</div>
        <div class="grow">
          <h1>${shortName(title, sid)}</h1>
          <p class="muted small">${sec.name} · ${kind === 'advancement' ? 'Advancement' : 'Badge'}
            ${mine ? html` · <span class="chip ${mine.status === 'done' ? 'good' : ''}">${mine.status === 'done' ? 'Finished' : 'In my log'}</span>` : ''}</p>
          ${!mine ? html`<div class="row wrap gap">
            <button class="btn primary" data-act="start">⭐ Add to my log</button>
            <button class="btn" data-act="have-it">✔ I already have it</button></div>` : ''}
        </div>
      </header>
      ${page?.snapshot ? html`<p class="note">📚 The Scout Wiki can't be reached right now, so this comes from the app's saved copy
        of the wiki (${wiki.snapshotMonth(page.snapshot)}). Check the wiki later for any changes.</p>` : ''}
      ${!page?.snapshot && (page?.stale || (error && mine)) ? html`<p class="note">${navigator.onLine === false ? '📴 Offline' : "🛠️ The Scout Wiki isn't answering"}: showing the saved copy.</p>` : ''}
      <div class="seg" role="tablist">
        <button role="tab" data-act="tab-checklist" aria-selected="${tab === 'checklist'}">Checklist</button>
        <button role="tab" data-act="tab-page" aria-selected="${tab === 'page'}">Wiki page</button>
      </div>
      <div class="tab-body">${tab === 'checklist' ? checklist : wikiPage}</div>
      <p class="credit">Requirements © SCOUTS South Africa ·
        <a href="${wiki.pageUrl(title)}" target="_blank" rel="noopener">Open on the Scout Wiki</a></p>
      <input type="file" accept="image/*" id="photo-input" hidden>`,
    mount(root) {
      let photoTarget = null;
      const input = $('#photo-input', root);
      const again = () => ctx.rerender({ keepScroll: true });

      input.addEventListener('change', async () => {
        const file = input.files[0];
        input.value = '';
        if (!file) return;
        const blob = await shrinkImage(file);
        await store.addPhoto(title, photoTarget, blob);
        toast('Photo saved', '📸');
        await checkRewards();
        again();
      });

      root.addEventListener('click', async (e) => {
        const jump = e.target.closest('a[data-anchor]');
        if (jump) {
          e.preventDefault();
          const target = [...root.querySelectorAll('[id]')].find((n) => n.id === jump.dataset.anchor);
          target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        const el = e.target.closest('[data-act]');
        if (!el || el.disabled) return;
        const act = el.dataset.act;
        const id = el.closest('[data-id]')?.dataset.id;
        if (act !== 'tick') e.preventDefault();

        switch (act) {
          case 'tab-checklist': tab = 'checklist'; return again();
          case 'tab-page': tab = 'page'; return again();
          case 'start': {
            el.disabled = true;
            await store.startBadge(title, { thumb, section: sid, requirements: page?.requirements || [] });
            toast('Added to your log', '⭐');
            await checkRewards();
            return again();
          }
          case 'tick': {
            const done = el.checked;
            const b = await store.setItemDone(title, id, done, store.stamp(tickDay));
            el.closest('.req').classList.toggle('done', done);
            if (done) toast(`+10 points`, '✅');
            await checkRewards();
            const p = store.badgeProgress(b);
            if (done && p.done === p.total) celebrate();
            return again();
          }
          case 'tick-date': {
            const d = await askDate('When did you do it?', 'New ticks will use this date, so you can catch up on work you did before.', tickDay, ctx.profile);
            if (d) { tickDay = d; again(); }
            return;
          }
          case 'tick-today':
            tickDay = today();
            return again();
          case 'item-date': {
            const it = mine.items.find((i) => i.id === id);
            const d = await askDate('When did you do this?', it.text.length > 120 ? it.text.slice(0, 120) + '…' : it.text, store.lastTickDay({ items: [it] }), ctx.profile);
            if (d) { await store.setItemDate(title, id, d); await checkRewards(); again(); }
            return;
          }
          case 'have-it': {
            const d = await askDate(mine ? 'Already finished?' : 'Already have this badge?',
              'Everything will be ticked and the badge marked as finished on this date.', mine ? store.lastTickDay(mine) || today() : today(), ctx.profile);
            if (!d) return;
            if (!mine) await store.startBadge(title, { thumb, section: sid, requirements: page?.requirements || [] });
            await store.completeAll(title, d);
            celebrate();
            toast(kind === 'advancement' ? 'Level added to your log' : 'Badge added to your log', '🏅');
            await checkRewards();
            return again();
          }
          case 'finish': {
            const d = await askDate('When did you finish?', 'Usually the day you did the last requirement.', store.lastTickDay(mine) || today(), ctx.profile);
            if (!d) return;
            await store.finishBadge(title, true, d);
            celebrate();
            toast(kind === 'advancement' ? 'Level complete! +150 points' : 'Badge finished! +50 points', '🏅');
            await checkRewards();
            return again();
          }
          case 'unfinish':
            await store.finishBadge(title, false);
            await checkRewards();
            return again();
          case 'photo':
          case 'photo-general':
            photoTarget = act === 'photo' ? id : null;
            input.click();
            return;
          case 'view-photo':
            return viewPhoto(el.dataset.photo, again);
          case 'note': {
            const it = mine.items.find((i) => i.id === id);
            const f = await dialog(html`<h2>Note</h2><label>What did you do? Who helped? What did you learn?
              <textarea name="note" rows="5" maxlength="2000">${it.note || ''}</textarea></label>`.toString());
            if (f) { await store.setItemNote(title, id, f.get('note').trim()); again(); }
            return;
          }
          case 'add-item': {
            const f = await dialog(html`<h2>Add your own task</h2><label>Task
              <textarea name="text" rows="3" required maxlength="500" placeholder="e.g. Practise the bowline with my patrol"></textarea></label>`.toString(), { submitLabel: 'Add' });
            if (f) { await store.addCustomItem(title, f.get('text').trim()); again(); }
            return;
          }
          case 'del-item':
            if (await confirmBox('Delete this task?', 'Delete', true)) { await store.deleteItem(title, id); await checkRewards(); again(); }
            return;
          case 'plan': {
            const f = await dialog(html`<h2>Set a deadline</h2>
              <label>Goal<input name="title" required maxlength="100" value="Finish ${shortName(title, sid)}"></label>
              <label>By when?<input type="date" name="due" required min="${today()}"></label>`.toString(), { submitLabel: 'Save plan' });
            if (f) {
              await store.savePlan({ title: f.get('title').trim(), due: f.get('due'), badge: title, notes: '' });
              toast('Plan saved', '🗓️');
              await checkRewards();
            }
            return;
          }
          case 'refresh':
            try {
              await store.refreshBadge(title);
              toast('Checklist updated from the wiki', '🔄');
            } catch {
              toast(wiki.unreachable().short, wiki.unreachable().icon);
            }
            return again();
          case 'remove':
            if (await confirmBox('Remove this from your log? Your ticks and photos for it will be deleted.', 'Remove', true)) {
              await store.removeBadge(title);
              await checkRewards();
              again();
            }
        }
      });
    },
  };
}

async function viewPhoto(id, again) {
  const photos = await store.allPhotos();
  const p = photos.find((x) => x.id === id);
  if (!p) return;
  const f = await dialog(html`<img class="photo-full" src="${blobUrl(p.blob)}" alt="">
    <p class="muted small">${niceDate(p.createdAt)}</p>`.toString(), { submitLabel: 'Delete photo', danger: true });
  if (f && await confirmBox('Delete this photo?', 'Delete', true)) {
    await store.deletePhoto(id);
    await checkRewards();
    again();
  }
}

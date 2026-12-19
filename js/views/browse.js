import { html, $, $$, ring } from '../ui.js';
import { SECTIONS, SECTION_LIST, shortName } from '../sections.js';
import * as wiki from '../wiki.js';
import * as store from '../store.js';

/** All badges for a section, grouped, with thumbnails. */
export async function sectionBadges(sec) {
  const [adv, ...groups] = await Promise.all([
    wiki.thumbnails(sec.advancement),
    ...sec.groups.map((g) => wiki.categoryPages(g.category)),
  ]);
  const list = [
    { id: 'advancement', name: 'Advancement', badges: sec.advancement.map((t) => ({ title: t, thumb: adv.map[t] || null })) },
    ...sec.groups.map((g, i) => ({
      id: g.id,
      name: g.name,
      badges: groups[i].pages
        .filter((p) => g.include.test(p.title) && !(g.exclude && g.exclude.test(p.title)) && !/Gallery$/.test(p.title))
        .sort((a, b) => a.title.localeCompare(b.title)),
    })),
  ];
  // Came from the app's saved copy because the live wiki couldn't be reached.
  list.snapshot = [adv, ...groups].find((g) => g.snapshot)?.snapshot || null;
  return list;
}

export default async function browse({ profile, params }) {
  const sid = params[0] && SECTIONS[params[0]] ? params[0] : profile.section;
  const sec = SECTIONS[sid];
  let groups;
  try {
    groups = await sectionBadges(sec);
  } catch (e) {
    const why = wiki.unreachable();
    return html`${tabs(sid)}<div class="empty"><p class="big">${why.icon}</p><p>Couldn't load the ${sec.name} badges.</p>
      <p class="muted">${why.text} Once a section has loaded, it works offline.</p>
      <button class="btn" data-reload>Try again</button></div>`;
  }
  const mine = new Map((await store.allBadges()).map((b) => [b.title, b]));
  const all = groups.flatMap((g) => g.badges);

  const card = (b) => {
    const m = mine.get(b.title);
    const p = m ? store.badgeProgress(m) : null;
    return html`<a class="badge-card ${m ? (m.status === 'done' ? 'is-done' : 'is-working') : ''}" href="#/page/${encodeURIComponent(b.title)}" data-title="${b.title.toLowerCase()} ${shortName(b.title, sid).toLowerCase()}">
      <span class="badge-img">${b.thumb ? html`<img src="${b.thumb}" alt="" loading="lazy" referrerpolicy="no-referrer">` : html`<span class="ph">${sec.emoji}</span>`}
        ${m ? html`<span class="corner">${m.status === 'done' ? '✔' : ring(p.fraction, 26)}</span>` : ''}</span>
      <span class="badge-name">${shortName(b.title, sid)}</span>
    </a>`;
  };

  return {
    html: html`
      ${tabs(sid)}
      <div class="search">
        <input id="q" type="search" placeholder="Search ${sec.name} badges…" aria-label="Search badges" autocomplete="off">
      </div>
      <p id="deep" class="muted small" hidden>
        <button class="link" id="deep-btn">Search inside the badge requirements too</button>
      </p>
      ${groups.snapshot ? html`<p class="note">📚 The Scout Wiki can't be reached right now, so these badges come from the app's
        saved copy of the wiki (${wiki.snapshotMonth(groups.snapshot)}). Badges added to the wiki since then won't show yet.</p>` : ''}
      <div id="results"></div>
      <div id="groups">
        ${groups.map((g) => html`
          <section class="group" data-group="${g.id}">
            <h2>${g.name} <small class="muted">${g.badges.length}</small></h2>
            <div class="badge-grid">${g.badges.map(card)}</div>
          </section>`)}
      </div>
      <p class="credit">Badges and requirements © SCOUTS South Africa, from the
        <a href="${wiki.WIKI}" target="_blank" rel="noopener">Scout Wiki</a>.</p>`,
    mount(root) {
      const q = $('#q', root);
      const deep = $('#deep', root);
      const results = $('#results', root);
      q.addEventListener('input', () => {
        const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
        results.innerHTML = '';
        deep.hidden = !words.length;
        $$('.badge-card', root).forEach((c) => {
          c.hidden = !words.every((w) => c.dataset.title.includes(w));
        });
        $$('.group', root).forEach((g) => {
          g.hidden = !$$('.badge-card', g).some((c) => !c.hidden);
        });
      });
      $('#deep-btn', root).onclick = async () => {
        results.innerHTML = '<p class="muted">Searching…</p>';
        try {
          const titles = new Set(await wiki.search(q.value));
          const hits = all.filter((b) => titles.has(b.title));
          results.innerHTML = String(hits.length
            ? html`<h2>Requirements that mention “${q.value}”</h2><div class="badge-grid">${hits.map(card)}</div>`
            : html`<p class="muted">No ${sec.name} badges mention “${q.value}”.</p>`);
        } catch {
          results.innerHTML = String(html`<p class="muted">${wiki.unreachable().short}, so searching inside requirements isn't available.</p>`);
        }
      };
    },
  };
}

function tabs(active) {
  return html`<nav class="section-tabs" aria-label="Sections">${SECTION_LIST.map((s) => html`
    <a href="#/badges/${s.id}" class="${s.id === active ? 'active' : ''}" style="--c:${s.color}">${s.emoji} ${s.name}</a>`)}</nav>`;
}

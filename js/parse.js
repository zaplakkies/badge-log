// Turns a wiki page's HTML into (1) safe HTML to show in the app and
// (2) a checklist of requirements the scout can tick off.
//
// Badge pages on the wiki are written in a few different layouts:
//   A. numbered lists (<ol>), often under headings ("Healthy Body", "Knots")
//   B. numbered headings ("1. The Cub Law") each followed by a paragraph
//   C. tables with one column per level ("Silver Wolf ... | Gold Wolf ...")
// We try them in that order. Anything unusual can be fixed by the scout, who
// can add their own checklist items in the app.

import { WIKI } from './wiki.js';

const SKIP_HEADINGS = /^(see also|resources?|references?|gallery|theme|objectives?|notes?|external links|history|badge examiner|further reading|links)\b/i;

const clean = (s) => s.replace(/\s+/g, ' ').replace(/\s+([.,;:])/g, '$1').trim();

/** Text of a list item without its nested lists (those become sub-points). */
function itemText(li) {
  const copy = li.cloneNode(true);
  copy.querySelectorAll('ol, ul, dl').forEach((n) => n.remove());
  return clean(copy.textContent);
}

function subPoints(li) {
  const out = [];
  li.querySelectorAll(':scope > ol > li, :scope > ul > li').forEach((s) => {
    const t = itemText(s);
    if (t) out.push(t);
  });
  return out;
}

function headingText(h) {
  const span = h.querySelector('.mw-headline');
  return clean((span || h).textContent);
}

export function parsePage(html) {
  // Drop inline event handlers (the wiki's mobile layout has onclick="…" on
  // headings) before parsing. They could never run here, but the browser
  // reports each one as a security-policy violation. sanitize() below still
  // removes anything that slips through.
  html = String(html).replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const root = doc.querySelector('.mw-parser-output') || doc.body;
  flatten(root);
  return { requirements: extractRequirements(root), html: sanitize(root) };
}

/**
 * Phones get the wiki's mobile layout, which wraps each section in a
 * <section> and adds collapse arrows to headings. Newer MediaWiki versions
 * also wrap headings in <div class="mw-heading">. Undo both so every page
 * looks the same to the code below.
 */
function flatten(root) {
  root.querySelectorAll(':scope > section, :scope > div.mw-heading').forEach((el) => el.replaceWith(...el.childNodes));
  root.querySelectorAll('.mw-ui-icon, .indicator, .mf-icon').forEach((el) => el.remove());
  root.querySelectorAll('h2, h3, h4').forEach((h) => {
    h.removeAttribute('onclick');
    h.classList.remove('section-heading', 'collapsible-heading');
  });
}

export function extractRequirements(root) {
  const blocks = [...root.children];
  const groups = []; // { name, items: [{text, sub}] }
  let heading = '';
  let skipping = false;
  let topSkip = false; // the current H2 section is one we ignore ("See also")
  let label = '';      // a short paragraph that introduces a list ("With your Pack Scouter:")

  const push = (name, item) => {
    let g = groups.find((x) => x.name === name);
    if (!g) groups.push((g = { name, items: [] }));
    g.items.push(item);
  };

  // A. numbered lists, grouped by the nearest heading.
  for (const el of blocks) {
    if (/^H[2-4]$/.test(el.tagName)) {
      heading = headingText(el);
      label = '';
      if (el.tagName === 'H2') topSkip = SKIP_HEADINGS.test(heading);
      skipping = topSkip || SKIP_HEADINGS.test(heading);
      continue;
    }
    if (skipping) continue;
    if (el.tagName === 'P') {
      const t = clean(el.textContent);
      if (t && t.length < 60 && /:$/.test(t)) label = t.replace(/:$/, '').trim();
      continue;
    }
    if (el.tagName === 'OL') {
      const name = [heading.replace(/^(badge )?requirements$/i, ''), label].filter(Boolean).join(' · ');
      el.querySelectorAll(':scope > li').forEach((li) => {
        const text = itemText(li);
        if (text) push(name, { text, sub: subPoints(li) });
      });
    }
  }
  if (count(groups)) return finish(groups);

  // B. numbered headings each followed by the requirement text.
  heading = '';
  skipping = false;
  for (let i = 0; i < blocks.length; i++) {
    const el = blocks[i];
    if (el.tagName === 'H2') {
      heading = headingText(el);
      skipping = SKIP_HEADINGS.test(heading);
      continue;
    }
    if (skipping || !/^H[34]$/.test(el.tagName)) continue;
    const title = headingText(el);
    if (!/^\d+[.)]\s/.test(title)) continue;
    const parts = [];
    const sub = [];
    for (let j = i + 1; j < blocks.length && !/^H[2-4]$/.test(blocks[j].tagName); j++) {
      const b = blocks[j];
      if (b.tagName === 'P') {
        const t = clean(b.textContent);
        if (t) parts.push(t);
      } else if (b.tagName === 'UL' || b.tagName === 'OL') {
        b.querySelectorAll(':scope > li').forEach((li) => sub.push(itemText(li)));
      }
      if (parts.length >= 2) break;
    }
    const name = heading.replace(/^(badge )?requirements$/i, '');
    const label2 = title.replace(/^\d+[.)]\s*/, '');
    const body = parts.join(' ');
    push(name, { text: body ? `${label2}: ${body}` : label2, sub });
  }
  if (count(groups)) return finish(groups);

  // C. tables with a header row: each column is a group (e.g. Silver / Gold Wolf).
  root.querySelectorAll('table.wikitable').forEach((table) => {
    const rows = [...table.querySelectorAll('tr')];
    if (rows.length < 2) return;
    const headers = [...rows[0].children].map((c) => clean(c.textContent));
    if (!rows[0].querySelector('th')) return;
    for (const row of rows.slice(1)) {
      [...row.children].forEach((cell, col) => {
        const name = headers[col] || '';
        const lis = cell.querySelectorAll(':scope > ol > li, :scope > ul > li');
        const bold = cell.querySelector('b, strong');
        const topic = bold ? clean(bold.textContent) : '';
        if (lis.length) {
          lis.forEach((li) => {
            const t = itemText(li);
            if (t) push(name, { text: topic && !t.startsWith(topic) ? `${topic}: ${t}` : t, sub: subPoints(li) });
          });
        } else {
          const t = clean(cell.textContent);
          if (t) push(name, { text: t, sub: [] });
        }
      });
    }
  });
  return finish(groups);
}

function count(groups) {
  return groups.reduce((n, g) => n + g.items.length, 0);
}

/** "Link Badge requirements · With your Pack Scouter" → "With your Pack Scouter" */
function groupName(name) {
  return name.split(' · ')
    .map((part) => part.trim())
    .filter((part) => part && !/requirements:?$/i.test(part))
    .join(' · ');
}

/** Give each requirement a stable id based on its position and text. */
function finish(groups) {
  const out = [];
  groups.forEach((g, gi) => {
    g.items.forEach((item, ii) => {
      out.push({ id: `${gi}.${ii}:${hash(item.text)}`, group: groupName(g.name), text: item.text, sub: item.sub });
    });
  });
  return out;
}

function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/**
 * Make wiki HTML safe and self-contained: no scripts or event handlers,
 * absolute image URLs, and wiki links that open inside the app when we can.
 */
export function sanitize(root) {
  const node = root.cloneNode(true);
  node.querySelectorAll('script, style, link, meta, iframe, object, embed, form, input, button, .mw-editsection, .toc, #toc').forEach((n) => n.remove());
  node.querySelectorAll('*').forEach((el) => {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on') || name === 'style' && /expression|url\(/i.test(attr.value)) el.removeAttribute(attr.name);
    }
  });
  node.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src') || '';
    if (src.startsWith('/')) img.setAttribute('src', WIKI + src);
    img.removeAttribute('srcset');
    img.setAttribute('loading', 'lazy');
    img.setAttribute('referrerpolicy', 'no-referrer');
  });
  node.querySelectorAll('a[href]').forEach((a) => {
    const href = a.getAttribute('href');
    if (/^javascript:/i.test(href)) { a.removeAttribute('href'); return; }
    if (href.startsWith('#')) {
      // a jump to a section on the same page; the app's own links use #/…
      a.dataset.anchor = decodeURIComponent(href.slice(1));
      a.setAttribute('href', '#');
      return;
    }
    const m = href.match(/^\/wiki\/([^#?]+)/);
    if (m && !/^(File|Special|User|Talk|Category|Template|Help|MediaWiki):/i.test(decodeURIComponent(m[1]))) {
      const title = decodeURIComponent(m[1]).replace(/_/g, ' ');
      a.setAttribute('href', '#/page/' + encodeURIComponent(title));
      return;
    }
    if (href.startsWith('/')) a.setAttribute('href', WIKI + href);
    if (/^https?:/i.test(a.getAttribute('href'))) {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
    }
  });
  node.querySelectorAll('a.mw-file-description').forEach((a) => {
    a.removeAttribute('href');
  });
  return node.innerHTML;
}

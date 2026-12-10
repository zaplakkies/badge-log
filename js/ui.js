// Small helpers shared by the screens.

/** Escape text for safe use inside HTML. */
export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Tagged template that escapes interpolated values unless wrapped with raw(). */
export function html(strings, ...values) {
  let out = '';
  strings.forEach((s, i) => {
    out += s;
    if (i < values.length) out += render(values[i]);
  });
  return new Raw(out);
}
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(s);
function render(v) {
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(render).join('');
  if (v === false || v === null || v === undefined) return '';
  return esc(v);
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function toast(message, icon = '') {
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = `${icon ? icon + ' ' : ''}${message}`;
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 400);
  }, 2600);
}

/** A short burst of confetti for big moments (badge finished, level up). */
export function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#e07b24', '#d9a400', '#2f7d4f', '#3a6fb2', '#b23a3a', '#7b4bb2'];
  const box = document.createElement('div');
  box.className = 'confetti';
  for (let i = 0; i < 80; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + 'vw';
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = Math.random() * 0.4 + 's';
    p.style.animationDuration = 1.6 + Math.random() * 1.2 + 's';
    p.style.transform = `rotate(${Math.random() * 360}deg)`;
    box.append(p);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 3500);
}

/** Open a dialog; resolves with the submitted FormData, or null if cancelled. */
export function dialog(content, { submitLabel = 'Save', danger = false } = {}) {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.className = 'sheet';
    dlg.innerHTML = `<form method="dialog">${content}
      <div class="row end gap">
        <button type="button" class="btn ghost" value="cancel" data-cancel>Cancel</button>
        <button class="btn ${danger ? 'danger' : 'primary'}" value="ok">${esc(submitLabel)}</button>
      </div></form>`;
    document.body.append(dlg);
    const form = dlg.querySelector('form');
    let result = null;
    dlg.querySelector('[data-cancel]').onclick = () => dlg.close();
    form.addEventListener('submit', (e) => {
      if (e.submitter && e.submitter.value === 'ok') result = new FormData(form);
    });
    dlg.addEventListener('close', () => { dlg.remove(); resolve(result); });
    dlg.showModal();
    const first = dlg.querySelector('input:not([type=hidden]), textarea, select');
    if (first) first.focus();
  });
}

export async function confirmBox(message, label = 'Yes', danger = false) {
  return !!(await dialog(`<p class="lead">${esc(message)}</p>`, { submitLabel: label, danger }));
}

const DAY = 864e5;
export const today = () => localDate(new Date());
export function localDate(d) {
  const z = new Date(d);
  return `${z.getFullYear()}-${String(z.getMonth() + 1).padStart(2, '0')}-${String(z.getDate()).padStart(2, '0')}`;
}

export function niceDate(iso) {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? iso + 'T00:00' : iso);
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
}

/** "in 3 days", "today", "2 days late" for a YYYY-MM-DD deadline. */
export function dueText(due) {
  const days = Math.round((new Date(due + 'T00:00') - new Date(today() + 'T00:00')) / DAY);
  if (days === 0) return { text: 'Due today', cls: 'soon' };
  if (days === 1) return { text: 'Due tomorrow', cls: 'soon' };
  if (days > 1) return { text: `${days} days to go`, cls: days <= 7 ? 'soon' : '' };
  return { text: `${-days} day${days === -1 ? '' : 's'} late`, cls: 'late' };
}

/** Shrink a photo before saving so phones don't run out of space. */
export async function shrinkImage(file, max = 1600, quality = 0.82) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await new Promise((r) => canvas.toBlob(r, 'image/jpeg', quality));
  } catch {
    return file; // unknown format: keep the original
  }
}

/** Object URLs for photo blobs, released when the screen changes. */
const urls = new Set();
export function blobUrl(blob) {
  const u = URL.createObjectURL(blob);
  urls.add(u);
  return u;
}
export function releaseUrls() {
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls.clear();
}

export function download(filename, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/** A ring that fills up as a badge is completed. */
export function ring(fraction, size = 44, label = '') {
  const r = (size - 6) / 2;
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, fraction || 0));
  return raw(`<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-bg"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - f)}"/>
    ${label ? `<text x="50%" y="50%" dy=".35em" text-anchor="middle">${esc(label)}</text>` : ''}
  </svg>`);
}

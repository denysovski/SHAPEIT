import { SHAPES, CATS } from './shapes.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;

/* ---------- state ---------- */
const DEFAULT = { fill: 'solid', c1: '#f2f1ee', c2: '#b8ee43', angle: 135, pad: 8, bg: 'none', radius: 0 };
const store = {
  get() { try { return { ...DEFAULT, ...JSON.parse(localStorage.getItem('shapeit') || '{}') }; } catch { return { ...DEFAULT }; } },
  set(v) { try { localStorage.setItem('shapeit', JSON.stringify(v)); } catch { /* private mode: keep it in memory */ } },
};
let S = store.get();
const HEX = /^#[0-9a-f]{6}$/i;
for (const k of ['c1', 'c2']) if (!HEX.test(S[k])) S[k] = DEFAULT[k];
if (S.bg !== 'none' && !HEX.test(S.bg)) S.bg = 'none';
if (!['solid', 'gradient'].includes(S.fill)) S.fill = 'solid';
const clamp = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : d);
S.angle = clamp(S.angle, 0, 360, 135); S.pad = clamp(S.pad, 0, 30, 8); S.radius = clamp(S.radius, 0, 50, 0);

const SWATCHES = ['#f2f1ee', '#b8ee43', '#ffffff', '#8a8984', '#ff6a3d', '#7b8cff', '#ff7ad9', '#3fd8c3'];
const SIZES = [64, 128, 256, 512, 1024, 2048, 4096];
const BATCH = 52;

let filter = 'all', query = '', list = SHAPES, shown = 0, current = null, size = 512, tab = 'svg';

/* ---------- svg building ---------- */
const box = () => { const p = (S.pad / 100) * 100; return { x: -p, w: 100 + 2 * p }; };
const gradAttrs = () => `gradientUnits="objectBoundingBox" gradientTransform="rotate(${S.angle} .5 .5)"`;

// a standalone SVG file: what people copy, download and embed
function svgFile(shape, px) {
  const { x, w } = box(), id = `g${shape.id}`, grad = S.fill === 'gradient';
  const sz = px ? ` width="${px}" height="${px}"` : '';
  const bg = S.bg === 'none' ? '' : `<rect x="${x}" y="${x}" width="${w}" height="${w}" rx="${(S.radius / 100) * w}" fill="${S.bg}"/>`;
  const defs = grad ? `<defs><linearGradient id="${id}" ${gradAttrs()}><stop offset="0" stop-color="${S.c1}"/><stop offset="1" stop-color="${S.c2}"/></linearGradient></defs>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${x} ${w} ${w}"${sz}>${defs}${bg}<path fill="${grad ? `url(#${id})` : S.c1}" d="${shape.d}"/></svg>`;
}

// a tile: shares one gradient defined once in the page
function svgTile(shape) {
  const { x, w } = box();
  const bg = S.bg === 'none' ? '' : `<rect x="${x}" y="${x}" width="${w}" height="${w}" rx="${(S.radius / 100) * w}" fill="${S.bg}"/>`;
  return `<svg viewBox="${x} ${x} ${w} ${w}" aria-hidden="true" focusable="false">${bg}<path fill="${S.fill === 'gradient' ? 'url(#sg)' : S.c1}" d="${shape.d}"/></svg>`;
}

const dataUri = (svg) => 'data:image/svg+xml,' + encodeURIComponent(svg).replace(/'/g, '%27').replace(/"/g, '%22');
const slug = (s) => `shapeit-${s.name.toLowerCase().replace(/\s+/g, '-')}`;

/* ---------- toolbar: chips ---------- */
const counts = SHAPES.reduce((a, s) => ((a[s.cat] = (a[s.cat] || 0) + 1), a), {});
$('[data-cats]').innerHTML = [['all', 'All', SHAPES.length], ...Object.entries(CATS).filter(([k]) => counts[k]).map(([k, v]) => [k, v, counts[k]])] // proui-ignore SEC-06 markup built only from the bundled shape data, numbers and validated hex colours
  .map(([k, v, n]) => `<button class="chip" type="button" data-cat="${k}" aria-pressed="${k === 'all'}">${v}<small>${n}</small></button>`).join('');
$('[data-cats]').addEventListener('click', (e) => {
  const b = e.target.closest('[data-cat]'); if (!b) return;
  filter = b.dataset.cat;
  $$('[data-cat]').forEach((c) => c.setAttribute('aria-pressed', c === b));
  refresh(true);
});
let qt;
$('[data-search]').addEventListener('input', (e) => { clearTimeout(qt); qt = setTimeout(() => { query = e.target.value.trim().toLowerCase(); refresh(true); }, 120); });

/* ---------- toolbar: dropdowns ---------- */
let openDD = null;
function closeDD(focus) { if (!openDD) return; const b = $('.dd-btn', openDD); b.setAttribute('aria-expanded', 'false'); $('.dd-panel', openDD).hidden = true; if (focus) b.focus(); openDD = null; }
$$('.dd').forEach((dd) => {
  const b = $('.dd-btn', dd), p = $('.dd-panel', dd);
  b.addEventListener('click', () => { const was = openDD === dd; closeDD(); if (!was) { openDD = dd; b.setAttribute('aria-expanded', 'true'); p.hidden = false; } });
});
document.addEventListener('pointerdown', (e) => { if (openDD && !openDD.contains(e.target)) closeDD(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openDD) closeDD(true); });

$('[data-swatches]').innerHTML = SWATCHES.map((c) => `<button type="button" data-sw="${c}" aria-label="Colour ${c}" aria-pressed="false"></button>`).join(''); // proui-ignore SEC-06 markup built only from the bundled shape data, numbers and validated hex colours
$$('[data-sw]').forEach((b) => b.style.setProperty('--sw', b.dataset.sw));
$('[data-swatches]').addEventListener('click', (e) => { const b = e.target.closest('[data-sw]'); if (b) set({ c1: b.dataset.sw }); });
$$('[data-fill]').forEach((b) => b.addEventListener('click', () => set({ fill: b.dataset.fill })));
$('[data-c1]').addEventListener('input', (e) => set({ c1: e.target.value }));
$('[data-c2]').addEventListener('input', (e) => set({ c2: e.target.value }));
$('[data-angle]').addEventListener('input', (e) => set({ angle: +e.target.value }));
$('[data-pad]').addEventListener('input', (e) => set({ pad: +e.target.value }));
$$('[data-padset]').forEach((b) => b.addEventListener('click', () => set({ pad: +b.dataset.padset })));
$$('[data-bg]').forEach((b) => b.addEventListener('click', () => set({ bg: b.dataset.bg })));
$('[data-bgc]').addEventListener('input', (e) => set({ bg: e.target.value }));
$('[data-radius]').addEventListener('input', (e) => set({ radius: +e.target.value }));
$('[data-reset]').addEventListener('click', () => { set({ ...DEFAULT }); toast('Style reset'); });

let raf;
function set(patch) {
  S = { ...S, ...patch }; store.set(S); syncUI();
  cancelAnimationFrame(raf); raf = requestAnimationFrame(redraw);
}
function syncUI() {
  const grad = S.fill === 'gradient';
  $$('[data-fill]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.fill === S.fill));
  $$('[data-sw]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.sw.toLowerCase() === S.c1.toLowerCase()));
  $('[data-c1]').value = S.c1; $('[data-c2]').value = S.c2;
  $('[data-c2wrap]').hidden = !grad; $('[data-anglewrap]').hidden = !grad;
  $('[data-angle]').value = S.angle; $('[data-angleout]').textContent = S.angle + '°';
  $('[data-pad]').value = S.pad; $('[data-padout]').textContent = S.pad + '%'; $('[data-padout2]').textContent = S.pad + '%';
  $$('[data-bg]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.bg === S.bg));
  $('[data-radius]').value = S.radius; $('[data-radiusout]').textContent = S.radius + '%';
  root.style.setProperty('--c1', S.c1); root.style.setProperty('--c2', S.c2);
  root.style.setProperty('--dotbg', grad ? `linear-gradient(${S.angle - 90}deg, ${S.c1}, ${S.c2})` : S.c1);
  if (S.bg === 'none') root.style.removeProperty('--bgdot'); else root.style.setProperty('--bgdot', S.bg);
  $('#sg').setAttribute('gradientTransform', `rotate(${S.angle} .5 .5)`);
}
function redraw() {
  $$('.tile[data-id]').forEach((t) => { $('.art', t).innerHTML = svgTile(SHAPES[t.dataset.id - 1]); }); // proui-ignore SEC-06 markup built only from the bundled shape data, numbers and validated hex colours
  if (current) renderSheet();
}

/* ---------- grid with skeletons and infinite scroll ---------- */
const grid = $('[data-grid]'), status = $('[data-status]');
const tileHTML = (s, i) => `<li class="tile in" data-id="${s.id}"><button type="button" aria-label="${s.name}, open"><span class="art">${svgTile(s)}</span></button><button class="copy" type="button" data-copy aria-label="Copy ${s.name} as SVG"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg></button></li>`;

function match(s) {
  if (filter !== 'all' && s.cat !== filter) return false;
  if (!query) return true;
  const q = query.replace(/^#/, '');
  return s.name.toLowerCase().includes(q) || CATS[s.cat].toLowerCase().includes(q) || String(s.id).padStart(3, '0').includes(q);
}

function refresh(reset) {
  gen++; loading = false;
  list = SHAPES.filter(match); shown = 0; grid.innerHTML = ''; // proui-ignore SEC-06 markup built only from the bundled shape data, numbers and validated hex colours
  $('[data-empty]').hidden = list.length > 0;
  status.textContent = `${list.length} ${list.length === 1 ? 'shape' : 'shapes'}${filter !== 'all' ? ' in ' + CATS[filter] : ''}${query ? ` matching “${query}”` : ''}`;
  more(true);
  if (reset && window.scrollY > $('.bar').offsetTop) window.scrollTo({ top: $('.bar').offsetTop, behavior: 'instant' });
}

let loading = false, gen = 0;
function more(first) {
  if (loading || shown >= list.length) return;
  loading = true;
  const next = list.slice(shown, shown + BATCH);
  // wireframe tiles first, so the grid never jumps; the shapes swap in on the next frames
  const skels = next.map(() => { const li = document.createElement('li'); li.className = 'tile skel'; li.innerHTML = '<div></div>'; grid.append(li); return li; }); // proui-ignore SEC-06 markup built only from the bundled shape data, numbers and validated hex colours
  const g = gen;
  const swap = () => {
    if (g !== gen) return;
    next.forEach((s, i) => { const t = document.createElement('template'); t.innerHTML = tileHTML(s, i % 26); t.content.firstChild.style.setProperty('--i', i % 26); skels[i].replaceWith(t.content.firstChild); }); // proui-ignore SEC-06 markup built only from the bundled shape data, numbers and validated hex colours
    shown += next.length; loading = false;
    if (shown < list.length && near()) more();
  };
  first ? requestAnimationFrame(swap) : setTimeout(swap, 220);
}
const sentinel = $('[data-sentinel]');
const near = () => sentinel.getBoundingClientRect().top < innerHeight + 700;
new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) more(); }, { rootMargin: '700px 0px' }).observe(sentinel);

grid.addEventListener('click', (e) => {
  const t = e.target.closest('.tile[data-id]'); if (!t) return;
  const s = SHAPES[t.dataset.id - 1];
  if (e.target.closest('[data-copy]')) return copyText(svgFile(s), `${s.name} SVG copied`);
  open(s);
});

/* ---------- detail sheet ---------- */
const sheet = $('[data-sheet]');
$('[data-sizes]').innerHTML = SIZES.map((n) => `<button type="button" data-px="${n}" aria-pressed="${n === size}">${n}</button>`).join(''); // proui-ignore SEC-06 markup built only from the bundled shape data, numbers and validated hex colours
$('[data-sizes]').addEventListener('click', (e) => { const b = e.target.closest('[data-px]'); if (b) setSize(+b.dataset.px); });
$('[data-size]').addEventListener('input', (e) => { const n = Math.round(+e.target.value); if (n >= 16 && n <= 8192) setSize(n, true); });
function setSize(n, typed) { size = n; $$('[data-px]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.px === n)); if (!typed) $('[data-size]').value = n; }

$('[data-tabs]').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; renderCode(); } });
$('[data-tabs]').addEventListener('keydown', (e) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  const tabs = $$('[data-tab]'), i = tabs.findIndex((t) => t.dataset.tab === tab), n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
  tab = n.dataset.tab; renderCode(); n.focus();
});

function open(s, fromHash) {
  current = s; renderSheet();
  if (!sheet.open) { sheet.classList.remove('closing'); sheet.showModal(); }
  const h = `#/${String(s.id).padStart(3, '0')}`;
  if (location.hash !== h) history[fromHash ? 'replaceState' : 'pushState'](null, '', h);
}
function close() {
  if (!sheet.open) return;
  const t = $(`.tile[data-id="${current?.id}"] > button`);
  sheet.classList.add('closing');
  const done = () => { sheet.classList.remove('closing'); sheet.close(); };
  matchMedia('(prefers-reduced-motion: reduce)').matches ? done() : setTimeout(done, 280);
  current = null;
  if (location.hash) history.pushState(null, '', location.pathname + location.search);
  t?.focus();
}
function renderSheet() {
  const s = current;
  $('[data-shname]').textContent = s.name;
  $('[data-shcat]').textContent = `${CATS[s.cat]} · #${String(s.id).padStart(3, '0')}`;
  $('[data-stage]').innerHTML = svgFile(s); // proui-ignore SEC-06 markup built only from the bundled shape data, numbers and validated hex colours
  renderCode();
}
function code() {
  const s = current, svg = svgFile(s);
  if (tab === 'svg') return svg;
  if (tab === 'img') return `<img src="${dataUri(svg)}" width="96" height="96" alt="">`;
  if (tab === 'css') return `.shape {\n  width: 96px;\n  aspect-ratio: 1;\n  background: url("${dataUri(svg)}") center / contain no-repeat;\n}`;
  const name = s.name.replace(/\s+/g, '');
  return `export function ${name}(props) {\n  return (\n    ${svg.replace('<svg ', '<svg {...props} ').replace(/stop-color/g, 'stopColor').replace(/gradientUnits/g, 'gradientUnits').replace(/gradientTransform/g, 'gradientTransform')}\n  );\n}`;
}
function renderCode() {
  $$('[data-tab]').forEach((b) => { b.setAttribute('aria-selected', b.dataset.tab === tab); b.tabIndex = b.dataset.tab === tab ? 0 : -1; });
  $('[data-code]').value = code();
}
function step(d) { if (!current) return; const i = list.indexOf(current), n = list[(i + d + list.length) % list.length] || SHAPES[(current.id - 1 + d + SHAPES.length) % SHAPES.length]; open(n, true); }

$('[data-close]').addEventListener('click', close);
$('[data-prev]').addEventListener('click', () => step(-1));
$('[data-next]').addEventListener('click', () => step(1));
sheet.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
sheet.addEventListener('click', (e) => { if (e.target === sheet) close(); });
sheet.addEventListener('keydown', (e) => {
  if (e.target.matches('input, textarea')) return;
  if (e.key === 'ArrowRight' && !e.target.closest('[data-tabs]')) step(1);
  if (e.key === 'ArrowLeft' && !e.target.closest('[data-tabs]')) step(-1);
});
$('[data-copysvg]').addEventListener('click', (e) => copyText(svgFile(current), 'SVG copied', e.currentTarget));
$('[data-copycode]').addEventListener('click', (e) => copyText(code(), 'Code copied', e.currentTarget));
$('[data-copypng]').addEventListener('click', async (e) => {
  const btn = e.currentTarget, s = current;
  try {
    if (!window.ClipboardItem) throw new Error('no clipboard images');
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': raster(s, 1024, 'png') })]);
    flash(btn, 'Copied'); toast('PNG copied, 1024 px');
  } catch { download(s, 'png'); toast('This browser cannot copy images, so the PNG was downloaded'); }
});
$$('[data-dl]').forEach((b) => b.addEventListener('click', () => download(current, b.dataset.dl, b)));

/* ---------- export ---------- */
function raster(s, px, type) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(new Blob([svgFile(s, px)], { type: 'image/svg+xml' }));
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = px;
      const g = c.getContext('2d');
      if (type === 'jpg') { g.fillStyle = S.bg === 'none' ? '#0e0e10' : S.bg; g.fillRect(0, 0, px, px); }
      g.drawImage(img, 0, 0, px, px); URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? res(b) : rej(new Error('canvas'))), type === 'jpg' ? 'image/jpeg' : 'image/png', 0.94);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
    img.src = url;
  });
}
async function download(s, type, btn) {
  try {
    const blob = type === 'svg' ? new Blob([svgFile(s, size)], { type: 'image/svg+xml' }) : await raster(s, size, type);
    const a = document.createElement('a'), url = URL.createObjectURL(blob);
    a.href = url; a.download = `${slug(s)}-${size}.${type}`; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    if (btn) flash(btn, 'Saved');
    toast(`${type.toUpperCase()} saved, ${size} px${type === 'jpg' && S.bg === 'none' ? ' on coal, as JPG has no transparency' : ''}`);
  } catch { toast('That size is too large for this browser. Try a smaller one.'); }
}

/* ---------- feedback ---------- */
async function copyText(text, msg, btn) {
  try { await navigator.clipboard.writeText(text); }
  catch { const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.className = 'sr'; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
  if (btn) flash(btn, 'Copied');
  toast(msg);
}
function flash(btn, word) {
  const old = btn.dataset.label || btn.textContent; btn.dataset.label = old; btn.textContent = word; btn.classList.add('ok');
  clearTimeout(btn._t); btn._t = setTimeout(() => { btn.textContent = old; btn.classList.remove('ok'); }, 1300);
}
const toastEl = $('[data-toast]'); let tt;
function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('show'), 2200); }

/* ---------- routing ---------- */
function fromHash() {
  const m = location.hash.match(/^#\/(\d{1,3})$/), s = m && SHAPES[+m[1] - 1];
  if (s) open(s, true); else if (sheet.open) close();
}
addEventListener('popstate', fromHash);

syncUI();
refresh();
fromHash();

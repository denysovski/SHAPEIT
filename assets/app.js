import { SHAPES, CATS } from './shapes.js?v=14';
import Lenis from './vendor/lenis.mjs?v=1';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;

// Trusted Types: the page CSP only lets this one policy write HTML, and it refuses anything script-like
const TT = window.trustedTypes ? trustedTypes.createPolicy('shapeit', {
  createHTML(h) { if (/<script|<iframe|<object|\son\w+\s*=|javascript:/i.test(h)) throw new TypeError('blocked markup'); return h; },
}) : { createHTML: (h) => h };
const html = (el, h) => { el.innerHTML = TT.createHTML(h); }; // proui-ignore SEC-06 every write goes through the Trusted Types policy above

/* smooth wheel scrolling (Lenis) for a mouse or trackpad; touch and reduced motion keep native scrolling */
let lenis = null;
try {
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    lenis = new Lenis({ autoRaf: true, lerp: 0.11, smoothWheel: true, syncTouch: false, anchors: true, allowNestedScroll: true, prevent: (n) => !!n?.closest?.('.dd-panel, .sheet, textarea') });
  }
} catch { lenis = null; }
if (lenis) {
  // grabbing the scrollbar while Lenis still glides: stop the glide, so the two never pull the page in turns
  const stopGlide = () => { if (lenis.isScrolling === 'smooth') lenis.reset(); };
  addEventListener('pointerdown', (e) => { if (e.clientX >= root.clientWidth || e.clientY >= root.clientHeight) stopGlide(); }, { capture: true });
  // browsers that send no pointer event for the scrollbar: a jump Lenis did not make means the person moved the page
  let wheelAt = 0;
  addEventListener('wheel', () => { wheelAt = performance.now(); }, { passive: true, capture: true });
  addEventListener('scroll', () => { if (lenis.isScrolling === 'smooth' && performance.now() - wheelAt > 120 && Math.abs(scrollY - lenis.animatedScroll) > 6) lenis.reset(); }, { passive: true });
}
const pageTo = (y) => (lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo({ top: y, behavior: 'instant' }));

/* ---------- state ---------- */
const GPRESETS = {
  Lime: ['linear', 135, ['#f2f1ee', '#b8ee43']], Acid: ['linear', 160, ['#b8ee43', '#2fd18a']], Mint: ['linear', 135, ['#d9fff0', '#3fd8c3']],
  Ocean: ['linear', 170, ['#2ab5ff', '#0a2a8a']], Sky: ['linear', 180, ['#e6f4ff', '#7b8cff']], Violet: ['linear', 200, ['#5b3df5', '#ff6ad5']],
  Candy: ['linear', 135, ['#ff7ad9', '#ffd36a']], Sunset: ['linear', 170, ['#ff5f6d', '#ffc371']], Ember: ['linear', 180, ['#ffb04a', '#ff3c00', '#7a1200']],
  Peach: ['linear', 135, ['#ffe1c6', '#ff8a65']], Aurora: ['linear', 135, ['#3fd8c3', '#7b8cff', '#ff7ad9']], Rainbow: ['linear', 90, ['#ff5f6d', '#ffc371', '#b8ee43', '#2ab5ff', '#7b5cff']],
  Chrome: ['linear', 180, ['#ffffff', '#8a8984', '#f2f1ee', '#55555b']], Steel: ['linear', 160, ['#c9d3dd', '#5c6b7a']], Glow: ['radial', 0, ['#ffffff', '#b8ee43']], Orb: ['radial', 0, ['#ffd36a', '#ff5f6d', '#5b3df5']],
};
const fromPreset = ([type, angle, cols]) => ({ type, angle, cx: 35, cy: 30, size: 90, stops: cols.map((c, i) => ({ c, p: Math.round((i / (cols.length - 1)) * 100) })) });
const DEFAULT = { fill: 'solid', c1: '#f2f1ee', grad: fromPreset(GPRESETS.Lime), pad: 8, bg: 'none', radius: 0 };
const store = {
  get() { try { return { ...DEFAULT, ...JSON.parse(localStorage.getItem('shapeit') || '{}') }; } catch { return { ...DEFAULT }; } },
  set(v) { try { localStorage.setItem('shapeit', JSON.stringify(v)); } catch { /* private mode: keep it in memory */ } },
};
let S = store.get();
const HEX = /^#[0-9a-f]{6}$/i;
if (!HEX.test(S.c1)) S.c1 = DEFAULT.c1;
if (S.bg !== 'none' && !HEX.test(S.bg)) S.bg = 'none';
if (!['solid', 'gradient'].includes(S.fill)) S.fill = 'solid';
const clamp = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : d);
{ // a stored gradient is used only if every part of it checks out
  const g = S.grad, ok = g && ['linear', 'radial'].includes(g.type) && Array.isArray(g.stops) && g.stops.length >= 2 && g.stops.length <= 8 && g.stops.every((t) => t && HEX.test(t.c));
  S.grad = ok ? { type: g.type, angle: clamp(g.angle, 0, 360, 135), cx: clamp(g.cx, 0, 100, 50), cy: clamp(g.cy, 0, 100, 50), size: clamp(g.size, 20, 150, 75), stops: g.stops.map((t) => ({ c: t.c, p: clamp(t.p, 0, 100, 0) })) } : structuredClone(DEFAULT.grad);
}
S.pad = clamp(S.pad, 0, 30, 8); S.radius = clamp(S.radius, 0, 50, 0);

const SWATCHES = ['#f2f1ee', '#ffffff', '#b8ee43', '#2fd18a', '#3fd8c3', '#2ab5ff', '#7b8cff', '#5b3df5', '#ff7ad9', '#ff5f6d', '#ff6a3d', '#ffc371', '#ffd36a', '#8a8984', '#55555b', '#0e0e10'];
const SIZES = [64, 128, 256, 512, 1024, 2048, 4096];
const BATCH = 52;

let filter = 'all', query = '', list = SHAPES, shown = 0, current = null, size = 512, tab = 'svg';

/* ---------- svg building ---------- */
const box = () => { const p = (S.pad / 100) * 100; return { x: -p, w: 100 + 2 * p }; };
const sorted = () => S.grad.stops.slice().sort((a, b) => a.p - b.p);
// one SVG gradient element; the angle follows CSS (0 points up, 90 to the right)
function gradDef(id) {
  const g = S.grad, st = sorted().map((t) => `<stop offset="${t.p / 100}" stop-color="${t.c}"/>`).join('');
  return g.type === 'radial'
    ? `<radialGradient id="${id}" cx="${g.cx / 100}" cy="${g.cy / 100}" r="${g.size / 100}">${st}</radialGradient>`
    : `<linearGradient id="${id}" gradientTransform="rotate(${g.angle - 90} .5 .5)">${st}</linearGradient>`;
}
const cssGrad = (deg) => S.grad.type === 'radial'
  ? `radial-gradient(${S.grad.size}% ${S.grad.size}% at ${S.grad.cx}% ${S.grad.cy}%, ${sorted().map((t) => `${t.c} ${t.p}%`).join(', ')})`
  : `linear-gradient(${deg ?? S.grad.angle}deg, ${sorted().map((t) => `${t.c} ${t.p}%`).join(', ')})`;

// a standalone SVG file: what people copy, download and embed
function svgFile(shape, px) {
  const { x, w } = box(), id = `g${shape.id}`, grad = S.fill === 'gradient';
  const sz = px ? ` width="${px}" height="${px}"` : '';
  const bg = S.bg === 'none' ? '' : `<rect x="${x}" y="${x}" width="${w}" height="${w}" rx="${(S.radius / 100) * w}" fill="${S.bg}"/>`;
  const defs = grad ? `<defs>${gradDef(id)}</defs>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="geometricPrecision" viewBox="${x} ${x} ${w} ${w}"${sz}>${defs}${bg}<path fill="${grad ? `url(#${id})` : S.c1}" d="${shape.d}"/></svg>`;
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
html($('[data-cats]'), [['all', 'All', SHAPES.length], ...Object.entries(CATS).filter(([k]) => counts[k]).map(([k, v]) => [k, v, counts[k]])]
  .map(([k, v, n]) => `<button class="chip" type="button" data-cat="${k}" aria-pressed="${k === 'all'}">${v}<small>${n}</small></button>`).join('')
  + '<button class="chip more" type="button" data-more aria-expanded="false"><span>See more</span><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3 3 9"/></svg></button>');
// desktop: while the bar is stuck to the top, only All, the active category and "See more" show,
// and the space the hidden chips took stays as a margin, so nothing below jumps
const barEl = $('.bar'), wide = matchMedia('(min-width: 1181px)');
let barFull = 0;
const keepSpace = () => { barEl.style.marginBottom = barEl.classList.contains('stuck') && wide.matches ? `${Math.max(0, barFull - barEl.offsetHeight)}px` : ''; };
new IntersectionObserver(([e]) => {
  const stuck = !e.isIntersecting && e.boundingClientRect.top < 0;
  if (stuck === barEl.classList.contains('stuck')) return;
  const before = barEl.offsetHeight;
  barEl.classList.toggle('stuck', stuck);
  if (!stuck) { $('[data-cats]').classList.remove('open'); const m = $('[data-more]'); m.setAttribute('aria-expanded', 'false'); $('span', m).textContent = 'See more'; }
  if (stuck) barFull = before; keepSpace();
}).observe($('[data-barsentinel]'));
// phones and tablets: the first 8 categories, the rest behind "See more"
$('[data-more]').addEventListener('click', (e) => {
  const b = e.currentTarget, open = b.getAttribute('aria-expanded') !== 'true', box = $('[data-cats]'), from = box.offsetHeight;
  b.setAttribute('aria-expanded', open); box.classList.toggle('open', open); $('span', b).textContent = open ? 'Close' : 'See more'; keepSpace();
  const to = box.offsetHeight;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) box.animate([{ height: from + 'px', overflow: 'hidden' }, { height: to + 'px', overflow: 'hidden' }], { duration: 380, easing: 'cubic-bezier(.16, 1, .3, 1)' });
});
$('[data-cats]').addEventListener('click', (e) => {
  const b = e.target.closest('[data-cat]'); if (!b) return;
  b.closest('[data-cats]').classList.toggle('picked-late', [...$$('[data-cat]')].indexOf(b) >= 8);
  filter = b.dataset.cat;
  $$('[data-cat]').forEach((c) => c.setAttribute('aria-pressed', c === b));
  refresh(true);
});
let qt;
$('[data-search]').addEventListener('input', (e) => { clearTimeout(qt); qt = setTimeout(() => { query = e.target.value.trim().toLowerCase(); refresh(true); }, 120); });

/* ---------- toolbar: dropdowns ---------- */
let openDD = null;
// Closing plays a short exit before the panel is hidden; opening again mid-exit simply cancels it, so fast clicks
// never leave a panel stuck half-gone.
function hidePanel(p) {
  p.classList.add('is-closing');
  const done = () => { clearTimeout(p._t); p.removeEventListener('animationend', done); if (p.classList.contains('is-closing')) { p.classList.remove('is-closing'); p.hidden = true; } };
  p.addEventListener('animationend', done); p._t = setTimeout(done, 220); // reduced motion has no animation: still hide
}
function closeDD(focus) { if (!openDD) return; const b = $('.dd-btn', openDD); b.setAttribute('aria-expanded', 'false'); hidePanel($('.dd-panel', openDD)); if (focus) b.focus(); openDD = null; }
$$('.dd').forEach((dd) => {
  const b = $('.dd-btn', dd), p = $('.dd-panel', dd);
  b.addEventListener('click', () => { const was = openDD === dd; closeDD(); if (!was) { openDD = dd; b.setAttribute('aria-expanded', 'true'); clearTimeout(p._t); p.classList.remove('is-closing'); p.hidden = false; } });
});
document.addEventListener('pointerdown', (e) => { if (openDD && !e.composedPath().includes(openDD)) closeDD(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openDD) closeDD(true); });

html($('[data-swatches]'), SWATCHES.map((c) => `<button type="button" data-sw="${c}" aria-label="Colour ${c}" aria-pressed="false"></button>`).join(''));
$$('[data-sw]').forEach((b) => b.style.setProperty('--sw', b.dataset.sw));
$('[data-swatches]').addEventListener('click', (e) => { const b = e.target.closest('[data-sw]'); if (b) set({ c1: b.dataset.sw }); });
// switching Solid and Gradient: the menu grows or shrinks smoothly instead of jumping
function resize(panel, change) {
  const from = panel.offsetHeight; change();
  const to = panel.offsetHeight;
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  panel.animate([{ height: from + 'px', overflow: 'hidden' }, { height: to + 'px', overflow: 'hidden' }], { duration: 380, easing: 'cubic-bezier(.16, 1, .3, 1)' });
  const fresh = panel.querySelector(S.fill === 'gradient' ? '[data-gradient]' : '[data-solid]');
  fresh?.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'ease-out' });
}
$$('[data-fill]').forEach((b) => b.addEventListener('click', () => { if (S.fill === b.dataset.fill) return; resize($('#m-colour'), () => { set({ fill: b.dataset.fill }); drawBar(); }); }));
$('[data-c1]').addEventListener('input', (e) => set({ c1: e.target.value }));

/* gradient editor, the same model as BrandIt: stops on a bar, drag to move, click the bar to add */
let gStop = 0;
const G = (patch) => set({ grad: { ...S.grad, ...patch } });
html($('[data-gpresets]'), Object.keys(GPRESETS).map((k) => `<button type="button" data-gp="${k}" aria-label="${k} gradient"></button>`).join(''));
$$('[data-gp]').forEach((b) => { const g = fromPreset(GPRESETS[b.dataset.gp]), st = g.stops.map((t) => `${t.c} ${t.p}%`).join(', '); b.style.setProperty('--sw', g.type === 'radial' ? `radial-gradient(circle at 35% 30%, ${st})` : `linear-gradient(${g.angle}deg, ${st})`); });
$('[data-gpresets]').addEventListener('click', (e) => { const b = e.target.closest('[data-gp]'); if (!b) return; gStop = 0; set({ grad: fromPreset(GPRESETS[b.dataset.gp]) }); drawBar(); });
$$('[data-gtype]').forEach((b) => b.addEventListener('click', () => { if (S.grad.type !== b.dataset.gtype) resize($('#m-colour'), () => G({ type: b.dataset.gtype })); }));
$('[data-angle]').addEventListener('input', (e) => G({ angle: +e.target.value }));
$('[data-gcx]').addEventListener('input', (e) => G({ cx: +e.target.value }));
$('[data-gcy]').addEventListener('input', (e) => G({ cy: +e.target.value }));
$('[data-gsize]').addEventListener('input', (e) => G({ size: +e.target.value }));
const editStop = (patch) => { const stops = S.grad.stops.map((t, i) => (i === gStop ? { ...t, ...patch } : t)); G({ stops }); };
$('[data-gcol]').addEventListener('input', (e) => { editStop({ c: e.target.value }); drawBar(); });
$('[data-gpos]').addEventListener('input', (e) => { editStop({ p: +e.target.value }); drawBar(); });
$('[data-gdel]').addEventListener('click', () => { if (S.grad.stops.length < 3) return; G({ stops: S.grad.stops.filter((_, i) => i !== gStop) }); gStop = 0; drawBar(); });
const bar = $('[data-gbar]');
function drawBar() {
  gStop = Math.min(gStop, S.grad.stops.length - 1);
  bar.style.setProperty('--bar', `linear-gradient(90deg, ${sorted().map((t) => `${t.c} ${t.p}%`).join(', ')})`);
  html(bar, S.grad.stops.map((t, i) => `<button type="button" class="gc-stop${i === gStop ? ' on' : ''}" data-gs="${i}" aria-label="Colour stop ${i + 1} at ${t.p}%" aria-pressed="${i === gStop}"></button>`).join(''));
  $$('[data-gs]', bar).forEach((b) => { const t = S.grad.stops[+b.dataset.gs]; b.style.left = t.p + '%'; b.style.setProperty('--c', t.c); });
  const t = S.grad.stops[gStop];
  $('[data-gcol]').value = t.c; $('[data-gpos]').value = t.p; $('[data-gposout]').textContent = t.p + '%';
  $('[data-gdel]').disabled = S.grad.stops.length < 3;
}
const barPos = (x) => { const r = bar.getBoundingClientRect(); return Math.round(Math.max(0, Math.min(100, ((x - r.left) / r.width) * 100))); };
bar.addEventListener('pointerdown', (e) => {
  const h = e.target.closest('[data-gs]');
  if (!h) { // add a stop where the bar was pressed, in the colour of the nearest stop to its right
    const p = barPos(e.clientX), nb = sorted().find((t) => t.p >= p) || sorted().at(-1);
    if (S.grad.stops.length >= 8) return toast('Eight stops at most');
    G({ stops: [...S.grad.stops, { c: nb.c, p }] }); gStop = S.grad.stops.length - 1; drawBar(); return;
  }
  gStop = +h.dataset.gs; drawBar();
  const el = $(`[data-gs="${gStop}"]`, bar); el.setPointerCapture?.(e.pointerId);
  const move = (ev) => { const p = barPos(ev.clientX); editStop({ p }); el.style.left = p + '%'; bar.style.setProperty('--bar', `linear-gradient(90deg, ${sorted().map((t) => `${t.c} ${t.p}%`).join(', ')})`); $('[data-gpos]').value = p; $('[data-gposout]').textContent = p + '%'; };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', () => { el.removeEventListener('pointermove', move); drawBar(); }, { once: true });
});
bar.addEventListener('keydown', (e) => {
  const h = e.target.closest('[data-gs]'); if (!h || !['ArrowLeft', 'ArrowRight', 'Delete', 'Backspace'].includes(e.key)) return;
  e.preventDefault(); gStop = +h.dataset.gs;
  if (e.key.startsWith('Arrow')) editStop({ p: Math.max(0, Math.min(100, S.grad.stops[gStop].p + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 10 : 1))) });
  else if (S.grad.stops.length > 2) { G({ stops: S.grad.stops.filter((_, i) => i !== gStop) }); gStop = 0; }
  drawBar(); $(`[data-gs="${gStop}"]`, bar)?.focus();
});
$('[data-pad]').addEventListener('input', (e) => set({ pad: +e.target.value }));
$$('[data-padset]').forEach((b) => b.addEventListener('click', () => set({ pad: +b.dataset.padset })));
$$('[data-bg]').forEach((b) => b.addEventListener('click', () => set({ bg: b.dataset.bg })));
$('[data-bgc]').addEventListener('input', (e) => set({ bg: e.target.value }));
$('[data-radius]').addEventListener('input', (e) => set({ radius: +e.target.value }));
$('[data-reset]').addEventListener('click', () => { gStop = 0; set(structuredClone(DEFAULT)); drawBar(); toast('Style reset'); });

let raf, rt;
function set(patch) {
  S = { ...S, ...patch }; store.set(S); syncUI();
  cancelAnimationFrame(raf); clearTimeout(rt); raf = requestAnimationFrame(() => { clearTimeout(rt); redraw(); }); rt = setTimeout(() => { cancelAnimationFrame(raf); redraw(); }, 120);
}
function syncUI() {
  const grad = S.fill === 'gradient';
  $$('[data-fill]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.fill === S.fill));
  $$('[data-sw]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.sw.toLowerCase() === S.c1.toLowerCase()));
  $('[data-c1]').value = S.c1;
  $('[data-solid]').hidden = grad; $('[data-gradient]').hidden = !grad;
  const g = S.grad, radial = g.type === 'radial';
  $$('[data-gtype]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.gtype === g.type));
  $('[data-glinear]').hidden = radial; $('[data-gradial]').hidden = !radial;
  $('[data-angle]').value = g.angle; $('[data-angleout]').textContent = g.angle + '°';
  for (const k of ['cx', 'cy', 'size']) { $(`[data-g${k}]`).value = g[k]; $(`[data-g${k}out]`).textContent = g[k] + '%'; }
  const key = JSON.stringify(g); $$('[data-gp]').forEach((b) => b.setAttribute('aria-pressed', JSON.stringify(fromPreset(GPRESETS[b.dataset.gp])) === key));
  $('[data-pad]').value = S.pad; $('[data-padout]').textContent = S.pad + '%'; $('[data-padout2]').textContent = S.pad + '%';
  $$('[data-padset]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.padset === S.pad))); // the preset that matches shows as chosen
  $$('[data-bg]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.bg === S.bg));
  $('[data-radius]').value = S.radius; $('[data-radiusout]').textContent = S.radius + '%';
  root.style.setProperty('--dotbg', grad ? cssGrad() : S.c1);
  html($('[data-defs]'), gradDef('sg'));
  if (S.bg === 'none') root.style.removeProperty('--bgdot'); else root.style.setProperty('--bgdot', S.bg);
}
function redraw() {
  $$('.tile[data-id]').forEach((t) => { html($('.art', t), svgTile(SHAPES[t.dataset.id - 1])); });
  if (current) renderSheet();
}

/* ---------- grid with skeletons and infinite scroll ---------- */
const grid = $('[data-grid]'), status = $('[data-status]');
const tileHTML = (s) => `<li class="tile in" data-id="${s.id}"><button type="button" aria-label="${s.name}, open"><span class="art">${svgTile(s)}</span></button><button class="copy" type="button" data-copy aria-label="Copy ${s.name} as SVG"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg></button></li>`;

function match(s) {
  if (filter !== 'all' && s.cat !== filter) return false;
  if (!query) return true;
  const q = query.replace(/^#/, '');
  return s.name.toLowerCase().includes(q) || CATS[s.cat].toLowerCase().includes(q) || String(s.id).padStart(3, '0').includes(q);
}

function refresh(reset) {
  gen++; loading = false; clock = 0;
  list = SHAPES.filter(match); shown = 0; html(grid, '');
  $('[data-empty]').hidden = list.length > 0;
  status.textContent = `${list.length} ${list.length === 1 ? 'shape' : 'shapes'}${filter !== 'all' ? ' in ' + CATS[filter] : ''}${query ? ` matching “${query}”` : ''}`;
  more(true);
  if (reset && window.scrollY > $('.bar').offsetTop) pageTo($('.bar').offsetTop);
}

let loading = false, gen = 0, clock = 0;
function more(first) {
  if (loading || shown >= list.length) return;
  loading = true;
  const next = list.slice(shown, shown + BATCH);
  // wireframe tiles first, so the grid never jumps; the shapes swap in on the next frames
  const skels = next.map(() => { const li = document.createElement('li'); li.className = 'tile skel'; html(li, '<div></div>'); grid.append(li); return li; });
  const g = gen;
  const swap = () => {
    if (g !== gen) return;
    // tiles appear strictly in reading order: left to right, row after row, and a new batch waits for the last one
    const now = performance.now(); clock = Math.max(clock, now);
    const step = Math.max(4, Math.min(14, 700 / next.length - (clock - now) / next.length));
    next.forEach((s, i) => {
      const t = document.createElement('template'); html(t, tileHTML(s));
      const li = t.content.firstChild; li.style.animationDelay = `${Math.round(clock - now + i * step)}ms`; skels[i].replaceWith(li);
    });
    clock += next.length * step;
    shown += next.length; loading = false;
    if (shown < list.length && near()) more();
  };
  // a frame when the page is drawing, a timer as a fallback (background tabs pause frames)
  let ran = false; const once = () => { if (!ran) { ran = true; swap(); } };
  if (first) { requestAnimationFrame(once); setTimeout(once, 80); } else setTimeout(once, 220);
}
const sentinel = $('[data-sentinel]');
const near = () => sentinel.getBoundingClientRect().top < innerHeight + 700;
new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) more(); }, { rootMargin: '700px 0px' }).observe(sentinel);

grid.addEventListener('click', (e) => {
  const t = e.target.closest('.tile[data-id]'); if (!t) return;
  const s = SHAPES[t.dataset.id - 1];
  const cp = e.target.closest('[data-copy]');
  if (cp) {
    // the pop runs on the separate scale property, so it never fights the hover and leave transitions on transform
    clearTimeout(cp._done); cp.classList.add('done'); cp._done = setTimeout(() => cp.classList.remove('done'), 1200);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) cp.animate([{ scale: 1 }, { scale: 1.22 }, { scale: 1 }], { duration: 420, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    return copyText(svgFile(s), `${s.name} SVG copied`);
  }
  open(s);
});

/* ---------- detail sheet ---------- */
const sheet = $('[data-sheet]');
html($('[data-sizes]'), SIZES.map((n) => `<button type="button" data-px="${n}" aria-pressed="${n === size}">${n}</button>`).join(''));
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
  if (!sheet.open) { sheet.classList.remove('closing'); sheet.showModal(); lenis?.stop(); }
  const h = `#/${String(s.id).padStart(3, '0')}`;
  if (location.hash !== h) history[fromHash ? 'replaceState' : 'pushState'](null, '', h);
}
function close() {
  if (!sheet.open) return;
  const t = $(`.tile[data-id="${current?.id}"] > button`);
  sheet.classList.add('closing');
  const done = () => { sheet.classList.remove('closing'); sheet.close(); lenis?.start(); };
  matchMedia('(prefers-reduced-motion: reduce)').matches ? done() : setTimeout(done, 190);
  current = null;
  if (location.hash) history.pushState(null, '', location.pathname + location.search);
  t?.focus();
}
function renderSheet() {
  const s = current;
  $('[data-shname]').textContent = s.name;
  $('[data-shcat]').textContent = `${CATS[s.cat]} · #${String(s.id).padStart(3, '0')}`;
  html($('[data-stage]'), svgFile(s));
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
// the toast is a popover, so it sits in the top layer above the open sheet instead of behind its backdrop
const canPop = typeof toastEl.showPopover === 'function';
if (canPop) toastEl.setAttribute('popover', 'manual');
function toast(msg) {
  toastEl.textContent = msg; toastEl.classList.toggle('over-sheet', sheet.open);
  if (canPop) { try { if (toastEl.matches(':popover-open')) toastEl.hidePopover(); toastEl.showPopover(); } catch { /* still shown below */ } }
  else if (sheet.open && toastEl.parentElement !== sheet) sheet.append(toastEl);
  setTimeout(() => toastEl.classList.add('show'), 16); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('show'), 2200); }

/* ---------- routing ---------- */
function fromHash() {
  const m = location.hash.match(/^#\/(\d{1,4})$/), s = m && SHAPES[+m[1] - 1];
  if (s) open(s, true); else if (sheet.open) close();
}
addEventListener('popstate', fromHash);

syncUI();
drawBar();
refresh();
fromHash();

// SHAPEIT shape generator. Every shape is drawn on a 100 x 100 box: round nodes joined by liquid bridges
// (metaball connectors), written as one <path> whose subpaths all wind the same way, so the nonzero fill
// rule renders them as one solid shape. Deterministic: the same seed always gives the same 350 shapes.

export const COUNT = 850;
export const CATS = { grid: 'Grid', dense: 'Dense', flower: 'Flower', ring: 'Ring', block: 'Block', cube: 'Cube', spark: 'Spark', star: 'Asterisk', burst: 'Burst', swirl: 'Swirl', petal: 'Petal', cross: 'Cross', target: 'Target', planet: 'Planet', dots: 'Dots', arrow: 'Arrow', mark: 'Mark', split: 'Split', stripes: 'Stripes', poly: 'Polygon', honey: 'Honey', lens: 'Lens', steps: 'Steps', loop: 'Loop', glyph: 'Glyph' };

const f = (n) => +n.toFixed(2);
const P = ([x, y]) => `${f(x)} ${f(y)}`;
const vec = ([x, y], a, r) => [x + r * Math.cos(a), y + r * Math.sin(a)];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const ang = (a, b) => Math.atan2(a[1] - b[1], a[0] - b[0]);

function circle([x, y], r) {
  return `M${f(x + r)} ${f(y)}A${f(r)} ${f(r)} 0 1 1 ${f(x - r)} ${f(y)}A${f(r)} ${f(r)} 0 1 1 ${f(x + r)} ${f(y)}Z`;
}

// Liquid bridge between two circles (after Varun Vachhar's metaball construction), closed with straight lines
// that run inside the circles. v sets how far the bridge reaches round each circle: higher is a thicker neck.
function bridge(c1, r1, c2, r2, v = 0.55, handle = 2.4) {
  const d = dist(c1, c2);
  if (d <= Math.abs(r1 - r2) || d > (r1 + r2) * 2.6) return '';
  let u1 = 0, u2 = 0;
  if (d < r1 + r2) {
    u1 = Math.acos((r1 * r1 + d * d - r2 * r2) / (2 * r1 * d));
    u2 = Math.acos((r2 * r2 + d * d - r1 * r1) / (2 * r2 * d));
  }
  const a = ang(c2, c1), spread = Math.acos((r1 - r2) / d);
  const a1 = a + u1 + (spread - u1) * v, a2 = a - u1 - (spread - u1) * v;
  const a3 = a + Math.PI - u2 - (Math.PI - u2 - spread) * v, a4 = a - Math.PI + u2 + (Math.PI - u2 - spread) * v;
  const p1 = vec(c1, a1, r1), p2 = vec(c1, a2, r1), p3 = vec(c2, a3, r2), p4 = vec(c2, a4, r2);
  const k = Math.min(v * handle, dist(p1, p3) / (r1 + r2)) * Math.min(1, (d * 2) / (r1 + r2));
  const h1 = vec(p1, a1 - Math.PI / 2, r1 * k), h2 = vec(p2, a2 + Math.PI / 2, r1 * k);
  const h3 = vec(p3, a3 + Math.PI / 2, r2 * k), h4 = vec(p4, a4 - Math.PI / 2, r2 * k);
  // winding: keep it clockwise on screen, like the circles
  const pts = [p1, p3, p4, p2];
  let area = 0; for (let i = 0; i < 4; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % 4]; area += x1 * y2 - x2 * y1; }
  return area >= 0
    ? `M${P(p1)}C${P(h1)} ${P(h3)} ${P(p3)}L${P(p4)}C${P(h4)} ${P(h2)} ${P(p2)}Z`
    : `M${P(p2)}C${P(h2)} ${P(h4)} ${P(p4)}L${P(p3)}C${P(h3)} ${P(h1)} ${P(p1)}Z`;
}

// any closed polygon, turned clockwise on screen
export function poly(pts) {
  let a = 0; for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]; a += x1 * y2 - x2 * y1; }
  const q = a >= 0 ? pts : [...pts].reverse();
  return 'M' + q.map(P).join('L') + 'Z';
}
// a straight tube between two circles, for links too long for a liquid bridge
function tube(c1, r1, c2, r2, w) {
  const a = ang(c2, c1) + Math.PI / 2, h = Math.min(r1, r2) * w;
  return poly([vec(c1, a, h), vec(c2, a, h), vec(c2, a + Math.PI, h), vec(c1, a + Math.PI, h)]);
}
function draw(nodes, edges, v) {
  return nodes.map((n) => circle(n.c, n.r)).join('') + edges.map(([i, j, vv]) => {
    const A = nodes[i], B = nodes[j], d = dist(A.c, B.c);
    return d > (A.r + B.r) * 1.25 ? tube(A.c, A.r, B.c, B.r, 0.5) : bridge(A.c, A.r, B.c, B.r, vv ?? v);
  }).join('');
}

// small seeded random
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (R, a) => a[Math.floor(R() * a.length)];

// connected random subgraph of a lattice: grow from a node, add some extra edges
function lattice(R, n, gap, r, opts = {}) {
  const off = 50 - (gap * (n - 1)) / 2, pos = (i) => [off + (i % n) * gap, off + Math.floor(i / n) * gap];
  const nb = (i) => {
    const x = i % n, y = Math.floor(i / n), out = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], ...(opts.diag ? [[1, 1], [-1, -1], [1, -1], [-1, 1]] : [])]) {
      const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < n && Y < n) out.push(Y * n + X);
    }
    return out;
  };
  const target = opts.size ?? Math.round(n * n * (0.45 + R() * 0.5));
  const inSet = new Set([Math.floor(R() * n * n)]), edges = [];
  let guard = 0;
  while (inSet.size < target && guard++ < 500) {
    const from = pick(R, [...inSet]), cand = nb(from).filter((j) => !inSet.has(j));
    if (!cand.length) continue;
    const to = pick(R, cand); inSet.add(to); edges.push([from, to]);
  }
  // a few extra edges make loops
  const ids = [...inSet];
  for (const i of ids) for (const j of nb(i)) if (j > i && inSet.has(j) && !edges.some(([a, b]) => (a === i && b === j) || (a === j && b === i)) && R() < (opts.loops ?? 0.25)) edges.push([i, j]);
  const map = new Map(ids.map((id, k) => [id, k]));
  const sizes = opts.vary ? ids.map(() => r * (0.78 + R() * 0.3)) : ids.map(() => r);
  return { nodes: ids.map((id, k) => ({ c: pos(id), r: sizes[k] })), edges: edges.map(([a, b]) => [map.get(a), map.get(b)]), key: ids.sort((a, b) => a - b).join('.') + '|' + edges.map(([a, b]) => [a, b].sort((x, y) => x - y).join('-')).sort().join(',') };
}

function flower(R) {
  const k = 3 + Math.floor(R() * 6), rC = 10 + R() * 8, rad = 25 + R() * 9, rP = 7 + R() * 7, rot = R() * Math.PI;
  const nodes = [{ c: [50, 50], r: rC }], edges = [], ring = R() < 0.25, skip = R() < 0.3 ? 1 + Math.floor(R() * (k - 1)) : -1;
  for (let i = 0; i < k; i++) { if (i === skip) continue; nodes.push({ c: vec([50, 50], rot + (i / k) * Math.PI * 2, rad), r: rP }); edges.push([0, nodes.length - 1]); }
  const hollow = ring;
  if (hollow) { nodes.shift(); edges.length = 0; for (let i = 0; i < nodes.length; i++) edges.push([i, (i + 1) % nodes.length]); }
  return { nodes, edges, key: `f${k}.${skip}.${ring}.${hollow}.${Math.round(rC)}.${Math.round(rP)}.${Math.round(rad)}` };
}

function ring(R) {
  const k = 4 + Math.floor(R() * 7), rad = 26 + R() * 8, rN = 7 + R() * 6, rot = R() * Math.PI, gapAt = R() < 0.35 ? Math.floor(R() * k) : -1;
  const nodes = [], edges = [];
  for (let i = 0; i < k; i++) nodes.push({ c: vec([50, 50], rot + (i / k) * Math.PI * 2, rad), r: i % 2 && R() < 0.5 ? rN * 0.75 : rN });
  for (let i = 0; i < k; i++) if (i !== gapAt) edges.push([i, (i + 1) % k]);
  if (R() < 0.35) { nodes.push({ c: [50, 50], r: 6 + R() * 6 }); if (R() < 0.6) edges.push([k, Math.floor(R() * k)]); }
  return { nodes, edges, key: `r${k}.${gapAt}.${nodes.length}.${Math.round(rN)}.${Math.round(rad)}` };
}




// Blocks: rounded squares on a lattice joined by straight bars. Blocky, technical.
function block(R) {
  const n = R() < 0.5 ? 3 : 4, gap = n === 3 ? 30 : 22.5, half = n === 3 ? 11 : 8.2, rr = half * (0.25 + R() * 0.45);
  const g = lattice(R, n, gap, 1, { loops: 0.2 });
  const sq = ([x, y]) => { const a = half, b = rr; return `M${f(x - a + b)} ${f(y - a)}H${f(x + a - b)}Q${f(x + a)} ${f(y - a)} ${f(x + a)} ${f(y - a + b)}V${f(y + a - b)}Q${f(x + a)} ${f(y + a)} ${f(x + a - b)} ${f(y + a)}H${f(x - a + b)}Q${f(x - a)} ${f(y + a)} ${f(x - a)} ${f(y + a - b)}V${f(y - a + b)}Q${f(x - a)} ${f(y - a)} ${f(x - a + b)} ${f(y - a)}Z`; };
  const w = half * (0.45 + R() * 0.3);
  const bars = g.edges.map(([i, j]) => { const [x1, y1] = g.nodes[i].c, [x2, y2] = g.nodes[j].c; return poly(x1 === x2 ? [[x1 - w, Math.min(y1, y2)], [x1 + w, Math.min(y1, y2)], [x1 + w, Math.max(y1, y2)], [x1 - w, Math.max(y1, y2)]] : [[Math.min(x1, x2), y1 - w], [Math.max(x1, x2), y1 - w], [Math.max(x1, x2), y1 + w], [Math.min(x1, x2), y1 + w]]); });
  return { d: g.nodes.map((nd) => sq(nd.c)).join('') + bars.join(''), key: 'k' + n + g.key + Math.round(rr) + Math.round(w) };
}

// Cubes: isometric cubes as three separate faces with a thin gap; one to three cubes.
function cube(R) {
  const count = R() < 0.5 ? 1 : R() < 0.6 ? 2 : 3, s = count === 1 ? 30 : 19, gapF = 1.5 + R() * 2.5, missing = R() < 0.35 ? Math.floor(R() * 3) : -1;
  const c30 = Math.cos(Math.PI / 6), out = [];
  const one = ([cx, cy]) => {
    const top = [cx, cy - s], tl = [cx - s * c30, cy - s / 2], tr = [cx + s * c30, cy - s / 2], bl = [cx - s * c30, cy + s / 2], br = [cx + s * c30, cy + s / 2], bot = [cx, cy + s], mid = [cx, cy];
    const shrink = (pts) => { const m = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]); return pts.map((p) => { const dx = m[0] - p[0], dy = m[1] - p[1], L = Math.hypot(dx, dy); return [p[0] + (dx / L) * gapF, p[1] + (dy / L) * gapF]; }); };
    const faces = [[top, tr, mid, tl], [tl, mid, bot, bl], [mid, tr, br, bot]];
    faces.forEach((fc, i) => { if (i !== missing) out.push(poly(shrink(fc))); });
  };
  const centres = count === 1 ? [[50, 50]] : count === 2 ? (R() < 0.5 ? [[50 - s * c30, 50 + s / 2], [50 + s * c30, 50 - s / 2]] : [[50, 50 - s * 0.75], [50, 50 + s * 0.75 + 4]]) : [[50, 50 - s], [50 - s * c30, 50 + s / 2], [50 + s * c30, 50 + s / 2]];
  centres.forEach(one);
  return { d: out.join(''), key: `c${count}.${missing}.${Math.round(gapF)}.${centres.length && centres[0].map(Math.round).join()}` };
}

// Sparks: concave stars with 4 to 8 points, alone or in small groups.
function spark(R) {
  const star = ([cx, cy], k, ro, ri, rot) => { const pts = []; let d = ''; for (let i = 0; i < k; i++) { const a = rot + (i / k) * Math.PI * 2, b = a + Math.PI / k; pts.push([vec([cx, cy], a, ro), vec([cx, cy], b, ri)]); }
    d = `M${P(pts[0][0])}`; for (let i = 0; i < k; i++) { const next = pts[(i + 1) % k][0]; d += `Q${P(pts[i][1])} ${P(next)}`; } return d + 'Z'; };
  const k = pick(R, [4, 4, 5, 6, 8]), group = R() < 0.4, rot = -Math.PI / 2 + (R() < 0.5 ? 0 : Math.PI / k), ri = 2 + R() * 8;
  const parts = group ? [[42, 44, 30], [74, 26, 12], [72, 74, 9]].slice(0, 2 + Math.floor(R() * 2)) : [[50, 50, 40]];
  return { d: parts.map(([x, y, r]) => star([x, y], k, r, (r / 40) * ri * 1.4, rot)).join(''), key: `s${k}.${group}.${parts.length}.${Math.round(ri)}.${Math.round(rot * 10)}` };
}

// Glyphs: thick arc segments and bars, like a HUD or a futuristic letter.
function glyph(R) {
  const arc = (cx, cy, ro, ri, a0, a1) => { const p = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)], large = a1 - a0 > Math.PI ? 1 : 0;
    return `M${P(p(ro, a0))}A${f(ro)} ${f(ro)} 0 ${large} 1 ${P(p(ro, a1))}L${P(p(ri, a1))}A${f(ri)} ${f(ri)} 0 ${large} 0 ${P(p(ri, a0))}Z`; };
  const parts = [], segs = 2 + Math.floor(R() * 3), ro = 40, ri = 40 - (9 + R() * 9), gap = 0.12 + R() * 0.25, rot = R() * Math.PI * 2;
  for (let i = 0; i < segs; i++) { const span = (Math.PI * 2) / segs; if (R() < 0.85) parts.push(arc(50, 50, ro, ri, rot + i * span + gap, rot + (i + 1) * span - gap)); }
  if (R() < 0.6) { const r2 = ri - 8, r3 = r2 - (6 + R() * 6); if (r3 > 4) parts.push(arc(50, 50, r2, r3, rot + 0.4, rot + 0.4 + Math.PI * (0.6 + R() * 1.1))); }
  if (R() < 0.5) parts.push(circle([50, 50], 5 + R() * 6));
  return { d: parts.join(''), key: `g${segs}.${parts.length}.${Math.round(ri)}.${Math.round(gap * 100)}.${Math.round(rot * 10)}` };
}


// sampled arc points (keeps every outline simple, so poly() can fix its winding)
const arcPts = (c, r, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => vec(c, a0 + ((a1 - a0) * i) / n, r));

// Asterisks: tapered arms with rounded tips around a centre.
function star(R) {
  const k = pick(R, [3, 4, 5, 6, 6, 8]), L = 42, w0 = 4 + R() * 6, w1 = w0 * (1.15 + R() * 0.55), rot = -Math.PI / 2 + (R() < 0.3 ? Math.PI / k : 0), round = R() < 0.7;
  const arms = [];
  for (let i = 0; i < k; i++) {
    const a = rot + (i / k) * Math.PI * 2, n = a + Math.PI / 2, tip = vec([50, 50], a, L - (round ? w1 * 0.4 : 0));
    const pts = [vec([50, 50], n, w0), vec(tip, n, w1)];
    if (round) pts.push(...arcPts(tip, w1, n, n - Math.PI, 12).slice(1, -1).map((p, j, arr) => vec(tip, n - (Math.PI * (j + 1)) / (arr.length + 1), w1 * (0.55 + 0.45 * Math.abs(Math.cos((Math.PI * (j + 1)) / (arr.length + 1)))))));
    pts.push(vec(tip, n + Math.PI, w1), vec([50, 50], n + Math.PI, w0));
    arms.push(poly(pts));
  }
  return { d: circle([50, 50], w0 * 1.4) + arms.join(''), key: `a${k}.${Math.round(w0)}.${Math.round(w1)}.${round}.${Math.round(rot * 10)}` };
}

// Arrows: chevron heads, double and triple, with or without a tail, in eight directions.
function arrow(R) {
  const kind = pick(R, ['dart', 'dart', 'chev', 'double', 'tail', 'triple', 'split']), dir = Math.floor(R() * 8) * (Math.PI / 4), notch = 0.25 + R() * 0.45, t = 7 + R() * 7;
  const rot = (pts) => pts.map(([x, y]) => { const dx = x - 50, dy = y - 50, c = Math.cos(dir), s2 = Math.sin(dir); return [50 + dx * c - dy * s2, 50 + dx * s2 + dy * c]; });
  const dart = (x0, x1, h) => rot([[x0, 50 - h], [x1, 50], [x0, 50 + h], [x0 + (x1 - x0) * notch, 50]]);
  const chev = (x0, x1, h) => rot([[x0, 50 - h], [x0 + t, 50 - h], [x1, 50], [x0 + t, 50 + h], [x0, 50 + h], [x1 - t, 50]]);
  const parts = [];
  if (kind === 'dart') parts.push(dart(16, 86, 34));
  if (kind === 'chev') parts.push(chev(26, 76, 36));
  if (kind === 'double') parts.push(chev(14, 54, 32), chev(46, 86, 32));
  if (kind === 'triple') parts.push(chev(10, 40, 26), chev(36, 66, 26), chev(62, 92, 26));
  if (kind === 'tail') parts.push(dart(44, 88, 30), rot([[12, 50 - t / 1.6], [56, 50 - t / 1.6], [56, 50 + t / 1.6], [12, 50 + t / 1.6]]));
  if (kind === 'split') parts.push(rot([[14, 18], [86, 50], [14, 48]]), rot([[14, 52], [86, 50], [14, 82]]));
  return { d: parts.map(poly).join(''), key: `w${kind}.${Math.round(dir * 10)}.${Math.round(notch * 20)}.${Math.round(t)}` };
}

// Marks: a 2x2 or 3x3 tile grid where every tile holds one modular form (square, circle, quarter, half, triangle,
// leaf), like a geometric logo.
function mark(R) {
  const n = R() < 0.6 ? 2 : 3, size = n === 2 ? 76 : 80, gap = R() < 0.5 ? 0 : 3, cell = (size - gap * (n - 1)) / n, o = 50 - size / 2, parts = [];
  const forms = ['square', 'circle', 'quarter', 'quarter', 'half', 'tri', 'tri', 'leaf', 'empty', 'dot', 'bar', 'arch'];
  let filled = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const X = o + x * (cell + gap), Y = o + y * (cell + gap), C = [X, Y], q = Math.floor(R() * 4), form = pick(R, forms);
    const corners = [[X, Y], [X + cell, Y], [X + cell, Y + cell], [X, Y + cell]], k = corners[q];
    if (form === 'empty') continue; filled++;
    if (form === 'square') parts.push(poly(corners));
    if (form === 'circle') parts.push(circle([X + cell / 2, Y + cell / 2], cell / 2));
    if (form === 'tri') parts.push(poly([corners[q], corners[(q + 1) % 4], corners[(q + 3) % 4]]));
    if (form === 'quarter') { const a0 = [0, Math.PI / 2, Math.PI, -Math.PI / 2][q]; parts.push(poly([k, ...arcPts(k, cell, a0, a0 + Math.PI / 2)])); }
    if (form === 'half') { const mid = [[X + cell / 2, Y], [X + cell, Y + cell / 2], [X + cell / 2, Y + cell], [X, Y + cell / 2]][q], a0 = [0, Math.PI / 2, Math.PI, -Math.PI / 2][q]; parts.push(poly(arcPts(mid, cell / 2, a0, a0 + Math.PI))); }
    if (form === 'dot') parts.push(circle([X + cell / 2, Y + cell / 2], cell * 0.28));
    if (form === 'bar') { const h = cell / 2, o2 = [[0, 0], [h, 0], [0, h], [0, 0]][q]; parts.push(poly(q % 2 ? [[X + o2[0], Y], [X + o2[0] + h, Y], [X + o2[0] + h, Y + cell], [X + o2[0], Y + cell]] : [[X, Y + o2[1]], [X + cell, Y + o2[1]], [X + cell, Y + o2[1] + h], [X, Y + o2[1] + h]])); }
    if (form === 'arch') { const a0 = [Math.PI, -Math.PI / 2, 0, Math.PI / 2][q], c = [[X + cell / 2, Y + cell / 2]][0], dir = [[0, 1], [-1, 0], [0, -1], [1, 0]][q];
      parts.push(poly([...arcPts(c, cell / 2, a0, a0 + Math.PI, 16), [c[0] + Math.cos(a0 + Math.PI) * cell / 2 + dir[0] * cell / 2, c[1] + Math.sin(a0 + Math.PI) * cell / 2 + dir[1] * cell / 2], [c[0] + Math.cos(a0) * cell / 2 + dir[0] * cell / 2, c[1] + Math.sin(a0) * cell / 2 + dir[1] * cell / 2]])); }
    if (form === 'leaf') { const a = corners[q], b = corners[(q + 2) % 4], c1 = corners[(q + 1) % 4], c2 = corners[(q + 3) % 4]; const s1 = ang(a, c1), e1 = ang(b, c1), s2 = ang(b, c2), e2 = ang(a, c2);
      const fix = (s, e) => (e - s > Math.PI ? e - Math.PI * 2 : e - s < -Math.PI ? e + Math.PI * 2 : e);
      parts.push(poly([...arcPts(c1, cell, s1, fix(s1, e1), 16), ...arcPts(c2, cell, s2, fix(s2, e2), 16)])); }
  }
  if (filled < n) return { d: '', key: '' };
  return { d: parts.join(''), key: 'm' + parts.join('').length + n + gap };
}

// a circle drawn the other way round: cuts a hole when it sits inside a clockwise outline
const hole = ([x, y], r) => `M${f(x + r)} ${f(y)}A${f(r)} ${f(r)} 0 1 0 ${f(x - r)} ${f(y)}A${f(r)} ${f(r)} 0 1 0 ${f(x + r)} ${f(y)}Z`;
const rev = (pts) => 'M' + [...pts].map(P).join('L') + 'Z'; // keeps the given order (used for holes)
const ellipsePts = (c, rx, ry, rot, n = 40) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2, x = rx * Math.cos(t), y = ry * Math.sin(t); return [c[0] + x * Math.cos(rot) - y * Math.sin(rot), c[1] + x * Math.sin(rot) + y * Math.cos(rot)]; });

// Bursts: sunbursts of thin rays, sometimes with a hollow core or alternating lengths.
function burst(R) {
  const k = pick(R, [8, 12, 16, 16, 20, 24, 32]), ro = 44, ri = pick(R, [0, 6, 12, 18]), w = (Math.PI / k) * (0.55 + R() * 0.4), alt = R() < 0.4, core = R() < 0.4 && ri > 0;
  const rays = [];
  for (let i = 0; i < k; i++) { const a = (i / k) * Math.PI * 2 - Math.PI / 2, L = alt && i % 2 ? ro * 0.65 : ro; const b = Math.max(ri, 5); rays.push(poly([vec([50, 50], a - w, b), vec([50, 50], a, L), vec([50, 50], a + w, b)])); }
  return { d: (core || !ri ? circle([50, 50], Math.max(ri * 0.75, 6)) : '') + rays.join(''), key: `b${k}.${ri}.${Math.round(w * 100)}.${alt}.${core}` };
}

// Swirls: curved blades turning around a centre, like a pinwheel or a turbine.
function swirl(R) {
  const k = pick(R, [3, 4, 5, 6, 6, 8, 10]), twist = (0.6 + R() * 1.4) * (R() < 0.5 ? 1 : -1), W = 0.3 + R() * 0.35, r0 = pick(R, [0, 8, 14]), dir = R() < 0.5;
  const blades = [];
  for (let i = 0; i < k; i++) {
    const a0 = (i / k) * Math.PI * 2, left = [], right = [];
    for (let j = 0; j <= 12; j++) { const t = j / 12, r = r0 + (44 - r0) * t, a = a0 + twist * t, half = (Math.PI / k) * W * (dir ? 1 - t * 0.7 : 0.3 + t * 0.9); left.push(vec([50, 50], a - half, r)); right.push(vec([50, 50], a + half, r)); }
    blades.push(poly([...left, ...right.reverse()]));
  }
  return { d: blades.join(''), key: `w${k}.${Math.round(twist * 10)}.${Math.round(W * 20)}.${r0}.${dir}` };
}

// Petals: round flowers built from overlapping ellipses, with a core or a hole.
function petal(R) {
  const k = pick(R, [4, 5, 6, 6, 8, 10, 12]), len = 20 + R() * 6, fat = 0.35 + R() * 0.4, rot = R() < 0.5 ? 0 : Math.PI / k, two = R() < 0.25, holeR = R() < 0.35 ? 5 + R() * 5 : 0;
  const parts = [];
  for (let i = 0; i < k; i++) { const a = rot + (i / k) * Math.PI * 2 - Math.PI / 2; parts.push(poly(ellipsePts(vec([50, 50], a, len), len, len * fat, a, 20))); }
  if (two) for (let i = 0; i < k; i++) { const a = rot + ((i + 0.5) / k) * Math.PI * 2 - Math.PI / 2; parts.push(poly(ellipsePts(vec([50, 50], a, len * 0.62), len * 0.62, len * 0.62 * fat, a, 16))); }
  let d = parts.join('');
  if (!holeR) d = circle([50, 50], len * 0.55) + d;
  return { d, key: `p${k}.${Math.round(len)}.${Math.round(fat * 20)}.${two}.${Math.round(rot * 10)}.${holeR > 0}` };
}

// Crosses: plus signs, X marks and eight-arm crosses with square or round ends.
function cross(R) {
  const arms = pick(R, [4, 4, 8]), t = 7 + R() * 9, L = 44, diag = R() < 0.4, round = R() < 0.5, inset = R() < 0.3 ? 6 + R() * 6 : 0;
  const parts = [];
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2 + (diag ? Math.PI / 4 : 0), n = a + Math.PI / 2, tip = vec([50, 50], a, L - (round ? t : 0)), base = vec([50, 50], a, inset);
    parts.push(poly([vec(base, n, t), vec(tip, n, t), vec(tip, n + Math.PI, t), vec(base, n + Math.PI, t)]));
    if (round) parts.push(circle(tip, t));
  }
  if (!inset) parts.push(poly([[50 - t, 50 - t], [50 + t, 50 - t], [50 + t, 50 + t], [50 - t, 50 + t]]));
  return { d: parts.join(''), key: `x${arms}.${Math.round(t)}.${diag}.${round}.${Math.round(inset)}` };
}

// Targets: concentric rings, sometimes broken by a cross hair.
function target(R) {
  const n = 2 + Math.floor(R() * 3), step = 42 / (n + (R() < 0.5 ? 0.5 : 0)), th = step * (0.35 + R() * 0.3), dot = R() < 0.6, hair = R() < 0.35;
  let d = '';
  for (let i = 0; i < n; i++) { const ro = 44 - i * step, ri = ro - th; if (ri > 2) d += circle([50, 50], ro) + hole([50, 50], ri); }
  if (dot) d += circle([50, 50], Math.max(3, step * 0.45));
  if (hair) { const w = 2.2; d += poly([[50 - w, 2], [50 + w, 2], [50 + w, 98], [50 - w, 98]]) + poly([[2, 50 - w], [98, 50 - w], [98, 50 + w], [2, 50 + w]]); }
  return { d, key: `t${n}.${Math.round(step)}.${Math.round(th)}.${dot}.${hair}` };
}

// Planets: a ball with a tilted ring, or an atom with crossing orbits.
function planet(R) {
  const atom = R() < 0.4, tilt = (R() < 0.5 ? -1 : 1) * (0.2 + R() * 0.5), rx = 46, ry = 9 + R() * 9, th = 3 + R() * 3;
  const ring = (rot) => poly(ellipsePts([50, 50], rx, ry, rot, 40)) + rev(ellipsePts([50, 50], rx - th, Math.max(1, ry - th), rot, 40).reverse());
  let d;
  if (atom) { const k = pick(R, [2, 3, 3, 4]); d = Array.from({ length: k }, (_, i) => ring(tilt + (i / k) * Math.PI)).join('') + circle([50, 50], 6 + R() * 5); }
  else d = circle([50, 50], 22 + R() * 8) + ring(tilt) + (R() < 0.4 ? circle([84, 20], 4 + R() * 3) : '');
  return { d, key: `o${atom}.${Math.round(tilt * 10)}.${Math.round(ry)}.${Math.round(th)}` };
}

// Dots: halftone grids where the dot size follows a circle, a diagonal or a diamond.
function dots(R) {
  const n = pick(R, [5, 6, 7, 8, 9]), mode = pick(R, ['radial', 'radial', 'diag', 'diamond', 'ring', 'ring']), cell = 92 / n, max = cell * 0.48, out = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const cx = 4 + cell * (x + 0.5), cy = 4 + cell * (y + 0.5), dx = (cx - 50) / 46, dy = (cy - 50) / 46, rr = Math.hypot(dx, dy);
    const v = { radial: 1 - rr, diag: 1 - (x + y) / (2 * (n - 1)), diamond: 1 - (Math.abs(dx) + Math.abs(dy)), ring: 1 - Math.abs(rr - 0.6) * 2.2, fade: 1 - x / (n - 1) }[mode];
    const r = max * Math.max(0, Math.min(1, v * 1.1));
    if (r > 0.8) out.push(circle([cx, cy], r));
  }
  return { d: out.join(''), key: `d${n}.${mode}` };
}

// a thick band along any sampled curve, cut into short overlapping pieces so every piece stays a simple outline
function band(pts, w, closed) {
  const n = pts.length, out = [], norm = (i) => { const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n]; const t = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2; return [Math.cos(t) * w, Math.sin(t) * w]; };
  const seg = 10, last = closed ? n : n - 1;
  for (let i = 0; i < last; i += seg - 1) {
    const L = [], Rr = [];
    // closed loops: each piece reaches three points into its neighbours, so the joins sit inside the band
    for (let j = closed ? i - 3 : i; j <= Math.min(i + seg + (closed ? 3 : 0), closed ? i + seg + 3 : n - 1); j++) { const jj = ((j % n) + n) % n; const k = jj, p = pts[k], nn = closed || (k > 0 && k < n - 1) ? norm(k) : (() => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)], t = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2; return [Math.cos(t) * w, Math.sin(t) * w]; })(); L.push([p[0] + nn[0], p[1] + nn[1]]); Rr.push([p[0] - nn[0], p[1] - nn[1]]); }
    out.push(poly([...L, ...Rr.reverse()]));
  }
  if (!closed) out.push(circle(pts[0], w), circle(pts[n - 1], w));
  return out.join('');
}

// Loops: rose curves, lissajous figures, infinity signs and trefoils drawn as thick bands.
function loop(R) {
  const kind = pick(R, ['rose', 'rose', 'liss', 'inf', 'tref']), w = 3 + R() * 3, N = 150, pts = [];
  let key;
  if (kind === 'rose') { const k = pick(R, [2, 3, 4, 5, 6, 7]), m = 0; for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2, r = 40 * (m + (1 - m) * Math.abs(Math.cos((k * t) / (k % 2 ? 1 : 2) ))); pts.push([50 + r * Math.cos(t), 50 + r * Math.sin(t)]); } key = `r${k}.${Math.round(m * 10)}`; }
  if (kind === 'liss') { const a = pick(R, [1, 2, 3]), b = pick(R, [2, 3, 4, 5]), ph = pick(R, [0, 0.25, 0.5]) * Math.PI; for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2; pts.push([50 + 40 * Math.sin(a * t + ph), 50 + 40 * Math.sin(b * t)]); } key = `l${a}${b}${ph}`; }
  if (kind === 'inf') { const sq = 0.5 + R() * 0.5, rot = pick(R, [0, Math.PI / 4, Math.PI / 2]); for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2, x = 42 * Math.cos(t) / (1 + Math.sin(t) ** 2), y = 42 * sq * Math.sin(t) * Math.cos(t) / (1 + Math.sin(t) ** 2) * 1.6; pts.push([50 + x * Math.cos(rot) - y * Math.sin(rot), 50 + x * Math.sin(rot) + y * Math.cos(rot)]); } key = `i${Math.round(sq * 10)}${rot}`; }
  if (kind === 'tref') { const k = pick(R, [2, 3, 4, 5]), d = 0.35 + R() * 0.3; for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2, r = 26 + 16 * Math.cos(k * t) * d * 2.2; pts.push([50 + r * Math.cos(t * (k === 2 ? 1 : 1)) , 50 + r * Math.sin(t)]); } key = `t${k}.${Math.round(d * 10)}`; }
  if (kind === 'spiro') { const k = pick(R, [5, 6, 7, 8, 9]), h = 0.3 + R() * 0.5; for (let i = 0; i < N * 1.6; i++) { const t = (i / (N * 1.6)) * Math.PI * 2, x = (1 - h) * Math.cos(t) + h * Math.cos((k - 1) * t), y = (1 - h) * Math.sin(t) - h * Math.sin((k - 1) * t); pts.push([50 + 40 * x, 50 + 40 * y]); } key = `s${k}.${Math.round(h * 10)}`; }
  return { d: band(pts, w, true), key: kind + key + Math.round(w) };
}

// Splits: a circle or square cut into slices with gaps, some slices shifted or missing.
function split(R) {
  const n = pick(R, [2, 3, 4, 4, 6, 8]), gap = 2 + R() * 4, rot = pick(R, [0, Math.PI / 4, Math.PI / 6, Math.PI / 2]), drop = R() < 0.4 ? Math.floor(R() * n) : -1, push = R() < 0.35, core = R() < 0.3 ? 10 + R() * 10 : 0;
  const parts = [];
  for (let i = 0; i < n; i++) {
    if (i === drop) continue;
    const a0 = rot + (i / n) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / n, mid = (a0 + a1) / 2, off = push && i % 2 ? 6 : 0, c = vec([50, 50], mid, off + gap / (2 * Math.sin(Math.PI / n)));
    const pts = core ? [...arcPts(c, 42, a0, a1, 18), ...arcPts(c, core, a1, a0, 8)] : [c, ...arcPts(c, 42, a0, a1, 18)];
    parts.push(poly(pts));
  }
  return { d: parts.join(''), key: `${n}.${Math.round(gap)}.${Math.round(rot * 10)}.${drop}.${push}.${Math.round(core)}` };
}

// Stripes: a circle, a square or a diamond cut by bars, like a sunset or a sphere.
function stripes(R) {
  const shape = pick(R, ['circle', 'circle', 'square', 'diamond', 'half']), n = pick(R, [4, 5, 6, 7, 8, 10]), grow = R() < 0.5, vertical = R() < 0.3, parts = [];
  const H = 84 / n;
  for (let i = 0; i < n; i++) {
    const t = grow ? 0.25 + 0.65 * (i / (n - 1)) : 0.55, y0 = 8 + i * H + H * (1 - t) / 2, y1 = y0 + H * t;
    const row = []; const S = 10;
    const xr = (y) => { const dy = y - 50; if (shape === 'square') return 42; if (shape === 'diamond') return Math.max(0, 42 - Math.abs(dy)); if (shape === 'half') return y < 50 ? 0 : Math.sqrt(Math.max(0, 42 * 42 * 4 - (y - 92) ** 2 * 4)) / 2; return Math.sqrt(Math.max(0, 42 * 42 - dy * dy)); };
    const L = [], Rr = [];
    for (let j = 0; j <= S; j++) { const y = y0 + ((y1 - y0) * j) / S, x = xr(y); L.push([50 - x, y]); Rr.push([50 + x, y]); }
    if (Math.max(...L.map((p) => 50 - p[0])) < 1) continue;
    let pts = [...Rr, ...L.reverse()];
    if (vertical) pts = pts.map(([x, y]) => [y, x]);
    parts.push(poly(pts));
  }
  return { d: parts.join(''), key: `${shape}.${n}.${grow}.${vertical}` };
}

// Polygons: nested and rotated regular polygons as thick outlines.
function polyg(R) {
  const k = pick(R, [3, 4, 5, 6, 6, 8]), rings = 1 + Math.floor(R() * 3), w = 4 + R() * 4, twist = R() < 0.5 ? Math.PI / k : 0, fillCore = R() < 0.3, rot0 = -Math.PI / 2 + (R() < 0.3 ? Math.PI / k : 0);
  const reg = (r, rot) => Array.from({ length: k }, (_, i) => vec([50, 50], rot + (i / k) * Math.PI * 2, r));
  let d = '';
  for (let i = 0; i < rings; i++) { const r = 44 - i * (w * 2 + 3), rot = rot0 + i * twist; if (r - w < 4) break; d += poly(reg(r, rot)) + rev(reg(r - w * 1.6, rot).reverse()); }
  if (fillCore) d += poly(reg(Math.max(6, 44 - rings * (w * 2 + 3)), rot0 + rings * twist));
  return { d, key: `${k}.${rings}.${Math.round(w)}.${twist > 0}.${fillCore}.${Math.round(rot0 * 10)}` };
}

// Honeycombs: clusters of hexagons with gaps.
function honey(R) {
  const r = pick(R, [10, 12, 14]), gap = 1.5 + R() * 2.5, flat = R() < 0.5, cells = [];
  const dx = Math.sqrt(3) * r, dy = 1.5 * r, grid = [];
  for (let q = -3; q <= 3; q++) for (let p = -3; p <= 3; p++) { const x = 50 + (p + (q % 2 ? 0.5 : 0)) * dx, y = 50 + q * dy; if (Math.hypot(x - 50, y - 50) < 44 - r) grid.push([x, y]); }
  const keep = grid.filter(() => R() < 0.75), mode = pick(R, ['full', 'ring', 'dot']);
  const hex = ([x, y], rr) => Array.from({ length: 6 }, (_, i) => vec([x, y], (flat ? 0 : Math.PI / 6) + (i / 6) * Math.PI * 2, rr));
  for (const c of keep) {
    const pts = flat ? [c[1], c[0]] : c, rr = r - gap;
    if (mode === 'ring' && R() < 0.5) cells.push(poly(hex(pts, rr)) + rev(hex(pts, rr * 0.5)));
    else if (mode === 'dot' && R() < 0.4) cells.push(circle(pts, rr * 0.6));
    else cells.push(poly(hex(pts, rr)));
  }
  if (keep.length < 3) return { d: '', key: '' };
  return { d: cells.join(''), key: `h${r}.${flat}.${mode}.${keep.map((c) => c.map(Math.round).join()).join('|')}` };
}

// Lenses: vesica shapes, eyes and leaf rosettes.
function lens(R) {
  const k = pick(R, [1, 2, 3, 4, 6, 8]), fat = 0.3 + R() * 0.5, cut = R() < 0.35, parts = [];
  const leaf = (a, L) => { const c = [50, 50], tip = vec(c, a, L), mid = vec(c, a, L / 2), w = (L / 2) * fat, h = Math.hypot(L / 2, 0), rr = (h * h + w * w) / (2 * w), off = rr - w;
    const c1 = vec(mid, a + Math.PI / 2, off), c2 = vec(mid, a - Math.PI / 2, off), sp = Math.asin(h / rr);
    return poly([...arcPts(c1, rr, a - Math.PI / 2 - sp, a - Math.PI / 2 + sp, 20), ...arcPts(c2, rr, a + Math.PI / 2 - sp, a + Math.PI / 2 + sp, 20)]); };
  if (k === 1) parts.push(poly(ellipsePts([50, 50], 44, 44 * fat * 0.9, 0, 60)));
  else for (let i = 0; i < k; i++) parts.push(leaf((i / k) * Math.PI * 2 - Math.PI / 2, 44));
  let d = parts.join('');
  if (k === 1 && cut) d = poly(ellipsePts([50, 50], 44, 44 * fat * 0.9, 0, 60)) + hole([50, 50], Math.min(16, 44 * fat * 0.5)) + circle([50, 50], Math.min(16, 44 * fat * 0.5) * 0.5);
  if (k > 1 && cut) d += circle([50, 50], 7);
  return { d, key: `e${k}.${Math.round(fat * 20)}.${cut}` };
}

// Steps: stacked pills and bars, stairs and equaliser bars.
function steps(R) {
  const n = pick(R, [3, 4, 5, 6]), kind = pick(R, ['stair', 'eq', 'pills', 'fan']), round = R() < 0.6, gap = 2 + R() * 3, H = (88 - gap * (n - 1)) / n, parts = [], hs = Array.from({ length: n }, () => 0.25 + R() * 0.75);
  const rr = (x, y, w, h) => { const r = round ? Math.min(w, h) / 2 : 0; if (!r) return poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]); // true arcs, drawn clockwise
    return `M${f(x + r)} ${f(y)}H${f(x + w - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(y + r)}V${f(y + h - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w - r)} ${f(y + h)}H${f(x + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + h - r)}V${f(y + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)}Z`; };
  for (let i = 0; i < n; i++) {
    const p = 6 + i * (H + gap);
    if (kind === 'stair') parts.push(rr(6, p, 88 * ((i + 1) / n), H));
    if (kind === 'eq') parts.push(rr(p, 94 - 88 * hs[i], H, 88 * hs[i]));
    if (kind === 'pills') { const w = 88 * hs[i]; parts.push(rr(50 - w / 2, p, w, H)); }
    if (kind === 'fan') { const w = 88 * (1 - Math.abs(i - (n - 1) / 2) / n); parts.push(rr(6, p, w, H)); }
  }
  return { d: parts.join(''), key: `${kind}.${n}.${round}.${Math.round(gap)}.${kind === 'eq' || kind === 'pills' ? hs.map((h) => Math.round(h * 5)).join('') : ''}` };
}

const PLAN = [
  ['grid', 85, (R) => lattice(R, 3, 30, 13.5, { loops: 0.3 })],
  ['dense', 35, (R) => lattice(R, 4, 22.5, 10, { loops: 0.2 })],
  ['flower', 35, flower],
  ['ring', 20, ring],
  ['block', 30, block],
  ['cube', 18, cube],
  ['spark', 20, spark],
  ['star', 20, star],
  ['burst', 25, burst],
  ['swirl', 28, swirl],
  ['petal', 28, petal],
  ['cross', 20, cross],
  ['target', 18, target],
  ['planet', 16, planet],
  ['dots', 15, dots],
  ['arrow', 25, arrow],
  ['mark', 162, mark],
  ['split', 40, split],
  ['stripes', 35, stripes],
  ['poly', 35, polyg],
  ['honey', 25, honey],
  ['lens', 22, lens],
  ['steps', 28, steps],
  ['loop', 45, loop],
  ['glyph', 20, glyph],
];

function build() {
  const out = [], seen = new Set();
  let seed = 7;
  for (const [cat, n, gen] of PLAN) {
    let made = 0, tries = 0;
    while (made < n && tries++ < n * 60) {
      const R = rng(seed++), s = gen(R);
      if (s.d === '' || (!s.d && (s.nodes.length < 2 || !s.edges.length))) continue;
      if (seen.has(cat + s.key)) continue;
      seen.add(cat + s.key);
      out.push({ cat, d: s.d ?? draw(s.nodes, s.edges, 0.4 + R() * 0.08) });
      made++;
    }
  }
  const per = {};
  return out.slice(0, COUNT).map((s, i) => { per[s.cat] = (per[s.cat] || 0) + 1; return { id: i + 1, name: `${CATS[s.cat]} ${String(per[s.cat]).padStart(2, '0')}`, ...s }; });
}

export const SHAPES = build();

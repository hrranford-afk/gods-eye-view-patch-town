/* ISLAND SITE PLAN builder (g-plan-1). Reads atlas/island_survey.json (made by tests/island-survey.js from the real page) and writes
   atlas/island_plan.json (free ground, obstacle mask, zoning plots, road) and the PLOTS block inside plan/island_plan.js.
   Run: node games/living-islands/plan/build_plan.js        (then python3 plan/draw_plan.py for the picture)
   Units: page metres, x east, z south. A plot is a rectangle: centre x,z, size w (along its heading) by d (across), heading in radians
   (heading 0 = the w side runs along +x). Rules: new plots stand on ground at least TIDE_SAFE above mean sea level everywhere, every 1 m cell
   under them has slope under SLOPE (lookout: SLOPE_LOOK), and no obstacle cell of the survey lies inside them (with CLEAR metres to spare). */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'atlas/island_survey.json'), 'utf8'));
const P = require('./island_plan.js');
const TIDE_HIGH = S.tideRange, TIDE_SAFE = TIDE_HIGH + .1, SLOPE = .08, SLOPE_LOOK = .2, CELL_MAX = .12, CELL_MAX_LOOK = .35, CLEAR = .5, OC = .5;
const g = S.grid, N = g.n;
const hI = (i, j) => g.h[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))];
function H(x, z) { const fx = x - g.x0, fz = z - g.z0, i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j; return (hI(i, j) * (1 - a) + hI(i + 1, j) * a) * (1 - b) + (hI(i, j + 1) * (1 - a) + hI(i + 1, j + 1) * a) * b; }
const mapAt = (m, x, z) => { const i = Math.round(x - g.x0), j = Math.round(z - g.z0); return (i < 0 || j < 0 || i >= N || j >= N) ? 0 : S.maps[m][j * N + i]; };
/* slope of each 1 m cell: central differences */
const slope = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) slope[j * N + i] = Math.hypot((hI(i + 1, j) - hI(i - 1, j)) / 2, (hI(i, j + 1) - hI(i, j - 1)) / 2);
const slopeAt = (x, z) => slope[Math.max(0, Math.min(N - 1, Math.round(z - g.z0))) * N + Math.max(0, Math.min(N - 1, Math.round(x - g.x0)))];

/* ---------------- the obstacle mask: 0.5 m cells over the land box; each blocked cell keeps what blocked it ---------------- */
const BX0 = -100, BZ0 = -60, BW = 2 * 100 / OC, BD = 2 * 60 / OC;   /* x -100..100, z -60..60 */
const mask = new Uint8Array(BW * BD), why = new Map(), TAGS = [];
const tagId = t => { let k = TAGS.indexOf(t); if (k < 0) { TAGS.push(t); k = TAGS.length - 1; } return k + 1; };
const mi = x => Math.floor((x - BX0) / OC), mj = z => Math.floor((z - BZ0) / OC);
function block(i, j, tag) { if (i < 0 || j < 0 || i >= BW || j >= BD) return; const k = j * BW + i; if (!mask[k]) mask[k] = tagId(tag); }
function disc(x, z, r, tag) { for (let i = mi(x - r); i <= mi(x + r); i++) for (let j = mj(z - r); j <= mj(z + r); j++) { const cx = BX0 + (i + .5) * OC, cz = BZ0 + (j + .5) * OC; if (Math.hypot(cx - x, cz - z) <= r + OC * .5) block(i, j, tag); } }
function seg(x0, z0, x1, z1, r, tag) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / .4)); for (let k = 0; k <= n; k++) disc(x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n, r, tag); }
function rectBlock(rc, tag) { const c = P.corners(rc); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of c) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
  for (let i = mi(x0); i <= mi(x1); i++) for (let j = mj(z0); j <= mj(z1); j++) if (P.contains(rc, BX0 + (i + .5) * OC, BZ0 + (j + .5) * OC, OC * .5)) block(i, j, tag); }
/* 1: the scene itself (triangles 0.4..12 m above the ground, from the page) */
const simpleTag = t => /^mesh56205/.test(t) ? 'scene props (rocks, logs)' : /^camp$|^dress_static|^wall_mesh|^gutter|^door/.test(t) ? 'camp buildings' : /hull|sail|oar|rudder|tiller|^body_mesh/.test(t) ? 'boats' : /stumpPlinth|lantern|lens|tower_mesh/.test(t) ? 'lamp stump' : /shell_|chassis|track_|arm_|head_mesh|hopper|wheel|quirk|lamp|scoop|screw_|water_robot|^body$/.test(t) ? 'robots' : 'scene: ' + t;
for (const [i, j, t] of S.occ) { const x = (i + .5) * S.cell, z = (j + .5) * S.cell; block(mi(x), mj(z), simpleTag(t)); }
/* 2: the world's items (their trunks and stones may be thin in the scene, so a disc each) */
for (const t of S.items.trees) disc(t[0], t[1], 1.6, 'tree');
for (const t of S.items.shrubs) disc(t[0], t[1], .6, 'shrub');
for (const t of S.items.rocks) disc(t[0], t[1], Math.max(.8, Math.min(2.2, (t[3] || 1) * 1.1)), 'rock');
for (const t of S.items.tents) disc(t[0], t[1], 3.2, 'tent');
/* 3: the camp: the yard (bays, apron, piles), the fire, the camp pieces, the robots' work sites and the lanes they drive to them */
const Y = S.yard, yr = Y.rect, ycx = (yr.right - yr.left) / 2, ycz = (yr.front - yr.back) / 2;
const yardLocal = (lx, lz) => [Y.x + lx * Math.cos(Y.yaw) + lz * Math.sin(Y.yaw), Y.z - lx * Math.sin(Y.yaw) + lz * Math.cos(Y.yaw)];
const yc = yardLocal(ycx, ycz);
const YARD = { x: yc[0], z: yc[1], w: yr.left + yr.right + 1.6, d: yr.back + yr.front + 1.6, heading: -Y.yaw };
rectBlock(YARD, 'robot yard');
disc(S.fire.x, S.fire.z, 3.5, 'camp fire');
for (const q of S.pieces) disc(q.x, q.z, Math.max(q.padR || 0, 1.5), 'camp piece: ' + q.kind);
for (const c of S.clearAll) disc(c.x, c.z, c.corridor ? 1 : Math.min(c.r, 3), 'robot lane');
for (const w of S.lanes) { let a = [S.apron.x, S.apron.z]; for (const v of (w.via || []).concat([[w.x, w.z]])) { seg(a[0], a[1], v[0], v[1], 1, 'robot lane'); a = v; } disc(w.x, w.z, 2, 'robot work site'); }
/* 4: the first-day story places of gift_day.js (hut, crate, tender drop, build rings, lamp, wreck, barrel, finds) */
const SP = S.spots;
disc(SP.crate.x, SP.crate.z, 2.4, 'key crate'); disc(SP.tender.drop.x, SP.tender.drop.z, 3.5, 'tender drop'); disc(SP.barrel.x, SP.barrel.z, 1.5, 'rain barrel'); disc(SP.wreck.x, SP.wreck.z, 3.2, 'relic hull');
for (const f of SP.finds) disc(f.x, f.z, .8, 'find: ' + f.id);
const bitsB64 = () => { const by = new Uint8Array(Math.ceil(BW * BD / 8)); for (let k = 0; k < BW * BD; k++) if (mask[k]) by[k >> 3] |= 1 << (k & 7); return Buffer.from(by).toString('base64'); };
const blockedAt = (x, z) => { const i = mi(x), j = mj(z); return (i < 0 || j < 0 || i >= BW || j >= BD) ? 0 : mask[j * BW + i]; };

/* ---------------- free ground: above the safe tide line, slope under 8 %, not blocked (1 m cells) ---------------- */
const free = new Uint8Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = g.x0 + i, z = g.z0 + j, k = j * N + i; if (g.h[k] < TIDE_SAFE || slope[k] >= SLOPE) continue;
  let b = 0; for (const dx of [-.25, .25]) for (const dz of [-.25, .25]) if (blockedAt(x + dx, z + dz)) b = 1; if (!b) free[k] = 1; }

/* ---------------- plot checks ---------------- */
const taken = [];
function samples(rc, step) { const out = [], c = Math.cos(rc.heading), s = Math.sin(rc.heading); for (let u = -rc.w / 2; u <= rc.w / 2 + 1e-6; u += step) for (let v = -rc.d / 2; v <= rc.d / 2 + 1e-6; v += step) out.push([rc.x + u * c + v * s, rc.z - u * s + v * c]); return out; }
function judge(rc, o) {
  o = o || {}; const sl = o.slope || SLOPE, clear = o.clear === undefined ? CLEAR : o.clear;
  const big = { x: rc.x, z: rc.z, w: rc.w + 2 * clear, d: rc.d + 2 * clear, heading: rc.heading };
  let lo = 1e9, hi = -1e9, maxS = 0; const cm = o.cellMax || CELL_MAX;
  for (const p of samples(rc, .5)) { const h = H(p[0], p[1]); lo = Math.min(lo, h); hi = Math.max(hi, h); if (!o.shore && h < TIDE_SAFE) return { ok: false, why: 'below the tide line' }; const sv = slopeAt(p[0], p[1]); maxS = Math.max(maxS, sv); if (!o.shore && sv >= cm) return { ok: false, why: 'too steep (a cell)' }; }
  const gr = grade(rc); if (!o.shore && gr >= sl) return { ok: false, why: 'too steep (overall)' };
  for (const p of samples(big, .25)) { const b = blockedAt(p[0], p[1]); if (b && !(o.own && o.own.includes(TAGS[b - 1]))) return { ok: false, why: TAGS[b - 1] }; }
  for (const t of taken) if (P.overlaps(big, t)) return { ok: false, why: 'plot ' + t.name };
  for (const r of roadRects) if (P.overlaps(rc, r)) return { ok: false, why: 'the road' };
  return { ok: true, lo, hi, maxS };
}
let roadRects = [];
/* the overall grade of a plot: the least-squares plane through its ground, |gradient| */
function grade(rc) { let n = 0, sx = 0, sz = 0, sh = 0, sxx = 0, szz = 0, sxz = 0, sxh = 0, szh = 0;
  for (const p of samples(rc, 1)) { const x = p[0] - rc.x, z = p[1] - rc.z, h = H(p[0], p[1]); n++; sx += x; sz += z; sh += h; sxx += x * x; szz += z * z; sxz += x * z; sxh += x * h; szh += z * h; }
  const a11 = sxx - sx * sx / n, a22 = szz - sz * sz / n, a12 = sxz - sx * sz / n, b1 = sxh - sx * sh / n, b2 = szh - sz * sh / n, det = a11 * a22 - a12 * a12; if (Math.abs(det) < 1e-9) return 0;
  return Math.hypot((b1 * a22 - b2 * a12) / det, (a11 * b2 - a12 * b1) / det); }
const HEADS = [0, Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4, -Y.yaw, -Y.yaw + Math.PI / 2];
/* search a plot: every 1 m centre within R of (x,z), every heading; score(rc, info) lower is better */
function place(name, w, d, near, R, score, o) {
  let best = null, tries = 0, whyN = {};
  for (let x = Math.round(near.x - R); x <= near.x + R; x += 1) for (let z = Math.round(near.z - R); z <= near.z + R; z += 1) { if (Math.hypot(x - near.x, z - near.z) > R) continue;
    if (H(x, z) < (o && o.shore ? -1 : TIDE_SAFE)) continue;
    for (const hd of (o && o.heads) || HEADS) { const rc = { name, x, z, w, d, heading: hd }; tries++; const J = judge(rc, o); if (!J.ok) { whyN[J.why] = (whyN[J.why] || 0) + 1; continue; }
      const sc = score(rc, J); if (!best || sc < best.sc) best = { sc, rc, J }; } }
  if (!best) return { fail: true, name, tries, why: Object.entries(whyN).sort((a, b) => b[1] - a[1]).slice(0, 4) };
  return best;
}
const R2 = v => Math.round(v * 100) / 100;
const plots = [], misses = [];
function keep(rc, kind, reason, extra) { const p = Object.assign({ name: rc.name, kind, x: R2(rc.x), z: R2(rc.z), w: rc.w, d: rc.d, heading: R2(rc.heading), ground: null, reason }, extra || {});
  let lo = 1e9, hi = -1e9, ms = 0; for (const q of samples(rc, .5)) { const h = H(q[0], q[1]); lo = Math.min(lo, h); hi = Math.max(hi, h); ms = Math.max(ms, slopeAt(q[0], q[1])); }
  p.ground = { low: R2(lo), high: R2(hi), gradePct: Math.round(grade(rc) * 1000) / 10, maxCellSlopePct: Math.round(ms * 1000) / 10 }; plots.push(p); taken.push(rc); return p; }

/* ---------------- EXISTING places: kept exactly where the game already puts them ---------------- */
const fire = S.fire, ap = S.apron;
{ /* the camp: the yard rectangle grown to take in the camp hut mesh, the fire and the drop piles (the camp is one reserved block) */
  const pts = [[fire.x, fire.z]]; for (const q of P.corners(YARD)) pts.push(q); for (const q of S.piles) pts.push([q.x, q.z]);
  const c = Math.cos(-YARD.heading), s = Math.sin(-YARD.heading); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const q of pts) { const dx = q[0] - Y.x, dz = q[1] - Y.z, u = dx * Math.cos(YARD.heading) - dz * Math.sin(YARD.heading), v = dx * Math.sin(YARD.heading) + dz * Math.cos(YARD.heading); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  u0 -= 3; u1 += 3; v0 -= 1; v1 += 3.5; const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2;
  const camp = { name: 'camp', x: Y.x + uc * Math.cos(YARD.heading) + vc * Math.sin(YARD.heading), z: Y.z - uc * Math.sin(YARD.heading) + vc * Math.cos(YARD.heading), w: Math.round(u1 - u0), d: Math.round(v1 - v0), heading: YARD.heading };
  keep(camp, 'existing', 'Kept where it is: the robot yard (two bays, apron, drop piles), the camp hut mesh and the fire. Reserved whole so nothing new is squeezed in between.'); }
keep({ name: 'rusted hut', x: SP.hut.x, z: SP.hut.z, w: 7, d: 7, heading: 0 }, 'existing', 'Kept: the rusted hut of the first day (gift_day.js).');
const BLD = SP.build;
keep({ name: 'cottage', x: BLD.cottage.x, z: BLD.cottage.z, w: 9, d: 9, heading: 0 }, 'existing', 'Kept: the cottage build ring of the first day.');
keep({ name: 'cistern', x: BLD.cistern.x, z: BLD.cistern.z, w: 4, d: 4, heading: 0 }, 'existing', 'Kept: the cistern build ring (rain only, no spring on this island).');
keep({ name: 'kiosk', x: BLD.kiosk.x, z: BLD.kiosk.z, w: 6, d: 6, heading: 0 }, 'existing', 'Kept: the kiosk build ring above the tender beach.');
keep({ name: 'bird hide', x: BLD.hide.x, z: BLD.hide.z, w: 5, d: 5, heading: 0 }, 'existing', 'Kept: the first-day hide ring. It already sits low by the shore facing the seal skerry at (72,46), the quiet far end of the island from the camp work. There is no marsh on this island (no bog or rush cells in the world data), so the shore by the seals is the best bird place.');
keep({ name: 'lamp stump', x: SP.stump.x, z: SP.stump.z, w: 6, d: 6, heading: 0 }, 'existing', 'Kept: the stump and its lamp on the headland.');
if (!P.contains(plots[0], SP.tender.drop.x, SP.tender.drop.z, 3)) keep({ name: 'tender beach', x: SP.tender.drop.x, z: SP.tender.drop.z, w: 6, d: 6, heading: 0 }, 'existing', 'Kept: where the tender drops the crates beside the camp.');
else plots[0].reason += ' It takes in the tender beach (where the tender drops the crates, at ' + SP.tender.drop.x.toFixed(0) + ',' + SP.tender.drop.z.toFixed(0) + ').';
const own = n => ({ own: n });
for (const p of plots) p.existing = true;

/* ---------------- NEW plots ---------------- */
const dA = rc => Math.hypot(rc.x - ap.x, rc.z - ap.z);
const soilFrac = rc => { let n = 0, good = 0; for (const q of samples(rc, 1)) { n++; const v = mapAt('veg', q[0], q[1]); if (v === 6 || v === 5) good++; } return good / n; };
const shrubsIn = rc => S.items.shrubs.filter(t => P.contains(rc, t[0], t[1], 0)).length;
function put(name, w, d, near, R, score, reason, o, extra) { const b = place(name, w, d, near, R, score, o); if (b.fail) { misses.push({ name, size: w + ' x ' + d, why: b.why }); return null; } return keep(b.rc, 'new', typeof reason === 'function' ? reason(b.rc, b.J) : reason, Object.assign({ limits: { gradePct: Math.round(((o && o.slope) || SLOPE) * 100), cellPct: Math.round(((o && o.cellMax) || CELL_MAX) * 100), clearM: o && o.clear !== undefined ? o.clear : CLEAR } }, extra)); }
const m = v => Math.round(v) + ' m';
put('stone store', 10, 11, ap, 45, rc => dA(rc), rc => 'The 8 x 9 m work area plus a 1 m margin all round (10 x 11 m), on level open ground ' + m(dA(rc)) + ' from the apron. Reserved so the store build stops searching ("no open ground for the stone store").', { clear: 1 });
put('crab workshop', 8, 6, ap, 60, rc => dA(rc), rc => 'Level ground ' + m(dA(rc)) + ' from the yard apron, so the crab and the collector come and go by the yard. 8 x 6 m: a shed with a bench run and a door to the yard side.', { clear: .75 });
put('solar shed', 6, 5, ap, 45, rc => { let sh = 0; for (let k = 2; k <= 8; k++) if (blockedAt(rc.x, rc.z + rc.d / 2 + k)) sh += .5; return dA(rc) + sh; }, rc => 'Close to the camp (' + m(dA(rc)) + ' from the apron) for short cables, with open ground on its sunny (south, +z) side so nothing tall shades the panels.');
{ /* the lookout: the highest level-ish ground on the island */
  let top = null; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (!top || g.h[j * N + i] > top.h) top = { h: g.h[j * N + i], x: g.x0 + i, z: g.z0 + j };
  put('lookout', 5, 5, top, 25, (rc, J) => -J.lo * 10 + Math.hypot(rc.x - top.x, rc.z - top.z) * .05, (rc, J) => 'A small tower on posts, so it may stand on a slope (overall under 20 %): the highest open ground clear of rocks and props (' + J.lo.toFixed(1) + ' m; the island top is ' + top.h.toFixed(1) + ' m at (' + top.x + ',' + top.z + ')). Sees the camp, the landing and both seal skerries.', { slope: SLOPE_LOOK, cellMax: CELL_MAX_LOOK }); }
const cot = BLD.cottage;
put('garden 1', 12, 10, cot, 60, rc => -soilFrac(rc) * 40 + Math.hypot(rc.x - cot.x, rc.z - cot.z) * .2, rc => 'Flat pasture/machair (' + Math.round(soilFrac(rc) * 100) + '% of its 1 m cells are pasture or machair in the world data; soil/ has no island map, so the vegetation is the soil guide). Near the cottage and the cistern for watering.');
put('garden 2', 12, 10, cot, 60, rc => -soilFrac(rc) * 40 + Math.hypot(rc.x - cot.x, rc.z - cot.z) * .2, rc => 'The second garden bed block, next to garden 1, same soil (' + Math.round(soilFrac(rc) * 100) + '% pasture/machair).');
put('tree nursery', 10, 8, cot, 60, rc => -soilFrac(rc) * 30 + Math.hypot(rc.x - cot.x, rc.z - cot.z) * .3, rc => 'Small beds for young trees beside the gardens (shared water and paths); ' + Math.round(soilFrac(rc) * 100) + '% pasture/machair.');
put('orchard', 16, 12, cot, 90, rc => -soilFrac(rc) * 40 + Math.hypot(rc.x - cot.x, rc.z - cot.z) * .1, rc => 'Fruit trees do not need level ground, so the orchard takes a gentle slope (overall under 12 %, no cell over 20 %) that nothing else can use; ' + Math.round(soilFrac(rc) * 100) + '% pasture/machair. Planted from the nursery. It needs ' + shrubsIn(rc) + ' shrubs (gorse/heather clumps) cleared first; no tree or rock is inside.', { slope: .12, cellMax: .2, own: ['shrub'] }, { clears: ['shrub'] });
{ /* the trailer and barge landing: a sand or gentle shore, clear, as near the camp as it can be; it runs from the water up onto dry ground */
  const L = S.landing, lx = L.xy[0], lz = L.xy[1];
  let b = null; for (const near of [{ x: ap.x, z: ap.z, R: 60 }, { x: lx, z: lz, R: 30 }]) {
    const r = place('barge landing', 6, 16, near, near.R, (rc, J) => { if (J.lo > 0 || J.hi < TIDE_SAFE || J.maxS > .3) return 1e9; const sc = mapAt('shore', rc.x, rc.z); return dA(rc) + (sc === 1 || sc === 3 ? 0 : 30) + J.maxS * 50; }, { shore: true, clear: .5, heads: [0, Math.PI / 8, Math.PI / 4, 3 * Math.PI / 8, Math.PI / 2, 5 * Math.PI / 8, 3 * Math.PI / 4, 7 * Math.PI / 8] });
    if (!r.fail && r.sc < 1e8) { b = r; break; } }
  if (b) keep(b.rc, 'new', 'A 6 x 16 m hard from below low water (' + b.J.lo.toFixed(1) + ' m) up to dry ground (' + b.J.hi.toFixed(1) + ' m), clear of rocks, steepest 1 m cell ' + Math.round(b.J.maxS * 100) + ' % (a ramp of hardcore evens it), ' + m(dA(b.rc)) + ' from the apron: a barge can beach on it and a trailer can back down it. Its lower end is meant to be wet.', { shore: true, limits: { clearM: .5 } });
  else misses.push({ name: 'barge landing', size: '6 x 16', why: 'no clear shore strip from mean sea level up to dry ground (' + TIDE_SAFE + ' m) with no 1 m cell steeper than 30 %' }); }

/* ---------------- the glass road: an A* route on 1 m cells from the camp apron to each plot's door, avoiding obstacles, steep ground and other plots ---------------- */
function route(a, b, avoid, minH, rad) {
  rad = rad || 1.2;
  minH = minH === undefined ? .9 : minH;
  const idx = (i, j) => j * N + i, si = Math.round(a.x - g.x0), sj = Math.round(a.z - g.z0), ti = Math.round(b.x - g.x0), tj = Math.round(b.z - g.z0);
  const campP = plots.find(p => p.name === 'camp'), endP = avoid.find(t => P.contains(t, b.x, b.z, 0));
  const cost = (i, j) => { const x = g.x0 + i, z = g.z0 + j, k = idx(i, j); const home = P.contains(campP, x, z, 0) || (endP && P.contains(endP, x, z, 0));
    if (g.h[k] < minH && !home) return Infinity;   /* a road keeps above the usual high water (0.9 m); the camp itself is lower in places; the hide footpath may use the upper beach */
    if (!home) for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) { const bb = blockedAt(x + dx * rad, z + dz * rad); if (bb && !/robot lane|robot work site|find:/.test(TAGS[bb - 1])) return Infinity; }
    for (const t of avoid) if (t !== endP && P.contains(t, x, z, 1)) return Infinity;
    if (onRoad[k]) return .35;   /* an existing stretch of road: join it rather than build a second one beside it */
    return 1 + slope[k] * 25 + (slope[k] > .1 ? 20 : 0) + (g.h[k] < TIDE_SAFE ? 3 : 0); };
  const G = new Float64Array(N * N).fill(Infinity), from = new Int32Array(N * N).fill(-1), open = [[0, si, sj]]; G[idx(si, sj)] = 0;
  const push = e => { open.push(e); let k = open.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (open[p][0] <= e[0]) break; open[k] = open[p]; k = p; } open[k] = e; };
  const pop = () => { const top = open[0], last = open.pop(); if (open.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[c][0] >= last[0]) break; open[k] = open[c]; k = c; } open[k] = last; } return top; };
  while (open.length) { const [, i, j] = pop(); if (i === ti && j === tj) break;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue; const c = cost(ni, nj); if (c === Infinity) continue;
      const ng = G[idx(i, j)] + c * Math.hypot(di, dj); if (ng < G[idx(ni, nj)]) { G[idx(ni, nj)] = ng; from[idx(ni, nj)] = idx(i, j); push([ng + Math.hypot(ti - ni, tj - nj), ni, nj]); } } }
  if (from[idx(ti, tj)] < 0) return null;
  const pts = []; for (let k = idx(ti, tj); k >= 0; k = from[k]) pts.push([g.x0 + k % N, g.z0 + Math.floor(k / N)]); pts.reverse();
  { let s0 = 0; pts.forEach((q, k) => { if (onRoad[idx(q[0] - g.x0, q[1] - g.z0)]) s0 = k; }); pts.splice(0, s0); }
  if (endP) { const k = pts.findIndex(q => P.contains(endP, q[0], q[1], 0)); if (k > 0) pts.splice(k + 1); }   /* the road stops at the plot's edge */   /* keep only the new stretch, from where it leaves the road already built */
  for (const q of pts) for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const ii = q[0] - g.x0 + di, jj = q[1] - g.z0 + dj; if (ii >= 0 && jj >= 0 && ii < N && jj < N) onRoad[idx(ii, jj)] = 1; }
  /* simplify: drop points that a straight 3 m wide line can skip without touching a blocked cell */
  const okLine = (p, q) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(L / .5); for (let k = 0; k <= n; k++) { const x = p[0] + (q[0] - p[0]) * k / n, z = p[1] + (q[1] - p[1]) * k / n; if (cost(Math.round(x - g.x0), Math.round(z - g.z0)) === Infinity) return false; } return true; };
  const out = [pts[0]]; let k = 0; while (k < pts.length - 1) { let f = pts.length - 1; while (f > k + 1 && !okLine(pts[k], pts[f])) f--; out.push(pts[f]); k = f; }
  return out;
}
const door = p => { const rc = plots.find(q => q.name === p); return rc; };
const FOOT = ['garden 1', 'garden 2', 'tree nursery', 'orchard', 'lookout', 'bird hide'];   /* people and the small robots only: a 1.5 m glass path */
const ROAD_W = 3, roads = [], onRoad = new Uint8Array(N * N);
for (const [to, why] of [['barge landing', 'goods from the barge to the camp'], ['stone store', 'stone in and out by trailer'], ['crab workshop', 'the crab and the collector to their shed'], ['garden 1', 'to the gardens and the nursery'], ['tree nursery', 'young trees out to the orchard'], ['garden 2', 'the second garden'], ['orchard', 'orchard rows'], ['solar shed', 'cable and service track'], ['lookout', 'up to the lookout'], ['bird hide', 'a quiet footpath only, not a road for machines']]) {
  const t = door(to); if (!t) continue; const r = route({ x: ap.x, z: ap.z }, { x: t.x, z: t.z }, plots.filter(p => p.name !== 'camp' && p.kind !== 'wild'), to === 'bird hide' ? .5 : .9, FOOT.includes(to) ? .7 : 1.2);
  if (r) roads.push({ to, why, kind: FOOT.includes(to) ? 'footpath' : 'road', width: FOOT.includes(to) ? 1.5 : ROAD_W, points: r.map(q => [q[0], q[1]]), length: Math.round(r.reduce((s, q, i) => i ? s + Math.hypot(q[0] - r[i - 1][0], q[1] - r[i - 1][1]) : 0, 0)) });
  else misses.push({ name: 'road to ' + to, why: to === 'bird hide' ? 'the hide stands on the seal skerry islet; no dry, clear way to it above 0.5 m of tide, so it is reached by boat (or at low water)' : 'no route clear of obstacles and steep ground' }); }

/* ---------------- wild areas: left alone for birds and seals ---------------- */
const wild = [];
const onRoadNear = (x, z) => { for (let di = -4; di <= 4; di++) for (let dj = -4; dj <= 4; dj++) { const i = Math.round(x - g.x0) + di, j = Math.round(z - g.z0) + dj; if (i >= 0 && j >= 0 && i < N && j < N && onRoad[j * N + i]) return true; } return false; };
const gift = S.maps.gift || {};
/* the largest axis-aligned rectangle of 1 m cells with ok(i,j) (histogram method); its rectangle in page metres */
function largestRect(ok) { let best = null; const hh = new Int32Array(N);
  for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) hh[i] = ok(i, j) ? hh[i] + 1 : 0; const st = [];
    for (let i = 0; i <= N; i++) { const v = i < N ? hh[i] : 0; let s0 = i; while (st.length && st[st.length - 1][1] >= v) { const [si, sv] = st.pop(); const a2 = sv * (i - si) * (Math.min(sv, i - si) >= 6 ? 1 : 0); if (!best || a2 > best.a) best = { a: a2, i0: si, i1: i - 1, j0: j - sv + 1, j1: j }; s0 = si; } st.push([s0, v]); } }
  return best && best.a ? { x: g.x0 + (best.i0 + best.i1) / 2, z: g.z0 + (best.j0 + best.j1) / 2, w: best.i1 - best.i0 + 1, d: best.j1 - best.j0 + 1, heading: 0 } : null; }
const usedBy = (x, z, mg) => plots.some(p => P.contains(p, x, z, mg)) || wild.some(p => P.contains(p, x, z, 0)) || onRoadNear(x, z);
for (const [k, sk] of (gift.skerries || []).entries()) {   /* the seal skerry and its shore: the biggest rectangle within 14 m of it, on the shore or the rock, clear of every plot by 1 m */
  const r = largestRect((i, j) => { const x = g.x0 + i, z = g.z0 + j; return Math.hypot(x - sk[0], z - sk[1]) <= 14 && g.h[j * N + i] > -.6 && !usedBy(x, z, 1); });
  if (r) wild.push(Object.assign({ name: 'seal shore ' + (k + 1), kind: 'wild' }, r, { reason: 'The seal skerry at (' + sk[0] + ',' + sk[1] + ') and its shore and rocks (down to the low-water rocks): no building, no robot lanes, no road. Boats keep off.' })); }
const WILDN = ['wild heath', 'wild ground 2', 'wild ground 3'];
for (let k = 0; k < WILDN.length; k++) {   /* the biggest stretches of dry land that no plot or road needs: heather and scrub for ground-nesting birds */
  const r = largestRect((i, j) => g.h[j * N + i] >= TIDE_SAFE && !usedBy(g.x0 + i, g.z0 + j, 2) && Math.hypot(g.x0 + i - ap.x, g.z0 + j - ap.z) > 30);   /* quiet: at least 30 m from the camp apron */ if (!r || r.w * r.d < 150) break;
  wild.push(Object.assign({ name: WILDN[k], kind: 'wild' }, r, { reason: 'One of the largest stretches of dry land that no plot or road needs (' + r.w * r.d + ' m2); heather, scrub and grass for ground-nesting birds. Left alone: no building, no robot work.' })); }
for (const w of wild) { plots.push(w); }

/* ---------------- free areas: connected free cells, not under any plot ---------------- */
const comp = new Int32Array(N * N).fill(-1), areas = [];
for (let k0 = 0; k0 < N * N; k0++) { if (!free[k0] || comp[k0] >= 0) continue; const st = [k0]; comp[k0] = areas.length; let n = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, sx = 0, sz = 0, inPlot = 0;
  while (st.length) { const k = st.pop(), i = k % N, j = Math.floor(k / N), x = g.x0 + i, z = g.z0 + j; n++; sx += x; sz += z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); if (plots.some(p => p.kind !== 'wild' && P.contains(p, x, z, 0))) inPlot++;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue; const q = nj * N + ni; if (free[q] && comp[q] < 0) { comp[q] = areas.length; st.push(q); } } }
  areas.push({ m2: n, centre: [Math.round(sx / n), Math.round(sz / n)], box: [x0, z0, x1, z1], m2InPlots: inPlot }); }
areas.sort((a, b) => b.m2 - a.m2);
let landM2 = 0; for (let k = 0; k < N * N; k++) if (g.h[k] >= TIDE_SAFE) landM2++;
const freeM2 = areas.reduce((s, a) => s + a.m2, 0);

const out = {
  made: 'g-plan-1: plan/build_plan.js from atlas/island_survey.json (tests/island-survey.js, the real page islands_look.html?game=gift&level=1)', units: 'page metres, x east, z south; heading radians, 0 = the w side along +x; a plot is a rectangle w (along heading) x d',
  rules: { tideHigh: TIDE_HIGH, tideSafe: TIDE_SAFE, slope: SLOPE, slopeLookout: SLOPE_LOOK, cellSlopeMax: CELL_MAX, cellSlopeMaxLookout: CELL_MAX_LOOK, slopeNote: 'slope = the overall grade of the plot (least-squares plane) under 8 %; no single 1 m cell under it steeper than 12 % (a pad needs only a little cut and fill: see ground.low/high)', clearance: CLEAR, note: 'tideSafe = the highest tide of the page (TIDE_RANGE 1.1 m) + 0.1 m; the camp itself was built lower (down to 0.7 m at its sea edge). Shore plots (barge landing) are meant to run into the water.' },
  island: { landAboveSafeTideM2: landM2, freeLevelDryM2: freeM2, highest: null, seed: S.seed },
  plots, roads, freeAreas: areas.filter(a => a.m2 >= 20).slice(0, 25), notFitted: misses,
  obstacles: { cell: OC, x0: BX0, z0: BZ0, w: BW, d: BD, tags: TAGS, note: 'ids: base64 bytes, one per cell row by row (z then x); 0 = clear, k = tags[k-1]', ids: Buffer.from(mask).toString('base64'), counts: (() => { const c = {}; for (let k = 0; k < BW * BD; k++) if (mask[k]) { const t = TAGS[mask[k] - 1].replace(/^(camp piece|find): .*/, '$1'); c[t] = (c[t] || 0) + OC * OC; } return c; })() },
  freeMask: { x0: g.x0, z0: g.z0, n: N, bits: (() => { const by = new Uint8Array(Math.ceil(N * N / 8)); for (let k = 0; k < N * N; k++) if (free[k]) by[k >> 3] |= 1 << (k & 7); return Buffer.from(by).toString('base64'); })() }
};
{ let t = null; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (!t || g.h[j * N + i] > t[2]) t = [g.x0 + i, g.z0 + j, g.h[j * N + i]]; out.island.highest = t; }
fs.writeFileSync(path.join(ROOT, 'atlas/island_plan.json'), JSON.stringify(out, null, 1));
/* the PLOTS block of plan/island_plan.js, so a page can use the plan without fetching anything */
const js = path.join(__dirname, 'island_plan.js'), src = fs.readFileSync(js, 'utf8');
const lit = JSON.stringify(plots.map(p => ({ name: p.name, kind: p.kind, x: p.x, z: p.z, w: p.w, d: p.d, heading: p.heading })));
fs.writeFileSync(js, src.replace(/\/\*PLOTS\*\/[\s\S]*?\/\*END\*\//, '/*PLOTS*/' + lit.replace(/\},\{/g, '},\n  {') + '/*END*/').replace(/\/\*ROADS\*\/[\s\S]*?\/\*END\*\//, '/*ROADS*/' + JSON.stringify(roads.map(r => ({ to: r.to, width: r.width, points: r.points }))) + '/*END*/'));
for (const p of plots) console.log(p.kind.padEnd(8), p.name.padEnd(15), (p.w + ' x ' + p.d).padEnd(8), 'at', p.x, p.z, 'hd', p.heading, p.ground ? JSON.stringify(p.ground) : '');
for (const r of roads) console.log('road to', r.to, r.length, 'm', r.points.length, 'pts');
console.log('not fitted', JSON.stringify(misses)); console.log('land', landM2, 'free', freeM2, 'areas', areas.length, 'biggest', JSON.stringify(areas.slice(0, 5)));
console.log('obstacles m2', JSON.stringify(out.obstacles.counts));
if (process.env.PLAN_DEBUG) { const o = { slope: .12, cellMax: .2 }; for (const nr of [{ x: -24, z: 43 }, { x: 42, z: 12 }]) console.log("dbgbarge", JSON.stringify(place("b", 6, 16, nr, 40, (rc, J) => (J.lo > 0 ? 1e6 : 0) - J.hi, { shore: true, clear: .5 })).slice(0, 300)); console.log("dbgplace", JSON.stringify(place("orchard", 16, 12, { x: -46, z: -12 }, 8, () => 0, o)).slice(0, 400)); for (const [x, z] of [[-48, -24], [-50, -26], [-44, -26], [-52, -28], [-46, -28]]) for (const hd of [0, Math.PI / 2]) console.log('dbg', x, z, hd, JSON.stringify(judge({ x, z, w: 16, d: 12, heading: hd }, o)));
  for (let x = -60; x <= -20; x += 2) { let r = ''; for (let z = -36; z <= 6; z += 2) { const b = blockedAt(x, z); r += H(x, z) < TIDE_SAFE ? '~' : b ? TAGS[b - 1][0] : slopeAt(x, z) >= .2 ? '/' : slopeAt(x, z) >= .08 ? ':' : '.'; } console.log(String(x).padStart(4), r); } }

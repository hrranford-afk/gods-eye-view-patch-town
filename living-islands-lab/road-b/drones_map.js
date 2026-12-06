/* THE COMMANDER MAP AND THE DRONES IN THE WORLD (&game=gift&menu=1&drones=1 only). See DRONES.md.
   Loaded after menu.js, drones/drones.js and drones_world.js. With no &drones=1 nothing here is fetched.
   What it does:
   - builds the drone fleet (drones/drones.js, the pure model) on the island's own heights and keeps it for this page (and a copy in the browser's storage, dropped when the island differs);
   - runs the model in real seconds (requestAnimationFrame) and draws each drone in the 3D world at the place the model says (drones_world.js), with a landing pad at the camp;
   - takes over the menu's PATHS tab (renamed MAP): fog of war, Survey the island, Send a drone here (tap a cell, pick a purpose), a layer for ground, soil and water, drones as icons moving on the map with a battery bar and one short sentence each, the routes the drones' data allows, and Build this route (the paths ledger job, made only from a route a drone surveyed);
   - speaks first on the NEXT GOAL chip in the quiet time after the first day (the rules are in drones/drones.js).
   Nothing happens by magic: an order only launches a drone if the model accepts it, the map only changes when a drone has landed and uploaded, and a refusal says why in plain words. A route job is only a job in the paths ledger: no robot can build it yet. */
(function (root) {
'use strict';
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const QS = location.search;
if (!/[?&]game=gift/.test(QS) || !/[?&]menu=1/.test(QS) || !/[?&]drones=1/.test(QS)) return;   /* no flag: nothing below runs */
const D = root.LI_DRONES, W = root.LI_DRONES_WORLD;
if (!D || !W) return;
root.LI_MENU = root.LI_MENU || {};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const U = () => root.__giftUi || null;
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KEY = 'li.drones.v1';
const COLORS = ['#e8710a', '#0a8fb5', '#7a4fd0', '#2f9e44', '#c2255c', '#5c6bc0'], HEX = [0xe8710a, 0x0a8fb5, 0x7a4fd0, 0x2f9e44, 0xc2255c, 0x5c6bc0];
const PURPOSE_NAME = { routes: 'Routes', soil: 'Soil', water: 'Water', everything: 'Everything' };
const PURPOSE_DOES = { routes: 'Where can I walk?', soil: 'What is the ground?', water: 'Where is it wet?', everything: 'What is possible here?' };
const S = 28;   /* map pixels per cell */

const P = { f: null, truth: null, at: null, grid: null, pad: null, ledger: null, places: [], from: -1, rev: 0, envOver: null, mul: 1, layer: 'ground', mode: 'idle', kind: 'spot', sel: -1, say: '', bad: false, t: 0, last: 0, ready: false, errs: [], scene: null, group: null, meshes: {}, prev: {}, padMesh: null, tris: 0, saveAt: 0, toasts: 0, shownRev: -1, routeKey: '', routes: [], loop: 0, hold: false, sceneAt: 0 };
const SOFT = (f, tag) => { try { return f(); } catch (e) { if (P.errs.length < 30) P.errs.push(tag + ' ' + e.message); return undefined; } };

/* ---------------------------------------------------------------- the ground the drones will read ---------------------------------------------------------------- */
function soilOf(c, h) {   /* a rule on the island's own heights: this page has no soil map (DRONES.md says so). Deterministic. */
  if (c.surface === 'sand') return { kind: 'sand', depthCm: clamp(Math.round(14 + h * 9), 6, 90) };
  const kind = c.wetness >= 1 ? 'clay' : c.slope > 12 ? 'gravel' : 'topsoil';
  return { kind, depthCm: clamp(Math.round(10 + (h - 0.3) * 11 - c.slope * 0.4), 2, 60) };
}
function buildTruth(u) {
  const core = root.LI_MENU.core, g = core.buildGrid((x, z) => u.H(x, z), u.seals()), cells = g.grid.cells;
  const truth = cells.map((c, k) => { const p = core.xzOfCell(g.at, k), h = Math.round(u.H(p.x, p.z) * 1000) / 1000; return { slope: c.slope, wetness: c.wetness, protectedHabitat: c.protectedHabitat, surface: c.surface, h, soil: soilOf(c, h) }; });
  return { at: g.at, grid: g.grid, truth };
}
const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
function choosePad(u, yard, grid, at) {   /* a spot of dry, level, legal ground near the yard apron */
  const T = root.Paths.terrain, core = root.LI_MENU.core, a = yard.apron;
  for (let r = 7; r <= 11; r += 2) for (let k = 0; k < 8; k++) {
    const an = k * Math.PI / 4 + 0.4, x = a.x + Math.sin(an) * r, z = a.z + Math.cos(an) * r, ci = core.cellOfXZ(at, x, z);
    if (ci < 0) continue;
    const cl = grid.cells[ci]; if (!T.legality(cl).legal || cl.slope > 8 || u.H(x, z) < 1.2) continue;
    return { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 };
  }
  return { x: Math.round((a.x - 7) * 100) / 100, z: Math.round(a.z * 100) / 100 };
}
function placesNow(u, yard, at) {
  const core = root.LI_MENU.core, out = [], seen = new Set(), sp = root.__gift && root.__gift.spots ? root.__gift.spots() : null;
  const add = (name, x, z) => { const k = core.cellOfXZ(at, x, z); if (k < 0 || seen.has(k) || k === P.from) return; seen.add(k); out.push({ id: 'p' + out.length, name, cell: k, x, z }); };
  const WN = { plastic: 'Plastic heap', metal: 'Metal heap', wood: 'Wood heap' }, count = {};
  (yard.work || []).forEach(w => { const n = WN[w.kind] || 'Heap'; count[n] = (count[n] || 0) + 1; });
  const idx = {}; (yard.work || []).forEach(w => { const n = WN[w.kind] || 'Heap'; idx[n] = (idx[n] || 0) + 1; add(count[n] > 1 ? n + ' ' + idx[n] : n, w.x, w.z); });
  if (sp) { if (sp.shore) add('Shore', sp.shore.x, sp.shore.z); if (sp.crate) add('Beach crate', sp.crate.x, sp.crate.z); if (sp.barrel) add('Barrel', sp.barrel.x, sp.barrel.z); if (sp.hut) add('Hut', sp.hut.x, sp.hut.z); if (sp.wreck) add('Wreck', sp.wreck.x, sp.wreck.z); if (sp.stump) add('Old stump', sp.stump.x, sp.stump.z); }
  return out;
}

/* ---------------------------------------------------------------- weather ---------------------------------------------------------------- */
function env() {
  if (P.envOver) return P.envOver;
  let w = 'fair', night = false; try { w = root.__gift.weather() || 'fair'; } catch (e) { w = 'fair'; } try { night = root.__gift.phaseNow() === 'night'; } catch (e) { night = false; }
  return { rain: w === 'showers' || w === 'rain' || w === 'storm', wind: w === 'storm' ? 12 : w === 'rain' ? 5 : 2, dark: night };
}

/* ---------------------------------------------------------------- start ---------------------------------------------------------------- */
function save() {
  try { root.localStorage && root.localStorage.setItem(KEY, JSON.stringify({ seed: U().seed(), key: P.key, fleet: P.f.snapshot(), ledger: P.ledger.snapshot() })); } catch (e) { /* the map stays for this page only */ }
}
function init() {
  const u = U(); if (!u || !u.ready || !u.ready() || !u.state() || !u.yard()) return false;
  const y = u.yard(); if (!y || !y.apron || !root.Paths || !root.Paths.paths || !root.LI_MENU.core || !root.THREE) return false;
  const T = root.Paths.paths, tr = buildTruth(u);
  P.at = tr.at; P.grid = tr.grid; P.truth = tr.truth; P.from = root.LI_MENU.core.cellOfXZ(P.at, y.apron.x, y.apron.z);
  P.pad = choosePad(u, y, P.grid, P.at); P.key = hashStr(JSON.stringify(tr.truth) + JSON.stringify(P.pad));
  let o = null; try { const raw = root.localStorage && root.localStorage.getItem(KEY); o = raw && JSON.parse(raw); } catch (e) { o = null; }
  if (o && o.seed === u.seed() && o.key === P.key) { try { P.f = D.restoreFleet(o.fleet); P.ledger = T.restorePaths(o.ledger); } catch (e) { P.f = null; P.ledger = null; } }
  if (!P.f) P.f = D.createFleet({ at: P.at, pad: P.pad, truth: P.truth, drones: 2, cause: 'The camp kit has two drones and a pad.' });
  if (!P.ledger) P.ledger = T.createPaths({ grid: P.grid, sources: [], cause: 'The drone map was opened. No rubble is counted yet.' });
  P.places = placesNow(u, y, P.at); P.ready = true; P.rev++;
  return true;
}

/* ---------------------------------------------------------------- the 3D world ---------------------------------------------------------------- */
function findScene() {
  try { const v = root.__gift.objs(); for (const k in v) { let n = v[k]; if (Array.isArray(n)) n = n[0]; let g = 0; while (n && n.parent && g++ < 60) n = n.parent; if (n && n.isScene) return n; } } catch (e) { /* none */ }
  return null;
}
function ensureWorld() {
  const sc = findScene(); if (!sc) return;
  if (!P.group) {
    const T = root.THREE; P.group = new T.Group(); P.group.name = 'drones_group';
    P.padMesh = W.buildPad(T); P.group.add(P.padMesh); const u = U(); P.padMesh.position.set(P.pad.x, u.H(P.pad.x, P.pad.z), P.pad.z);
    P.f.drones().forEach((d, i) => { const m = W.buildDrone(T, HEX[i % HEX.length]); m.name = 'drone_' + d.id; P.group.add(m); P.meshes[d.id] = m; });
    P.tris = W.trisOf(P.group);
  }
  if (P.group.parent !== sc) { if (P.group.parent) P.group.parent.remove(P.group); sc.add(P.group); P.scene = sc; }
}
function sync(dt) {
  if (!P.group) return; const u = U(), padY = u.H(P.pad.x, P.pad.z) + W.CFGW.padTop;
  P.f.drones().forEach(d => {
    const m = P.meshes[d.id]; if (!m) return;
    const onPad = Math.hypot(d.x - P.pad.x, d.z - P.pad.z) < 2.4, gy = onPad ? padY : u.H(d.x, d.z);
    W.place(m, d, gy, dt, P.t, P.prev[d.id]); P.prev[d.id] = { x: d.x, z: d.z };
  });
}

/* ---------------------------------------------------------------- time ---------------------------------------------------------------- */
const sayName = id => (P.f.drone(id) || { name: id }).name;
function handleLog(from) {
  const lg = P.f.log(), u = U();
  for (let i = from; i < lg.length; i++) {
    const e = lg[i];
    if (e.type === 'upload') { P.rev++; save(); if (e.fresh > 0) { P.toasts++; SOFT(() => u.toast(sayName(e.drone) + ' is back. ' + e.cells + ' squares are on the map.', 4200), 'toast'); } }
    else if (e.type === 'abort') { P.toasts++; SOFT(() => u.toast(e.text, 4200), 'toast'); }
    else if (e.type === 'campaign') { P.rev++; P.say = e.text; P.bad = false; save(); P.toasts++; SOFT(() => u.toast(e.text, 4200), 'toast'); }
    else if (e.type === 'launch' || e.type === 'land') P.rev++;
  }
}
function step(dt) {
  if (!P.ready || dt <= 0) return; P.t += dt;
  const n0 = P.f.size(); P.f.advance(dt, env()); if (P.f.size() !== n0) SOFT(() => handleLog(n0), 'log');
  if (P.t - P.saveAt > 10) { P.saveAt = P.t; save(); }
  ensureWorld(); sync(dt); SOFT(live, 'live');
}
function frame(ts) {
  P.loop = requestAnimationFrame(frame);
  if (!P.ready) { if (!P.hold && ts - P.last > 300) { P.last = ts; SOFT(() => { if (init()) { ensureWorld(); } }, 'init'); } return; }
  const dt = clamp((ts - P.last) / 1000, 0, 0.25); P.last = ts; SOFT(() => step(dt * P.mul), 'step');
}

/* ---------------------------------------------------------------- the map ---------------------------------------------------------------- */
const xy = (x, z) => [(x - P.at.x0) / P.at.cell * S, (z - P.at.z0) / P.at.cell * S];
const cxy = k => { const c = P.f.centreOf(k); return xy(c.x, c.z); };
const WET_FILL = ['#cfe3b0', '#bfe0f0', '#7fb6dc', '#3b7fc0'], WET_WORD = ['dry', 'damp', 'wet', 'standing water'];
const SOIL_FILL = { sand: '#efdca2', topsoil: '#8a6a44', clay: '#cf8a5a', gravel: '#b9bcc0' }, SOIL_TXT = { sand: '#2b2118', topsoil: '#fff', clay: '#2b2118', gravel: '#1d1a14' };
const slopeWord = s => s <= 5 ? 'flat' : s <= 15 ? 'a gentle slope' : 'steep';
function cellFill(k) {
  const kn = P.f.known(k), L = P.layer, fog = ['#3a4047', null];
  if (L === 'soil') { if (kn && kn.soil) return [SOIL_FILL[kn.soil.kind], kn.soil.depthCm, SOIL_TXT[kn.soil.kind]]; return fog; }
  if (L === 'water') { if (kn && kn.water) return [WET_FILL[kn.water.wetness], kn.water.floods ? '~' : '', kn.water.wetness >= 2 ? '#fff' : '#12303f']; if (kn && kn.routes) return [WET_FILL[kn.routes.wetness], '', kn.routes.wetness >= 2 ? '#fff' : '#12303f']; return fog; }
  if (kn && kn.routes) { const r = kn.routes; return [r.wetness >= 3 ? '#7fb6dc' : r.wetness >= 2 ? '#a9cbe6' : r.surface === 'sand' ? '#efdca2' : '#cfe3b0', null, '#2b2118']; }
  if (kn && kn.water) return [kn.water.wetness >= 3 ? '#7fb6dc' : kn.water.wetness >= 2 ? '#a9cbe6' : '#e4e0cf', null, '#2b2118'];
  if (kn && kn.soil) return ['#d9d3c0', null, '#2b2118'];
  return fog;
}
function mapSvg() {
  const n = P.at.n, W2 = n * S, T = root.Paths.terrain, pad = xy(P.pad.x, P.pad.z), cfg = P.f.cfg();
  let s = '<svg class="dm-map" id="dm-map" viewBox="0 0 ' + W2 + ' ' + W2 + '" role="img" aria-label="Map of the yard. Dark squares with a question mark are not surveyed yet. Tap a square to pick it.">';
  for (let k = 0; k < n * n; k++) {
    const x = (k % n) * S, y = Math.floor(k / n) * S, f = cellFill(k), kn = P.f.known(k);
    s += '<rect data-cell="' + k + '" x="' + x + '" y="' + y + '" width="' + S + '" height="' + S + '" fill="' + f[0] + '" stroke="#ffffff44" stroke-width="1"/>';
    if (f[1] === null && f[0] === '#3a4047') s += '<text x="' + (x + S / 2) + '" y="' + (y + S / 2 + 7) + '" font-size="24" font-weight="800" text-anchor="middle" fill="#8f98a3" pointer-events="none">?</text>';
    else if (f[1] !== null && f[1] !== '') s += '<text x="' + (x + S / 2) + '" y="' + (y + S / 2 + 7) + '" font-size="22" font-weight="800" letter-spacing="-1" text-anchor="middle" fill="' + f[2] + '" pointer-events="none">' + esc(f[1]) + '</text>';
    if (P.layer === 'ground' && kn && kn.routes) { const l = T.legality({ slope: kn.routes.slope, wetness: kn.routes.wetness, protectedHabitat: kn.routes.protectedHabitat, surface: kn.routes.surface }); if (!l.legal) s += '<path pointer-events="none" d="M' + (x + 7) + ' ' + (y + 7) + 'l' + (S - 14) + ' ' + (S - 14) + 'M' + (x + S - 7) + ' ' + (y + 7) + 'l' + (14 - S) + ' ' + (S - 14) + '" stroke="' + (/wetland/.test(l.reason) ? '#1f4f7a' : '#3a3a3a') + '" stroke-width="3" stroke-linecap="round"/>'; }
    if (P.layer === 'water' && kn && kn.water && kn.water.floods) { /* the ~ mark is the text above */ }
  }
  s += '<circle cx="' + pad[0] + '" cy="' + pad[1] + '" r="' + (cfg.link / P.at.cell * S) + '" fill="none" stroke="#ffffff" stroke-opacity=".75" stroke-width="2.5" stroke-dasharray="3 7" pointer-events="none"/>';
  const yard = U().yard(); if (yard && yard.apron) { const a = xy(yard.apron.x, yard.apron.z); s += '<rect x="' + (a[0] - 9) + '" y="' + (a[1] - 9) + '" width="18" height="18" fill="#fff" stroke="#2b2118" stroke-width="3" pointer-events="none"/><text x="' + (a[0] + 13) + '" y="' + (a[1] + 6) + '" font-size="26" font-weight="800" fill="#2b2118" stroke="#fff" stroke-width="4" paint-order="stroke" pointer-events="none">Yard</text>'; }
  s += '<circle cx="' + pad[0] + '" cy="' + pad[1] + '" r="12" fill="#2b2118" stroke="#fff" stroke-width="3" pointer-events="none"/><text x="' + pad[0] + '" y="' + (pad[1] + 7) + '" font-size="24" font-weight="800" text-anchor="middle" fill="#fff" pointer-events="none">H</text>';
  P.ledger.segments().forEach(sg => { const pts = sg.cells.map(c => cxy(c.cell).join(',')).join(' '); s += '<polyline points="' + pts + '" fill="none" stroke="#b00020" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>'; });
  P.routes.forEach((r, i) => { if (r.steps > 12) return; const pts = r.cells.map(c => cxy(c).join(',')).join(' '), e = cxy(r.to); s += '<polyline points="' + pts + '" fill="none" stroke="#d2143a" stroke-width="5" stroke-dasharray="1 9" stroke-linecap="round" pointer-events="none"/><circle cx="' + e[0] + '" cy="' + e[1] + '" r="12" fill="#fff" stroke="#d2143a" stroke-width="3" pointer-events="none"/><text x="' + e[0] + '" y="' + (e[1] + 7) + '" font-size="24" font-weight="800" text-anchor="middle" fill="#d2143a" pointer-events="none">' + (i + 1) + '</text>'; });
  if (P.sel >= 0) { const x = (P.sel % n) * S, y = Math.floor(P.sel / n) * S; s += '<rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="' + (S - 4) + '" height="' + (S - 4) + '" fill="none" stroke="#ffe34d" stroke-width="4" pointer-events="none"/><rect x="' + x + '" y="' + y + '" width="' + S + '" height="' + S + '" fill="none" stroke="#2b2118" stroke-width="1.5" pointer-events="none"/>'; }
  P.f.drones().forEach((d, i) => { s += '<polyline id="dm-r-' + d.id + '" fill="none" stroke="' + COLORS[i % COLORS.length] + '" stroke-width="3" stroke-dasharray="6 5" stroke-opacity=".9" pointer-events="none" points=""/><circle id="dm-f-' + d.id + '" r="' + (cfg.foot / P.at.cell * S) + '" fill="' + COLORS[i % COLORS.length] + '" fill-opacity=".25" stroke="' + COLORS[i % COLORS.length] + '" stroke-width="2" pointer-events="none" style="display:none"/>'; });
  P.f.drones().forEach((d, i) => { s += '<g id="dm-d-' + d.id + '" pointer-events="none" transform="translate(0,0)">' + droneIcon(COLORS[i % COLORS.length], i + 1, 0.62) + '</g>'; });
  return s + '</svg>';
}
function droneIcon(col, num, k) {   /* a quad-rotor seen from above, 64 x 64 box centred on (0,0) when scaled by k about its middle */
  const OL = 'stroke="#2b2118" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  return '<g transform="scale(' + k + ') translate(-32,-32)"><path d="M12 12L52 52M52 12L12 52" ' + OL + ' fill="none"/><circle cx="12" cy="12" r="10" fill="#fff" ' + OL + '/><circle cx="52" cy="12" r="10" fill="#fff" ' + OL + '/><circle cx="12" cy="52" r="10" fill="#fff" ' + OL + '/><circle cx="52" cy="52" r="10" fill="#fff" ' + OL + '/><rect x="21" y="21" width="22" height="22" rx="6" fill="' + col + '" ' + OL + '/>' + (num ? '<text x="32" y="39" font-size="28" font-weight="800" text-anchor="middle" fill="#fff" stroke="#2b2118" stroke-width="2" paint-order="stroke">' + num + '</text>' : '') + '</g>';
}
const ICON_OL = 'stroke="#2b2118" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"';
const PICON = {
  routes: '<rect x="2" y="2" width="60" height="60" rx="8" fill="#cfe3b0" ' + ICON_OL + '/><path d="M10 54C20 40 14 30 28 26S44 20 54 10" fill="none" stroke="#d2143a" stroke-width="5" stroke-dasharray="1 9" stroke-linecap="round"/><circle cx="10" cy="54" r="5" fill="#fff" ' + ICON_OL + '/><circle cx="54" cy="10" r="5" fill="#fff" ' + ICON_OL + '/>',
  soil: '<path d="M4 30C14 14 50 14 60 30V58H4z" fill="#8a6a44" ' + ICON_OL + '/><path d="M4 44h56M4 52h56" stroke="#5a4328" stroke-width="2.5"/><circle cx="20" cy="38" r="3" fill="#cf8a5a"/><circle cx="40" cy="36" r="3" fill="#efdca2"/>',
  water: '<path d="M32 6C22 22 14 30 14 40a18 18 0 0 0 36 0C50 30 42 22 32 6z" fill="#3b82d6" ' + ICON_OL + '/><path d="M24 42c3 6 9 8 14 5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
  everything: '<circle cx="27" cy="27" r="18" fill="#fff7c2" ' + ICON_OL + '/><path d="M40 40L58 58" ' + ICON_OL + ' stroke-width="6"/><path d="M27 15v24M15 27h24" stroke="#7a5b00" stroke-width="4" stroke-linecap="round"/>',
  island: '<rect x="2" y="2" width="60" height="60" rx="8" fill="#3a4047" ' + ICON_OL + '/><circle cx="32" cy="32" r="14" fill="#cfe3b0" ' + ICON_OL + '/><circle cx="32" cy="32" r="26" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="2 7"/>',
  here: '<path d="M32 4C21 4 14 12 14 22c0 14 18 36 18 36s18-22 18-36C50 12 43 4 32 4z" fill="#d2143a" ' + ICON_OL + '/><circle cx="32" cy="22" r="7" fill="#fff"/>',
  home: '<path d="M6 32L32 8l26 24" fill="none" ' + ICON_OL + ' stroke-width="5"/><rect x="14" y="30" width="36" height="26" fill="#f0d9a8" ' + ICON_OL + '/><rect x="26" y="40" width="12" height="16" fill="#6b4a2a"/>',
  build: '<rect x="2" y="2" width="60" height="60" rx="8" fill="#cfe3b0" ' + ICON_OL + '/><path d="M10 54C20 40 14 30 28 26S44 20 54 10" fill="none" stroke="#b00020" stroke-width="6" stroke-linecap="round"/>'
};
const svgIcon = (id, sz) => '<svg viewBox="0 0 64 64" width="' + (sz || 48) + '" height="' + (sz || 48) + '" aria-hidden="true">' + (PICON[id] || '') + '</svg>';

/* ---- the view ---- */
function cellInfo(k) {
  if (k < 0) return [];
  const c = P.f.centreOf(k), pd = P.f.pad(), dd = Math.round(Math.hypot(c.x - pd.x, c.z - pd.z)), kn = P.f.known(k), L = [];
  if (!kn) { L.push('Not surveyed. Fog.'); L.push(dd + ' m from the pad. ' + (dd > P.f.cfg().link ? 'Too far for a drone.' : 'A drone can reach it.')); return L; }
  if (kn.routes) L.push('Ground: ' + WET_WORD[kn.routes.wetness] + ', ' + slopeWord(kn.routes.slope) + (kn.routes.protectedHabitat ? ', animals live here' : '') + '.');
  if (kn.soil) L.push('Soil: ' + kn.soil.kind + ', ' + kn.soil.depthCm + ' cm deep.');
  if (kn.water) L.push('Water: ' + WET_WORD[kn.water.wetness] + (kn.water.floods ? '. Floods in a storm.' : '. Stays dry in a storm.'));
  const by = Object.keys(kn).map(p => kn[p].by).filter((v, i, a) => a.indexOf(v) === i).map(sayName).join(' and ');
  L.push('Surveyed by ' + by + '.');
  return L;
}
function bigBtn(u, icon, label, fn, cls, dis) { const b = u.btn('', fn, cls || '', dis); b.innerHTML = '<span class="dm-bi">' + (icon ? svgIcon(icon, 40) : '') + '</span><span class="dm-bt">' + esc(label) + '</span>'; b.classList.add('dm-b'); return b; }
function sayLine() {
  if (P.mode === 'confirmSpot') return ['Is this the right square?', false];
  if (P.mode === 'pickSpot') return ['Tap a spot on the map.', false];
  if (P.mode === 'pickPurpose') return [P.kind === 'island' ? 'Survey the island. What to find out?' : 'What should the drone find out?', false];
  return [P.say, P.bad];
}
function routesNow() {
  const key = P.rev + ':' + P.ledger.paths().length; if (key === P.routeKey) return P.routes;
  const owned = []; P.ledger.segments().forEach(sg => sg.cells.forEach(c => owned.push(c.cell)));
  P.routes = SOFT(() => P.f.routes(P.from, P.places, owned), 'routes') || []; P.routeKey = key; return P.routes;
}
function mapView(c, u, X) {
  if (!P.ready) { c.appendChild(X.el('p', 'mn-line', 'The drones are not ready yet.')); return; }
  c.classList.add('dm-wide'); routesNow();
  const rootEl = X.el('div', 'dm-root'); rootEl.id = 'dm-root'; c.appendChild(rootEl);
  rootEl.appendChild(X.el('p', 'mn-line', 'Drones fly out and look at the ground.'));
  rootEl.appendChild(X.el('p', 'mn-line', 'You see it when they land.'));
  const bar = X.el('div', 'mn-bar dm-bar2');
  const air = P.f.drones().some(d => d.phase !== 'pad');
  bar.appendChild(bigBtn(u, 'island', 'Survey the island', () => { P.kind = 'island'; P.mode = 'pickPurpose'; P.say = ''; P.bad = false; rerender(); }, P.mode === 'pickPurpose' && P.kind === 'island' ? 'pri' : ''));
  bar.appendChild(bigBtn(u, 'here', 'Send a drone here', () => { P.kind = 'spot'; P.say = ''; P.bad = false; P.mode = P.sel >= 0 ? 'pickPurpose' : 'pickSpot'; rerender(); }, P.mode === 'pickSpot' || (P.mode === 'pickPurpose' && P.kind === 'spot') ? 'pri' : ''));
  if (air) bar.appendChild(bigBtn(u, 'home', 'Bring them home', () => { const r = P.f.recall(env()); P.say = r.n > 0 ? 'Calling them home.' : r.ok ? 'They are already coming home.' : 'Nothing is in the air.'; P.bad = !r.ok; P.rev++; rerender(); }, ''));
  rootEl.appendChild(bar);
  const sl = sayLine(), say = X.el('p', 'mn-line dm-say' + (sl[1] ? ' mn-why bad' : '')); say.id = 'dm-say'; say.textContent = sl[0]; rootEl.appendChild(say);
  if (P.mode === 'pickPurpose') {
    const pk = X.el('div', 'dm-pick');
    D.PURPOSES.forEach(p => { const b = bigBtn(u, p, PURPOSE_NAME[p], () => send(p), 'pri'); b.dataset.purpose = p; const sub = X.el('span', 'dm-sub', PURPOSE_DOES[p]); b.querySelector('.dm-bt').appendChild(sub); pk.appendChild(b); });
    rootEl.appendChild(pk);
    rootEl.appendChild(bigBtn(u, '', 'Cancel', () => { P.mode = 'idle'; P.say = ''; rerender(); }, ''));
  }
  const body = X.el('div', 'dm-body'), mapc = X.el('div', 'dm-mapcol'), info = X.el('div', 'dm-info'); body.appendChild(mapc); body.appendChild(info); rootEl.appendChild(body);
  const holder = X.el('div'); holder.innerHTML = mapSvg(); mapc.appendChild(holder);
  const svg = holder.querySelector('svg');
  svg.addEventListener('click', e => { e.stopPropagation(); const r = svg.getBoundingClientRect(), k = root.LI_MENU.core.cellOfXZ(P.at, P.at.x0 + (e.clientX - r.left) / r.width * P.at.n * P.at.cell, P.at.z0 + (e.clientY - r.top) / r.height * P.at.n * P.at.cell); if (k >= 0) pick(k); });   /* a square is only about 27 px: a tap picks the nearest one, the big buttons below confirm it */
  if (P.mode === 'confirmSpot' && P.sel >= 0) {
    const cf = X.el('div', 'dm-confirm'); cf.id = 'dm-confirm';
    const go = bigBtn(u, 'here', 'Send a drone to this square', () => { P.kind = 'spot'; P.mode = 'pickPurpose'; P.say = ''; P.bad = false; rerender(); }, 'pri'); go.classList.add('go'); cf.appendChild(go);
    const no = bigBtn(u, '', 'Pick another', () => { P.sel = -1; P.mode = 'pickSpot'; P.say = ''; rerender(); }, ''); no.classList.add('no'); cf.appendChild(no); mapc.appendChild(cf);
  }
  const lay = X.el('div', 'mn-bar dm-layers');
  [['ground', 'Ground'], ['soil', 'Soil'], ['water', 'Water']].forEach(l => { const b = u.btn(l[1], () => { P.layer = l[0]; rerender(); }, P.layer === l[0] ? 'pri' : ''); b.dataset.layer = l[0]; lay.appendChild(b); }); mapc.appendChild(lay);
  const lg = X.el('div', 'mn-legend'); lg.innerHTML = legendHtml(); mapc.appendChild(lg);
  if (P.sel >= 0) { const ci = X.el('div', 'dm-cell'); ci.id = 'dm-cell'; cellInfo(P.sel).forEach(t => ci.appendChild(X.el('p', 'mn-line', esc(t)))); mapc.appendChild(ci); }
  /* the drones */
  P.f.drones().forEach((d, i) => {
    const row = X.el('div', 'dm-drone'); row.dataset.drone = d.id;
    row.innerHTML = '<div class="dm-dico">' + '<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">' + droneIcon(COLORS[i % COLORS.length], i + 1, 1).replace('scale(1) translate(-32,-32)', '') + '</svg></div><div class="dm-dtxt"><p class="dm-dname">' + esc(d.name) + '</p><div class="dm-batt" role="img" aria-label="Battery"><i id="dm-bar-' + d.id + '"></i><b id="dm-pct-' + d.id + '"></b></div><p class="dm-dsay" id="dm-say-' + d.id + '"></p></div>';
    info.appendChild(row);
  });
  const pr = X.el('p', 'mn-line dm-prog'); pr.id = 'dm-prog'; info.appendChild(pr);
  const cv = X.el('p', 'mn-line dm-cov'); cv.id = 'dm-cov'; info.appendChild(cv);
  const spec = P.f.cfg(); info.appendChild(X.el('p', 'dm-fine', 'A drone flies ' + spec.speed + ' m a second. It reaches ' + spec.link + ' m from the pad.'));
  /* the routes the drones found */
  const rs = P.routes;
  const ownedNow = []; P.ledger.segments().forEach(sg => sg.cells.forEach(c => ownedNow.push(c.cell)));
  const hint = D.routeHint({ found: rs.length, jobs: P.ledger.paths().length, free: P.places.filter(p => ownedNow.indexOf(p.cell) < 0).length, sides: ownedNow.indexOf(P.from) >= 0 ? D.startsOf({ w: P.at.n, h: P.at.n }, P.from, ownedNow).length : -1, reach: P.at.n * P.at.n - P.f.coverage().far, seen: P.f.coverage().routes });
  info.appendChild(X.el('p', 'mn-line dm-h', hint.head));
  if (hint.fine) info.appendChild(X.el('p', 'dm-fine', hint.fine));
  rs.forEach((r, i) => {
    const row = X.el('div', 'dm-route'); row.dataset.route = r.id;
    const buildable = r.steps <= 12;
    row.innerHTML = '<div class="dm-rn">' + (i + 1) + '</div><div class="dm-rt"><p class="dm-rname">Yard to ' + esc(r.name.toLowerCase()) + '</p><p class="dm-rsub">' + r.steps + ' steps. ' + (buildable ? 'Surveyed all along.' : 'Too long. A path is up to 12 steps.') + '</p></div>';
    if (buildable) { const bb = u.btn('Build this route', () => buildRoute(r), 'pri'); bb.dataset.route = r.id; bb.classList.add('dm-build'); row.appendChild(bb); }
    info.appendChild(row);
  });
  X.jobLines(P.ledger).forEach(j => { const d = X.el('div', 'mn-job'); d.dataset.job = j.id; d.innerHTML = esc('Path ' + j.id.replace('path', '') + ': ' + j.steps + ' steps. ' + j.say) + (j.waiting ? '<br>Waiting for a robot. No robot can do this yet.' : ''); info.appendChild(d); });
  P.shownRev = P.rev; live();
}
function legendHtml() {
  const chip = (t, bg, fg) => '<span class="mn-chip dm-chip" style="background:' + bg + ';color:' + fg + ';border-color:#2b2118">' + t + '</span>';
  if (P.layer === 'soil') return chip('Sand', SOIL_FILL.sand, '#2b2118') + chip('Topsoil', SOIL_FILL.topsoil, '#fff') + chip('Clay', SOIL_FILL.clay, '#2b2118') + chip('Gravel', SOIL_FILL.gravel, '#1d1a14') + chip('Number: cm deep', '#fff', '#2b2118') + chip('? Not seen', '#3a4047', '#fff');
  if (P.layer === 'water') return chip('Dry', WET_FILL[0], '#12303f') + chip('Damp', WET_FILL[1], '#12303f') + chip('Wet', WET_FILL[2], '#fff') + chip('Standing', WET_FILL[3], '#fff') + chip('~ Floods in a storm', '#fff', '#12303f') + chip('? Not seen', '#3a4047', '#fff');
  return chip('Green or sand: ok', '#d6f5dc', '#0a5a22') + chip('&#10007; Blue: wet', '#ffdede', '#8f0f0f') + chip('&#10007; Grey: steep or animals', '#ffdede', '#8f0f0f') + chip('? Not seen', '#3a4047', '#fff');
}
function rerender() {
  const card = document.querySelector('.mn-card'), st = card ? card.scrollTop : 0;
  SOFT(() => root.LI_MENU.render(), 'render'); const c2 = document.querySelector('.mn-card'); if (c2) c2.scrollTop = st;
}
function pick(k) { P.sel = k; P.say = ''; P.bad = false; P.mode = 'confirmSpot'; rerender(); }
function tap(k) {
  if (P.mode === 'pickSpot') { P.sel = k; P.mode = 'pickPurpose'; P.say = ''; P.bad = false; rerender(); return; }
  P.sel = k; P.say = ''; P.bad = false; if (P.mode === 'pickPurpose' && P.kind === 'island') P.mode = 'idle'; rerender();
}
function send(purpose) {
  const r = P.kind === 'island' ? P.f.order({ kind: 'island', purpose, env: env() }) : P.f.order({ kind: 'spot', purpose, cell: P.sel, env: env() });
  if (!r.ok) { P.say = r.why; P.bad = true; P.mode = 'idle'; rerender(); return; }
  P.bad = false; P.mode = 'idle'; P.rev++;
  P.say = P.kind === 'island' ? 'The drones are going. You see it when they land.' : sayName(r.drone) + ' is going. You see it when it lands.';
  save(); step(0.001); rerender();
}
function buildRoute(r) {
  const res = P.f.makeJob(P.ledger, P.grid, r.from, r.to);
  if (!res.ok) { P.say = res.why; P.bad = true; P.rev++; rerender(); return; }
  P.bad = false; P.say = 'Route marked. Waiting for a robot.\nNo robot can do this yet.'; P.rev++; save(); rerender();
}

/* ---- the live part: drones on the map, bars, one sentence each (no rebuild) ---- */
function live() {
  const rootEl = document.getElementById('dm-root'); if (!rootEl || !P.ready) return;
  if (P.rev !== P.shownRev && P.mode !== 'pickPurpose') { SOFT(() => { P.shownRev = P.rev; rerender(); }, 'rerender'); return; }
  const en = env(), pd = P.f.pad();
  P.f.drones().forEach((d, i) => {
    const g = document.getElementById('dm-d-' + d.id); if (g) { const p = xy(d.x, d.z); g.setAttribute('transform', 'translate(' + p[0].toFixed(1) + ',' + p[1].toFixed(1) + ')'); }
    const bar = document.getElementById('dm-bar-' + d.id), pc = document.getElementById('dm-pct-' + d.id), sy = document.getElementById('dm-say-' + d.id), pct = Math.round(d.battery * 100);
    if (bar) { bar.style.width = pct + '%'; bar.style.background = pct < 30 ? '#b00020' : pct < 60 ? '#c77d00' : '#1b7a34'; }
    if (pc) pc.textContent = pct + '%';
    const t = P.f.say(d.id, en); if (sy && sy.textContent !== t) sy.textContent = t;
    const rl = document.getElementById('dm-r-' + d.id);
    if (rl) { let pts = ''; if (d.mission && d.phase !== 'pad') { const arr = [[d.x, d.z]]; if (d.phase === 'fly' || d.phase === 'survey') { for (let q = d.mission.i; q < d.mission.stops.length; q++) arr.push([d.mission.stops[q].x, d.mission.stops[q].z]); } arr.push([d.hx, d.hz]); pts = arr.map(a => xy(a[0], a[1]).map(v => v.toFixed(1)).join(',')).join(' '); } if (rl.getAttribute('points') !== pts) rl.setAttribute('points', pts); }
    const fc = document.getElementById('dm-f-' + d.id); if (fc) { if (d.phase === 'survey') { const p = xy(d.x, d.z); fc.setAttribute('cx', p[0].toFixed(1)); fc.setAttribute('cy', p[1].toFixed(1)); fc.style.display = ''; } else fc.style.display = 'none'; }
  });
  const pr = document.getElementById('dm-prog'), pg = P.f.progress(); if (pr) { const t = pg ? 'Island sweep (' + PURPOSE_NAME[pg.purpose].toLowerCase() + '): ' + pg.left + ' of ' + pg.total + ' spots to fly.' : ''; if (pr.textContent !== t) pr.textContent = t; pr.style.display = t ? '' : 'none'; }
  const cv = document.getElementById('dm-cov'), cvg = P.f.coverage(); if (cv) { const t = 'Surveyed: ' + cvg.any + ' of ' + cvg.cells + ' squares.' + (cvg.far ? ' ' + cvg.far + ' are too far.' : ''); if (cv.textContent !== t) cv.textContent = t; }
  const sy = document.getElementById('dm-say'); if (sy) { const sl = sayLine(); if (sy.textContent !== sl[0]) sy.textContent = sl[0]; }
}

/* ---------------------------------------------------------------- the goal chip ---------------------------------------------------------------- */
function goalHook(s, x) {
  if (!P.ready || !x || x.stage !== 'done') return null;
  routesNow(); const cov = P.f.coverage(), out = P.f.drones().filter(d => d.phase !== 'pad').length;
  return D.nextGoal({ stage: x.stage, dark: env().dark, out, known: cov.any, found: P.routes.filter(r => r.steps <= 12).length, jobs: P.ledger.paths().length, more: cov.routes < P.at.n * P.at.n - cov.far });
}
root.LI_MENU.hooks = Object.assign(root.LI_MENU.hooks || {}, { tabLabel: () => 'MAP', mapView, goal: goalHook });

/* ---------------------------------------------------------------- CSS ---------------------------------------------------------------- */
const CSS = `
#gd .gd-card.mn-card.dm-wide{max-height:calc(100vh - 266px)}
@media (orientation:landscape) and (min-width:900px){#gd .gd-card.mn-card.dm-wide{left:396px;top:90px;width:calc(100vw - 500px);max-width:1000px;max-height:calc(100vh - 200px)}}
#gd .dm-root .mn-line{font-size:20px}
#gd .dm-bar2{gap:10px}
body #gd .gd-card.mn-card .dm-b{display:inline-flex;align-items:center;gap:10px;min-height:64px;font-size:22px;font-weight:800;padding:6px 16px;text-align:left}
#gd .dm-bi{flex:0 0 40px;width:40px;height:40px;display:inline-block}
#gd .dm-bi svg{display:block}
#gd .dm-bt{display:flex;flex-direction:column;line-height:1.2}
#gd .dm-sub{font-size:18px;font-weight:700;opacity:.85;letter-spacing:0}
#gd .dm-pick{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0}
body #gd .gd-card.mn-card .dm-pick .dm-b{min-height:76px;width:100%}
#gd .dm-body{display:flex;flex-direction:column;gap:10px;margin-top:8px}
@media (orientation:landscape) and (min-width:900px){#gd .dm-body{flex-direction:row-reverse;align-items:flex-start;gap:16px}#gd .dm-mapcol{flex:0 0 430px}#gd .dm-info{flex:1;min-width:0}}
#gd .dm-map{display:block;width:100%;max-width:440px;margin:6px auto;border:3px solid #5a4a30;border-radius:8px;background:#222;touch-action:manipulation}
#gd .dm-layers button{flex:1}
#gd .dm-confirm{display:flex;flex-direction:column;gap:8px;margin:6px 0}
#gd .dm-chip{font-size:18px}
#gd .dm-drone{display:flex;gap:12px;align-items:center;padding:8px 0;border-top:2px solid #d9cba8}
#gd .dm-dico{flex:0 0 52px}
#gd .dm-dtxt{flex:1;min-width:0}
#gd .dm-dname{margin:0;font-size:24px;font-weight:800}
#gd .dm-dsay{margin:2px 0;font-size:20px;font-weight:700}
#gd .dm-batt{position:relative;height:26px;border:3px solid #2b2118;border-radius:8px;background:#fff;overflow:hidden;margin:4px 0}
#gd .dm-batt i{display:block;height:100%;width:0;background:#1b7a34}
#gd .dm-batt b{position:absolute;right:8px;top:0;font-size:18px;line-height:20px;color:#1d1a14;background:#ffffffcc;padding:0 6px;border-radius:6px}
#gd .dm-fine{margin:4px 0;font-size:18px}
#gd .dm-h{margin-top:12px;font-size:22px}
#gd .dm-route{display:flex;gap:10px;align-items:center;padding:8px 0;border-top:2px solid #d9cba8;flex-wrap:wrap}
#gd .dm-rn{flex:0 0 36px;width:36px;height:36px;border-radius:50%;background:#fff;border:3px solid #d2143a;color:#d2143a;font-size:20px;font-weight:800;text-align:center;line-height:30px}
#gd .dm-rt{flex:1;min-width:150px}
#gd .dm-rname{margin:0;font-size:20px;font-weight:800}
#gd .dm-rsub{margin:0;font-size:18px}
body #gd .gd-card.mn-card .dm-build{min-height:56px;font-size:20px;font-weight:800}
#gd .dm-cell{margin:4px 0;padding:6px 10px;border:2px solid #5a4a30;border-radius:10px;background:#f4ecd6}
#gd .dm-cell .mn-line{margin:2px 0;font-size:20px}
`;
function start() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  P.loop = requestAnimationFrame(frame);
}
/* ---- hooks for the page test and the pictures: the same step, run faster (every step is the one above) ---- */
function advance(sec) { let t = 0; while (t < sec - 1e-9) { const q = Math.min(0.1, sec - t); step(q); t += q; } return P.f ? P.f.time() : 0; }
root.__drones = {
  ready: () => P.ready, f: () => P.f, advance, errs: () => P.errs.slice(), rev: () => P.rev, tris: () => P.tris, toasts: () => P.toasts,
  setEnv: e => { P.envOver = e || null; }, speed: k => { P.mul = k; }, hold: v => { P.hold = !!v; },
  state: () => ({ mode: P.mode, kind: P.kind, sel: P.sel, layer: P.layer, say: P.say, bad: P.bad }),
  places: () => P.places.slice(), routes: () => { routesNow(); return P.routes.slice(); }, ledger: () => P.ledger, pad: () => Object.assign({}, P.pad), grid: () => P.grid, truth: () => P.truth, from: () => P.from,
  mesh: id => P.meshes[id] || null, padMesh: () => P.padMesh, group: () => P.group, scene: () => P.scene,
  pos: id => { const m = P.meshes[id]; return m ? { x: m.position.x, y: m.position.y, z: m.position.z } : null; },
  tap, pick, send, buildRoute, layer: l => { P.layer = l; rerender(); }, kind: k => { P.kind = k; }, mode: m => { P.mode = m; }, sel: k => { P.sel = k; },
  goal: () => (root.LI_MENU.goal ? root.LI_MENU.goal() : null), save, render: rerender, env
};
root.LI_DRONES_PAGE = root.__drones;
start();
})(typeof window !== 'undefined' ? window : globalThis);

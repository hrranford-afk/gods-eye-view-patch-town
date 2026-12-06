/* THE PARTS LIST (Living Islands, level 1): the PURE model of the side panel. No THREE, no DOM, no Math.random, no wall clock.
   It keeps NO copy of where a piece is. The page hands it a read-only SNAPSHOT of what the crew model and the game already say (parts.js builds it every time the list is rebuilt) and it
   returns rows. A piece that is not in snap.crew.pieces cannot appear; a piece that is in it appears exactly once (check() says so).

   snap = {
     crew:  null | { pieces:[{ id, kind, x, z, place, unreach, out }], robots:[{ id, role }], teams:[{ id, front, rear }] },   the crew model's own pieces (crew/crew_model.js J)
     game:  { easy, spares:{open}, sp:{battery,track,lamp}, fault:[], robots:[], kits:{battery,solar}, orders:[{id,item,due,delays,delivered,taken}], crates:[{n,item,opened,x,z}], stock:{}, build, gh },
     boatIn: bool,                       the supply boat is at the landing now
     catalogue: { itemId: { name, kit } }, needs: { buildId: { kind: n } }, buildNames: { buildId: name }, nextBuild: buildId | null,
     kindNames: { planks: 'Planks', ... },
     pos: { spares, robot, post, landing, yard },   optional {x,z} for the key rows
     world: { centre:{x,z}, places:[{ name, x, z }] },   for the clue
     found: [ids]                        the saved list of pieces the player has seen (or a robot has reached)
   } */
(function (root) {
'use strict';
const KINDS = ['planks', 'rope', 'glass', 'metal'];
const KIND_NAMES = { planks: 'Planks', rope: 'Rope', glass: 'Glass', metal: 'Metal' };
const SEE_S = 1.0;            /* a piece must stay inside the view this long to count as found */
const SEE_RANGE = 45;         /* metres from the camera: farther than this a piece is too small to have been seen */
const HEAD_START = 3;         /* a landing within this many hours of its due time is "on the boat" */
const OPENED_SHOWN = 2;       /* the newest opened deliveries stay on the key tab; older ones go */
const AIM_OFF = 18;           /* metres short of the piece the camera is turned to for a clue */
const SIDES = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];   /* north is -z (sky_clock.js: x east, z south) */
const num = v => typeof v === 'number' && isFinite(v);
const joinAnd = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const kindName = (snap, k) => ((snap && snap.kindNames) || KIND_NAMES)[k] || cap(String(k));

/* robot names as the crew's own panel gives them: 'Hauler 1', 'Hauler 2', 'Sorter' (a number only when there is more than one of that role) */
function robotNames(crew) {
  const out = {}; if (!crew) return out; const by = {};
  for (const r of crew.robots || []) (by[r.role] = by[r.role] || []).push(r.id);
  for (const role in by) by[role].forEach((id, i) => { out[id] = cap(role) + (by[role].length > 1 ? ' ' + (i + 1) : ''); });
  return out;
}

/* what the pieces are doing, in one word each. Found only matters for a piece lying on the shore; a piece a robot has touched has been found by it. */
function reachedByRobot(p) { return p.place !== 'shore'; }
function foundSet(snap) {
  const s = new Set(snap.found || []); for (const p of (snap.crew && snap.crew.pieces) || []) if (reachedByRobot(p)) s.add(p.id); return s;
}
function pieceWord(p, found, names, crew) {
  if (!found) return { word: 'not found', detail: '' };
  const pl = p.place;
  if (pl.indexOf('hand:') === 0) return { word: 'carried', detail: 'by ' + (names[pl.slice(5)] || 'a robot') };
  if (pl.indexOf('team:') === 0) { const T = ((crew && crew.teams) || []).find(t => 'team:' + t.id === pl); const w = T ? [T.front, T.rear].filter(Boolean).map(id => names[id] || 'a robot') : []; return { word: 'carried', detail: 'by ' + (w.length ? joinAnd(w) : 'two robots') }; }
  if (pl.indexOf('intake:') === 0) return { word: 'on the pad', detail: 'waiting to be sorted' };
  if (pl.indexOf('heap:') === 0) return { word: 'on a heap', detail: '' };
  if (pl === 'used') return { word: 'in a build', detail: '' };
  if (p.out || p.unreach) return { word: 'out of reach', detail: p.unreach ? String(p.unreach) : 'the crew gave up on it for now' };
  return { word: 'found', detail: '' };
}

/* WASHED UP: groups by kind, every ledger piece once */
function washed(snap) {
  const crew = snap.crew, names = robotNames(crew), F = foundSet(snap), groups = [];
  const kinds = KINDS.slice(); for (const p of (crew && crew.pieces) || []) if (kinds.indexOf(p.kind) < 0) kinds.push(p.kind);
  let total = 0, found = 0;
  for (const k of kinds) {
    const ps = ((crew && crew.pieces) || []).filter(p => p.kind === k); if (!ps.length) continue;
    const rows = ps.map(p => { const f = F.has(p.id), w = pieceWord(p, f, names, crew); return { id: p.id, kind: k, found: f, word: w.word, detail: w.detail, x: p.x, z: p.z }; }).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    const n = rows.filter(r => r.found).length; total += rows.length; found += n;
    groups.push({ kind: k, name: kindName(snap, k), total: rows.length, found: n, text: kindName(snap, k) + ' ' + n + ' of ' + rows.length + ' found', rows });
  }
  return { groups, total, found };
}

/* the pieces to add to the saved found list now (a robot has reached them) */
function autoFound(snap) { const have = new Set(snap.found || []); return ((snap.crew && snap.crew.pieces) || []).filter(p => reachedByRobot(p) && !have.has(p.id)).map(p => p.id); }

/* KEY PARTS */
const PART_NAMES = { battery: 'battery', track: 'track set', lamp: 'lamp unit' };
function orderState(o, snap, crateOf) {
  if (o.delivered) { const opened = !!o.taken || !!(crateOf && crateOf.opened); return opened ? 'opened' : 'landed'; }
  const g = snap.game; return (snap.boatIn || o.delays > 0 || (num(o.due) && num(g.gh) && o.due - g.gh <= HEAD_START)) ? 'on the boat' : 'ordered';
}
function keyRows(snap) {
  const g = snap.game || {}, P = snap.pos || {}, cat = snap.catalogue || {}, rows = [], at = k => P[k] && num(P[k].x) ? { x: P[k].x, z: P[k].z } : null;
  if (g.easy && !(g.spares && g.spares.open)) rows.push({ id: 'spares', title: 'Spares crate', state: 'unopened', detail: 'On the dock. Batteries and parts are inside.', need: true, at: at('spares') });
  (g.fault || []).forEach((f, i) => {
    if (!f || (g.robots || [])[i]) return; const pn = PART_NAMES[f] || f, have = (g.sp || {})[f] || 0;
    rows.push({ id: 'fix' + i, title: "Stalled robot's " + pn, state: 'not fitted', detail: have > 0 ? 'You have one. Fit it.' : g.spares && g.spares.open ? 'None left. Gather or order one.' : 'One is in the spares crate.', need: true, at: at('robot') });
  });
  for (const k of ['battery', 'solar']) { const n = (g.kits || {})[k] || 0; if (n > 0) rows.push({ id: 'kit_' + k, title: ((cat[k] && cat[k].name) || k) + ' kit', state: 'in the yard', detail: n + ' to fit at the charging post.', need: true, at: at('post') || at('yard') }); }
  const orders = (g.orders || []).map((o, i) => ({ o, i })), seen = {}, list = [];
  for (const { o, i } of orders) { const c = (g.crates || []).filter(q => q.item === o.item); const j = seen[o.item] = (seen[o.item] || 0) + (o.delivered ? 1 : 0); const crate = o.delivered ? c[j - 1] : null; list.push({ o, i, crate, state: orderState(o, snap, crate) }); }
  let opened = 0;
  for (const e of list.slice().reverse()) {
    if (e.state === 'opened' && ++opened > OPENED_SHOWN) continue;
    const nm = (cat[e.o.item] && cat[e.o.item].name) || e.o.item, ca = e.crate && num(e.crate.x) ? { x: e.crate.x, z: e.crate.z } : null;
    rows.push({ id: 'order_' + e.o.id + '_' + e.i, title: nm, state: e.state, detail: e.state === 'ordered' ? 'Ordered. The boat has not left yet.' : e.state === 'on the boat' ? 'On the boat, coming in.' : e.state === 'landed' ? 'Landed at the jetty. Tap the crate to open it.' : 'Opened.', need: e.state === 'landed', at: ca || at('landing') });
  }
  if (!g.build && snap.nextBuild && snap.needs && snap.needs[snap.nextBuild]) {
    const nd = snap.needs[snap.nextBuild], name = (snap.buildNames || {})[snap.nextBuild] || snap.nextBuild, st = g.stock || {};
    const short = Object.keys(nd).filter(k => (st[k] || 0) < nd[k]).map(k => (nd[k] - (st[k] || 0)) + ' more ' + kindName(snap, k).toLowerCase());
    rows.push(short.length ? { id: 'build_' + snap.nextBuild, title: name + ' needs ' + joinAnd(short), state: 'short', detail: 'The crew brings these from the shore.', need: true, at: at('yard') }
      : { id: 'build_' + snap.nextBuild, title: name + ': the stock is ready', state: 'ready', detail: 'Open the build menu.', need: false, at: at('yard') });
  }
  return rows;
}

function build(snap) {
  const key = keyRows(snap), w = washed(snap);
  return { key, washed: w, keyWaiting: key.filter(r => r.need).length };
}

/* every piece of the crew's list appears once, nothing else does; the kind counts add up */
function check(snap, out) {
  const bad = [], ids = ((snap.crew && snap.crew.pieces) || []).map(p => p.id), seen = {}, o = out || build(snap);
  for (const g of o.washed.groups) for (const r of g.rows) { seen[r.id] = (seen[r.id] || 0) + 1; if (ids.indexOf(r.id) < 0) bad.push(r.id + ' is not in the ledger'); }
  for (const id of ids) if (seen[id] !== 1) bad.push(id + ' appears ' + (seen[id] || 0) + ' times');
  if (o.washed.total !== ids.length) bad.push('total ' + o.washed.total + ' is not ' + ids.length);
  if (o.washed.groups.reduce((n, g) => n + g.total, 0) !== ids.length) bad.push('the kinds do not add up');
  return bad;
}

/* FOUND by looking: one piece at a time. rec is {t0} (when it first stood inside the view without a break), now is seconds. Cheap: the page calls it for a few pieces a frame. */
function seeStep(rec, visible, now, needS) {
  if (!visible) return { rec: { t0: null }, found: false };
  const t0 = rec && num(rec.t0) ? rec.t0 : now; return { rec: { t0 }, found: now - t0 >= (needS === undefined ? SEE_S : needS) };
}
/* which pieces to test this frame: n of the unfound, round robin. Returns { ids, cursor }. */
function pickBatch(unfoundIds, cursor, n) {
  const L = unfoundIds.length; if (!L) return { ids: [], cursor: 0 }; const out = []; let c = cursor % L;
  for (let i = 0; i < Math.min(n, L); i++) { out.push(unfoundIds[c]); c = (c + 1) % L; } return { ids: out, cursor: c };
}

/* CLUES: the side of the island (eight winds) and the nearest named place; never coordinates */
function sideOf(x, z, centre) {
  const dx = x - centre.x, north = -(z - centre.z); if (Math.hypot(dx, north) < 6) return 'middle';
  const ang = (Math.atan2(dx, north) * 180 / Math.PI + 360) % 360; return SIDES[Math.round(ang / 45) % 8];
}
function nearestPlace(x, z, places, range) {
  let best = null, bd = 1e9; for (const p of places || []) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
  return best && bd <= (range || 45) ? best : null;
}
function clue(piece, world) {
  const w = world || { centre: { x: 0, z: 0 }, places: [] }, side = sideOf(piece.x, piece.z, w.centre), pl = nearestPlace(piece.x, piece.z, w.places);
  return (side === 'middle' ? 'In the middle of the island' : 'On the ' + side + ' side of the island') + (pl ? ', near ' + pl.name : '') + '.';
}
/* where to turn the camera for a clue: off - metres short of the piece on the line from where the camera looks now, so the piece is not at the centre of the picture, and the heading faces it */
function aimToward(piece, from, world, off) {
  const o = off === undefined ? AIM_OFF : off; let ux = piece.x - from.x, uz = piece.z - from.z, d = Math.hypot(ux, uz);
  if (d < o + 4) { const c = (world && world.centre) || { x: 0, z: 0 }; ux = piece.x - c.x; uz = piece.z - c.z; d = Math.hypot(ux, uz); }
  if (d < 1e-6) { ux = 0; uz = -1; d = 1; } ux /= d; uz /= d;
  return { x: piece.x - ux * o, z: piece.z - uz * o, theta: Math.atan2(-ux, -uz) };
}

const API = { KINDS, KIND_NAMES, SEE_S, SEE_RANGE, AIM_OFF, robotNames, washed, keyRows, build, check, autoFound, foundSet, seeStep, pickBatch, sideOf, nearestPlace, clue, aimToward, pieceWord };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
root.LI_PARTS_MODEL = API;
})(typeof window !== 'undefined' ? window : globalThis);

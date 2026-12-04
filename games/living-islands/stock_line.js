/* WHERE IT WENT (stock_line.js, window.LI_STOCKLINE). Pure, no THREE, no DOM, no Math.random, no clock except the one passed in.
   The house rule is "every piece accounted for, no magic": every change of the player's stock of planks, rope, glass or metal is told in one short plain line.
   The line is built from the REAL event that changed the stock: { kind, delta, cause, who, where }. It is never worked out from a difference in totals.
   An event with a cause nobody knows still gets a line ("unaccounted") and a console warning: silence would be the magic.
   Runs in node (tests/stock-line-test.js) and on the page (gift_day.js, only on level one or with &ledgerline=1). */
(function (root) {
'use strict';
const KINDS = ['planks', 'rope', 'glass', 'metal'];
const ONE = { planks: 'plank', rope: 'rope', glass: 'glass', metal: 'metal' }, MANY = { planks: 'planks', rope: 'rope', glass: 'glass', metal: 'metal' };   /* rope, glass and metal are not counted in the plural */
const HEAP = { planks: 'plank heap', rope: 'rope heap', glass: 'glass heap', metal: 'metal heap' };
const noun = (kind, n) => (n === 1 ? ONE[kind] : MANY[kind]) || String(kind);
const who = w => (w ? String(w) : 'a robot');
const at = (w, d) => (w ? String(w) : d);
/* cause -> the end of the line, after "+3 planks: ". Each is a function of the event. A cause with delta > 0 says where it came from, one with delta < 0 where it went. */
const CAUSES = {
  robot_heap:   e => who(e.who) + ' stacked it on the ' + (HEAP[e.kind] || 'heap'),
  robot_trip:   e => who(e.who) + ' brought a load from the shore',
  robot_lift:   e => who(e.who) + ' took it from the ' + (HEAP[e.kind] || 'heap') + ' to ' + at(e.where, 'the build'),
  robot_return: e => who(e.who) + ' put it back on the ' + (HEAP[e.kind] || 'heap'),
  hand_pile:    e => 'you gathered it by hand from the shore pile',
  hand_heap:    e => 'you took it from a heap by hand',
  hulk:         e => 'you stripped it from the old hulk',
  find_pool:    e => 'you found it in the rock pool',
  spares:       e => 'from the spares crate',
  crate:        e => 'from the first crate, on the dock',
  boards:       e => 'the dry boards from the tender',
  boat_cache:   e => 'the boat brought it back from the shore trip',
  boat_unload:  e => 'unloaded from your boat into the yard',
  boat_load:    e => 'loaded onto your boat',
  bench:        e => 'the marked plank went to the yard bench',
  build:        e => 'used on ' + at(e.where, 'the build'),
  custody_take: e => 'taken from the yard bay for the marked plank',
  custody_back: e => 'the marked plank came back to the yard bay',
  boat_dock:    e => 'a plank lifted from the boat to the dock',
  storm_haul:   e => 'you gathered it from a heap the sea left'
};
const KNOWN = Object.keys(CAUSES);
const UNACCOUNTED = 'unaccounted';
/* the signed count: "+1 plank", "-4 planks" (a plain minus sign so it is one character and reads the same everywhere) */
const signed = (kind, d) => (d > 0 ? '+' : '-') + Math.abs(d) + ' ' + noun(kind, Math.abs(d));
/* the one line for one event. Returns { text, known, kind, delta }. text is always a non-empty string. The warning goes to opts.warn (default console.warn) so a test can listen. */
function lineFor(ev, opts) {
  const o = opts || {}, warn = o.warn === undefined ? (typeof console !== 'undefined' ? m => console.warn(m) : null) : o.warn;
  const e = ev && typeof ev === 'object' ? ev : {}, kind = KINDS.indexOf(e.kind) >= 0 ? e.kind : null, delta = Math.round(+e.delta), good = kind !== null && isFinite(delta) && delta !== 0;
  if (!good) { const m = 'stock-line: an event with no usable kind or delta (' + JSON.stringify(e) + ')'; if (warn) warn(m); return { text: UNACCOUNTED + ': a stock change with no kind or count', known: false, kind, delta: good ? delta : 0 }; }
  const f = CAUSES[e.cause];
  if (typeof f !== 'function') { const m = 'stock-line: ' + UNACCOUNTED + ' ' + signed(kind, delta) + ', cause "' + String(e.cause) + '" is not one anyone knows'; if (warn) warn(m); return { text: signed(kind, delta) + ': ' + UNACCOUNTED + ' (cause ' + (e.cause ? '"' + String(e.cause) + '"' : 'not given') + ')', known: false, kind, delta }; }
  return { text: signed(kind, delta) + ': ' + f(Object.assign({}, e, { kind })), known: true, kind, delta };
}
/* collapse repeats: events of the same kind and cause and who and where, inside windowMs of the first of them, make one line "+3 planks: ...". q = [{ev, t}] waiting.
   add(q, ev, t, windowMs) puts an event in (summing into a group that is still open) and returns the queue; due(q, t, windowMs) takes the groups whose window has ended. Pure: the queue is copied. */
const keyOf = e => [e.kind, e.cause, e.who || '', e.where || '', e.delta > 0 ? '+' : '-'].join('|');
function add(q, ev, t, windowMs) {
  const w = windowMs === undefined ? 2000 : windowMs, out = q.map(x => Object.assign({}, x, { ev: Object.assign({}, x.ev) })), k = keyOf(ev), g = out.find(x => keyOf(x.ev) === k && t - x.t <= w);
  if (g) g.ev.delta += ev.delta; else out.push({ ev: Object.assign({}, ev), t });
  return out;
}
function due(q, t, windowMs) {
  const w = windowMs === undefined ? 2000 : windowMs, ready = [], rest = [];
  q.forEach(x => (t - x.t >= w ? ready : rest).push(x));
  return { ready: ready.map(x => x.ev), rest };
}
/* ONE line for every kind that arrives from the same cause, by the same robot, at the same place, inside the window: "+3 planks, +2 rope, +1 glass, +3 metal: from the spares crate".
   A cause whose words name the kind (a heap, a lift) keeps one line per kind. groupKey says which events share a line; groupLine builds the line from { deltas:{kind:n}, cause, who, where }. */
const KIND_BOUND = { robot_heap: 1, robot_lift: 1, robot_return: 1 };
const groupKey = e => [KIND_BOUND[e.cause] ? e.kind : '', e.cause, e.who || '', e.where || '', e.delta > 0 ? '+' : '-'].join('|');
function groupLine(g, opts) {
  const o = opts || {}, warn = o.warn === undefined ? (typeof console !== 'undefined' ? m => console.warn(m) : null) : o.warn, d = (g && g.deltas) || {}, kinds = KINDS.filter(k => Math.round(+d[k]) && isFinite(+d[k]));
  if (!kinds.length) { if (warn) warn('stock-line: a group with no usable kind or delta'); return { text: UNACCOUNTED + ': a stock change with no kind or count', known: false, deltas: {} }; }
  const parts = kinds.map(k => signed(k, Math.round(d[k]))).join(', '), f = CAUSES[g.cause], deltas = {}; kinds.forEach(k => { deltas[k] = Math.round(d[k]); });
  if (typeof f !== 'function') { if (warn) warn('stock-line: ' + UNACCOUNTED + ' ' + parts + ', cause "' + String(g.cause) + '" is not one anyone knows'); return { text: parts + ': ' + UNACCOUNTED + ' (cause ' + (g.cause ? '"' + String(g.cause) + '"' : 'not given') + ')', known: false, deltas }; }
  return { text: parts + ': ' + f({ cause: g.cause, who: g.who, where: g.where, kind: kinds[0], delta: deltas[kinds[0]] }), known: true, deltas };
}
const API = { KINDS, KNOWN, UNACCOUNTED, CAUSES, lineFor, signed, add, due, keyOf, groupKey, groupLine };
root.LI_STOCKLINE = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);

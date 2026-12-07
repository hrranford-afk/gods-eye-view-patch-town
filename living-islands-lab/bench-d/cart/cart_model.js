/* THE LOG CART, ledger. Pure rules: no page, no THREE, no clock of its own.
   The long timber (3 m, too long for one robot) is not carried between two robots. One END at a time is lifted by a tool onto a small cart, the load is strapped, one robot tows.
   The cart is a real thing with places: two wheels on one axle, a REAR and a FRONT bunk (cradle) each with a left and a right side stake, a drawbar with a hitch eye, a jack leg, two straps, two safety chains.
   Along the cart everything is measured in metres from the AXLE, forward (toward the hitch) positive.
   A timber has two ENDS (a, b). At every moment each end is held by exactly one of: the ground, a bunk, a heap's bearers, or a CLOSED tool that has passed its test lift. There is no other state.
   One end's steps:   close (jaws fully round, measured)  ->  testLift (small rise, held, no slip)  ->  lift  ->  setOn (ground / bunk / bearers, measured)  ->  open.
   Every step is asked with a WITNESS: numbers measured by the caller that moment. A refused step throws 'cart refused: ...' with err.refused = true and err.code (the names are in REFUSALS)
   and changes nothing. A granted step is written to the log.
   Beginner faults are real states, not refusals: a timber can be SET lopsided or too far back (it does rest there). The cart then refuses the strap or the journey, by name, until it is re-seated. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.LI_CART_MODEL = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
'use strict';

const C = {
  REAR: -.55, FRONT: .95,          /* m from the axle: the two bunks */
  HITCH: 1.95,                     /* m from the axle: the hitch eye on the drawbar */
  BUNK_HALF: .34,                  /* m: half the clear width between the side stakes */
  BUNK_H: .52,                     /* m: bunk top above the ground with no load */
  STAKE_H: .3,                     /* m: stake height above the bunk */
  CAP: 2,                          /* timbers side by side: one layer, never above the stakes */
  OVERHANG_MIN: .15,               /* m: a timber must pass each bunk by at least this */
  CONTACT: .006,                   /* m: jaw to timber gap that counts as touching */
  WRAP: .9,                        /* share of the timber's girth the jaws must go round */
  TEST_MIN: .01, TEST_MAX: .05,    /* m: the test lift is a small rise */
  TEST_HOLD: .6,                   /* s: held still that long */
  SLIP: .005,                      /* m: the timber may not move in the jaws */
  CLEAR: .08,                      /* m: an end must be this far above what it will be set on before it is swung over */
  SEAT: .01,                       /* m: underside to support gap that counts as resting */
  SKEW: .05,                       /* m: the two ends of a timber may differ sideways by this on the bunks */
  STRAP_MIN: 150,                  /* N: strap tension that counts as tight */
  HITCH_GAP: .01,                  /* m: coupler to hitch eye */
  TONGUE_MIN: .04, TONGUE_MAX: .2, /* share of the load's weight on the drawbar: under = tail heavy, over = nose heavy */
  V_EMPTY: .9, V_LOADED: .5,       /* m/s */
  ACC: .3,                         /* m/s2: a slow start and a slow stop */
  STILL: .01,                      /* m/s that counts as standing */
  SLOPE_MAX: 2,                    /* degrees: bearers lie level */
  SPRING: .0016,                   /* m of dip per kg on the bunks (for the view: the cart sinks on its wheels) */
  G: 9.81
};
const BUNKS = ['rear', 'front'], STAKES = ['rear:L', 'rear:R', 'front:L', 'front:R'], ENDS = ['a', 'b'];
const REFUSALS = {
  unknown: 'no such thing',
  duplicate: 'already known',
  bad_witness: 'the measurement is missing',
  hands_full: 'the robot already has a tool closed on something',
  end_taken: 'that end is already in a tool',
  not_at_end: 'the tool is not on the timber',
  not_round: 'the jaws are not fully round the timber',
  not_still: 'the robot is still moving',
  too_heavy: 'the end is too heavy for this robot',
  not_closed: 'no tool is closed on a timber',
  no_test_lift: 'no test lift has passed',
  test_too_big: 'a test lift is a small rise',
  test_too_short: 'the test lift was not held',
  slipped: 'the timber slipped in the jaws',
  already_tested: 'the test lift is already done',
  other_end_loose: 'the other end is not resting on anything',
  not_lifted: 'the end is not lifted',
  not_clear: 'the end is not high enough to clear',
  not_seated: 'the end is not resting on it',
  would_drop: 'the end is in the air: the tool stays closed',
  cart_moving: 'the cart is moving',
  cart_loose: 'the cart is not steady: jack down or hitched first',
  stake_in_way: 'the side stake is in the way',
  bunk_full: 'the bunks are full: never load above the stakes',
  same_bunk: 'both ends cannot sit on one bunk',
  too_short_span: 'the timber does not reach across both bunks',
  no_bearers: 'no bearers are laid there',
  bearers_bad: 'bearers must be two or more and level',
  lopsided: 'lopsided on the bunks: re-seat it',
  no_load: 'there is no timber on both bunks',
  half_loaded: 'a timber is only half on the cart',
  tool_on_load: 'a tool is still closed on the load',
  stakes_out: 'a side stake is out',
  strap_off: 'a strap is forgotten',
  strap_loose: 'the strap is not tight over the timber',
  strapped: 'the load is strapped',
  not_latched: 'the hitch is not latched',
  not_pinned: 'the hitch pin is not in',
  pinned: 'the hitch pin is still in',
  jack_down: 'the jack leg is down',
  jack_up: 'the jack leg is up: the drawbar would drop',
  no_hitch: 'the coupler is not on the hitch eye',
  chain_off: 'a safety chain is not hooked on',
  chains_uncrossed: 'the safety chains must cross under the drawbar',
  chained: 'a safety chain is still hooked on',
  cannot_tow: 'this robot has no tow hitch',
  tail_heavy: 'tail heavy: the load is too far back',
  nose_heavy: 'nose heavy: the load is too far forward',
  too_fast: 'too fast',
  too_hard: 'too hard a start or stop',
  not_moving: 'the cart is not on a journey',
  not_stopped: 'the cart has not stopped',
  state: 'not possible now'
};
const num = v => typeof v === 'number' && isFinite(v);
function refuse(code, detail) { const e = new Error('cart refused: ' + (REFUSALS[code] || code) + (detail ? ' (' + detail + ')' : '')); e.refused = true; e.code = code; throw e; }
function need(cond, code, detail) { if (!cond) refuse(code, detail); }
function say(L, type, who, what, cause, t) { L.n++; const e = { n: L.n, t: num(t) ? +t.toFixed(3) : null, type, who: who || null, what: what || null, cause }; L.log.push(e); return e; }

function create() {
  const stakes = {}; STAKES.forEach(s => { stakes[s] = true; });
  return { n: 0, log: [], robots: {}, timbers: {}, order: [], heaps: {},
    cart: { moving: false, v: 0, dist: 0, trips: 0, stakes, straps: [false, false], chains: [false, false], latched: null, pinned: false, jack: 'down' } };
}
function addRobot(L, o) {
  need(o && typeof o.id === 'string', 'bad_witness', 'robot id'); need(!L.robots[o.id], 'duplicate', o.id); need(num(o.endMax) && o.endMax > 0, 'bad_witness', 'endMax');
  L.robots[o.id] = { id: o.id, tool: String(o.tool || 'grapple'), endMax: o.endMax, tow: o.tow === true, grip: null }; return L.robots[o.id];
}
function addTimber(L, o) {
  need(o && typeof o.id === 'string', 'bad_witness', 'timber id'); need(!L.timbers[o.id], 'duplicate', o.id);
  need(num(o.len) && o.len > 0 && num(o.mass) && o.mass > 0 && num(o.wid) && o.wid > 0, 'bad_witness', 'len, wid, mass');
  const end = () => ({ rest: 'ground', tool: null, tested: false, lifted: false, raised: false, lat: 0 });
  L.timbers[o.id] = { id: o.id, len: o.len, wid: o.wid, mass: o.mass, ends: { a: end(), b: end() }, along: null }; L.order.push(o.id);
  say(L, 'timber', null, o.id, o.id + ' lies on the shore', o.t); return L.timbers[o.id];
}
function addHeap(L, o) { need(o && typeof o.id === 'string', 'bad_witness', 'heap id'); need(!L.heaps[o.id], 'duplicate', o.id); L.heaps[o.id] = { id: o.id, bearers: 0 }; return L.heaps[o.id]; }
/* bearers first: two or more, level */
function layBearers(L, hid, w, t) {
  const h = L.heaps[hid]; need(h, 'unknown', hid); need(w && num(w.n) && num(w.slope), 'bad_witness');
  need(w.n >= 2 && Math.abs(w.slope) <= C.SLOPE_MAX, 'bearers_bad', w.n + ' bearers, slope ' + w.slope);
  h.bearers = w.n; say(L, 'bearers', null, hid, w.n + ' bearers laid level at ' + hid, t); return true;
}

/* ---- reading ---- */
const bunkOf = rest => typeof rest === 'string' && rest.indexOf('bunk:') === 0 ? rest.slice(5) : null;
const heapOf = rest => typeof rest === 'string' && rest.indexOf('bearer:') === 0 ? rest.slice(7) : null;
const other = e => e === 'a' ? 'b' : 'a';
/* what holds this end right now, or null (which the audit calls a fault) */
function supportOf(L, tb, e) { const E = tb.ends[e]; if (E.lifted) return E.tool && L.robots[E.tool] && L.robots[E.tool].grip && L.robots[E.tool].grip.timber === tb.id && L.robots[E.tool].grip.end === e ? 'tool:' + E.tool : null; return E.rest || null; }
/* the one place a timber is in: shore, loading, cart, unloading, heap:<id> */
function placeOf(L, tb) {
  const A = tb.ends.a, B = tb.ends.b, ba = !A.lifted && bunkOf(A.rest), bb = !B.lifted && bunkOf(B.rest), ha = !A.lifted && heapOf(A.rest), hb = !B.lifted && heapOf(B.rest);
  if (ba && bb) return 'cart'; if (ha && hb && ha === hb) return 'heap:' + ha;
  if (!A.lifted && !B.lifted && A.rest === 'ground' && B.rest === 'ground') return tb.carried ? 'down' : 'shore';
  return tb.carried ? 'unloading' : 'loading';
}
const onCart = L => L.order.map(id => L.timbers[id]).filter(tb => placeOf(L, tb) === 'cart');
const touchingCart = L => L.order.map(id => L.timbers[id]).filter(tb => ENDS.some(e => !tb.ends[e].lifted && bunkOf(tb.ends[e].rest)));
/* weight on the bunks, where its centre is, the share on the drawbar, how far the cart sinks */
function loadOf(L) {
  let mass = 0, mom = 0, n = 0;
  for (const tb of touchingCart(L)) { if (placeOf(L, tb) === 'cart') { mass += tb.mass; mom += tb.mass * tb.along; n++; } else { const e = ENDS.find(q => !tb.ends[q].lifted && bunkOf(tb.ends[q].rest)); mass += tb.mass / 2; mom += tb.mass / 2 * C[bunkOf(tb.ends[e].rest).toUpperCase()]; } }
  const centre = mass ? mom / mass : 0;
  return { n, mass, centre, tongue: mass ? centre / C.HITCH : 0, dip: mass * C.SPRING };
}
function lopsided(L) {
  const out = [], on = onCart(L);
  for (const tb of on) { const a = tb.ends.a.lat, b = tb.ends.b.lat; if (Math.abs(a - b) > C.SKEW || Math.max(Math.abs(a), Math.abs(b)) + tb.wid / 2 > C.BUNK_HALF + 1e-9) out.push(tb.id); }
  for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) for (const bk of BUNKS) {
    const la = ENDS.map(e => on[i].ends[e]).find(E => bunkOf(E.rest) === bk).lat, lb = ENDS.map(e => on[j].ends[e]).find(E => bunkOf(E.rest) === bk).lat;
    if (Math.abs(la - lb) < (on[i].wid + on[j].wid) / 2 - 1e-9) { if (out.indexOf(on[j].id) < 0) out.push(on[j].id); }
  }
  return out;
}
const steady = L => L.cart.jack === 'down' || !!L.cart.latched;
const speedCap = L => touchingCart(L).length ? C.V_LOADED : C.V_EMPTY;
function counts(L) {
  const c = { total: L.order.length, shore: 0, loading: 0, cart: 0, unloading: 0, down: 0, heap: 0, heaps: {} };
  for (const id of L.order) { const p = placeOf(L, L.timbers[id]); if (p.indexOf('heap:') === 0) { c.heap++; c.heaps[p.slice(5)] = (c.heaps[p.slice(5)] || 0) + 1; } else c[p]++; }
  return c;
}
/* every rule that must hold between steps; returns a list of faults (empty = sound) */
function audit(L) {
  const bad = [], c = counts(L), K = L.cart;
  if (c.shore + c.loading + c.cart + c.unloading + c.down + c.heap !== c.total) bad.push('the counts do not balance');
  for (const id of L.order) { const tb = L.timbers[id];
    for (const e of ENDS) { const E = tb.ends[e], s = supportOf(L, tb, e);
      if (!s) bad.push(id + ' end ' + e + ' is held by nothing');
      if (E.lifted && !E.tested) bad.push(id + ' end ' + e + ' is in the air without a test lift');
      if (E.tool) { const r = L.robots[E.tool]; if (!r || !r.grip || r.grip.timber !== id || r.grip.end !== e) bad.push(id + ' end ' + e + ' names a tool that does not hold it'); }
      if (heapOf(E.rest) && !(L.heaps[heapOf(E.rest)] && L.heaps[heapOf(E.rest)].bearers >= 2)) bad.push(id + ' end ' + e + ' rests where no bearers are'); }
    if (bunkOf(tb.ends.a.rest) && bunkOf(tb.ends.a.rest) === bunkOf(tb.ends.b.rest)) bad.push(id + ' has both ends on one bunk'); }
  for (const rid in L.robots) { const g = L.robots[rid].grip; if (g && !(L.timbers[g.timber] && L.timbers[g.timber].ends[g.end].tool === rid)) bad.push(rid + ' holds an end that does not know it'); }
  for (const bk of BUNKS) if (touchingCart(L).filter(tb => ENDS.some(e => !tb.ends[e].lifted && bunkOf(tb.ends[e].rest) === bk)).length > C.CAP) bad.push('the ' + bk + ' bunk is over full');
  if (K.pinned && !K.latched) bad.push('the pin is in an open hitch');
  if (K.chains.some(Boolean) && !K.latched) bad.push('a safety chain is hooked to nothing');
  if (K.jack === 'up' && !(K.latched && K.pinned)) bad.push('the jack is up and the drawbar is held by nothing');
  if (K.moving) { const w = whyNotGo(L); if (w) bad.push('the cart is moving but: ' + w[0]); }
  if (!K.moving && Math.abs(K.v) > C.STILL) bad.push('the cart has speed but is not on a journey');
  if (K.v > speedCap(L) + 1e-9) bad.push('the cart is over its speed');
  return bad;
}
const snapshot = L => JSON.stringify(L);

/* ---- one end in a tool ---- */
function close(L, rid, tid, e, w, t) {
  const r = L.robots[rid], tb = L.timbers[tid]; need(r, 'unknown', rid); need(tb && ENDS.includes(e), 'unknown', tid + ' ' + e); need(w && num(w.gap) && num(w.wrap), 'bad_witness');
  need(!r.grip, 'hands_full', rid); need(!tb.ends[e].tool, 'end_taken', tid + ' ' + e); need(!L.cart.moving || !bunkOf(tb.ends[e].rest), 'cart_moving');
  need(L.cart.latched !== rid, 'hands_full', rid + ' is hitched to the cart');
  need(w.still === true, 'not_still'); need(Math.abs(w.gap) <= C.CONTACT, 'not_at_end', 'gap ' + w.gap); need(w.wrap >= C.WRAP, 'not_round', 'wrap ' + w.wrap);
  need(tb.mass / 2 <= r.endMax, 'too_heavy', tb.mass / 2 + ' kg');
  need(!(bunkOf(tb.ends[e].rest) && L.cart.straps.some(Boolean)), 'strapped');
  r.grip = { timber: tid, end: e }; tb.ends[e].tool = rid; tb.ends[e].tested = false;
  say(L, 'close', rid, tid, rid + ' closes its ' + r.tool + ' round end ' + e + ' of ' + tid, t); return true;
}
function held(L, rid) { const r = L.robots[rid]; need(r, 'unknown', rid); need(r.grip, 'not_closed', rid); const tb = L.timbers[r.grip.timber]; return { r, tb, e: r.grip.end, E: tb.ends[r.grip.end], O: tb.ends[other(r.grip.end)] }; }
/* the small rise: after it the tool carries the end, the ground does not */
function testLift(L, rid, w, t) {
  const h = held(L, rid); need(w && num(w.rise) && num(w.held) && num(w.slip), 'bad_witness'); need(!h.E.tested, 'already_tested');
  need(h.O.lifted ? h.O.tested && !!h.O.tool : !!h.O.rest, 'other_end_loose');
  need(w.rise >= C.TEST_MIN, 'no_test_lift', 'rise ' + w.rise); need(w.rise <= C.TEST_MAX, 'test_too_big', 'rise ' + w.rise); need(w.held >= C.TEST_HOLD, 'test_too_short', 'held ' + w.held); need(Math.abs(w.slip) <= C.SLIP, 'slipped', 'slip ' + w.slip);
  h.E.tested = true; h.E.lifted = true; h.E.raised = false; h.E.from = h.E.rest; h.E.rest = null; if (placeOf(L, h.tb) !== 'cart') h.tb.along = null;
  say(L, 'test', rid, h.tb.id, rid + ' test lifts end ' + h.e + ' of ' + h.tb.id + ': it holds', t); return true;
}
function lift(L, rid, w, t) {
  const h = held(L, rid); need(w && num(w.rise) && num(w.slip), 'bad_witness'); need(h.E.tested && h.E.lifted, 'no_test_lift'); need(Math.abs(w.slip) <= C.SLIP, 'slipped', 'slip ' + w.slip); need(w.rise >= C.CLEAR, 'not_clear', 'rise ' + w.rise);
  const fb = bunkOf(h.E.from); if (fb) need(!L.cart.stakes[fb + ':L'] || !L.cart.stakes[fb + ':R'], 'stake_in_way', fb);
  h.E.raised = true; say(L, 'lift', rid, h.tb.id, rid + ' lifts end ' + h.e + ' of ' + h.tb.id + '; the other end stays ' + (h.O.lifted ? 'in ' + h.O.tool + "'s tool" : 'on the ' + String(h.O.rest).replace(':', ' ')), t); return true;
}
/* set the held end on: 'ground', 'bunk:rear', 'bunk:front', 'bearer:<heap>' */
function setOn(L, rid, where, w, t) {
  const h = held(L, rid), K = L.cart; need(h.E.lifted, 'not_lifted'); need(w && num(w.gap), 'bad_witness'); need(Math.abs(w.gap) <= C.SEAT, 'not_seated', 'gap ' + w.gap);
  const bk = bunkOf(where), hp = heapOf(where); let along = h.tb.along;
  if (bk) {
    need(BUNKS.includes(bk), 'unknown', where); need(h.E.raised, 'not_clear'); need(!K.moving, 'cart_moving'); need(steady(L), 'cart_loose');
    need(num(w.lat) && (w.side === 'L' || w.side === 'R'), 'bad_witness', 'lat, side'); need(!K.stakes[bk + ':' + w.side], 'stake_in_way', bk + ' ' + w.side);
    need(!(bunkOf(h.O.rest) === bk && !h.O.lifted), 'same_bunk');
    need(touchingCart(L).filter(tb => tb !== h.tb && ENDS.some(e => !tb.ends[e].lifted && bunkOf(tb.ends[e].rest) === bk)).length < C.CAP, 'bunk_full');
    if (!h.O.lifted && bunkOf(h.O.rest)) { need(num(w.along), 'bad_witness', 'along'); need(w.along - h.tb.len / 2 <= C.REAR - C.OVERHANG_MIN && w.along + h.tb.len / 2 >= C.FRONT + C.OVERHANG_MIN, 'too_short_span', 'centre at ' + w.along); along = w.along; }
  } else if (hp) { need(L.heaps[hp], 'unknown', hp); need(L.heaps[hp].bearers >= 2, 'no_bearers', hp); need(h.E.raised, 'not_clear'); }
  else need(where === 'ground', 'unknown', where);
  h.E.rest = where; h.E.lifted = false; h.E.raised = false; h.E.tested = false; h.E.lat = bk ? w.lat : 0; h.tb.along = along; delete h.E.from;
  say(L, 'set', rid, h.tb.id, rid + ' sets end ' + h.e + ' of ' + h.tb.id + ' on the ' + where.replace(':', ' '), t); return true;
}
function open(L, rid, w, t) {
  const h = held(L, rid); need(!h.E.lifted, 'would_drop'); need(w && num(w.clear), 'bad_witness');
  h.r.grip = null; h.E.tool = null; h.E.tested = false; say(L, 'open', rid, h.tb.id, rid + ' opens its ' + h.r.tool + ': end ' + h.e + ' of ' + h.tb.id + ' rests on the ' + String(h.E.rest).replace(':', ' '), t); return true;
}

/* ---- the cart's own parts ---- */
function stake(L, sid, on, t) {
  const K = L.cart; need(STAKES.includes(sid), 'unknown', sid); need(!K.moving, 'cart_moving'); need(K.stakes[sid] !== !!on, 'state', sid + ' is already ' + (on ? 'in' : 'out'));
  if (!on) need(!K.straps.some(Boolean), 'strapped');
  if (on) { const bk = sid.split(':')[0], sgn = sid.split(':')[1] === 'L' ? -1 : 1;
    for (const tb of touchingCart(L)) for (const e of ENDS) { const E = tb.ends[e]; if (!E.lifted && bunkOf(E.rest) === bk) need(sgn * E.lat + tb.wid / 2 <= C.BUNK_HALF + 1e-9, 'lopsided', tb.id + ' hangs over the ' + bk + ' bunk'); } }
  K.stakes[sid] = !!on; say(L, 'stake', null, sid, 'stake ' + sid + (on ? ' dropped in' : ' lifted out'), t); return true;
}
function strap(L, i, on, w, t) {
  const K = L.cart; need(i === 0 || i === 1, 'unknown', 'strap ' + i); need(K.straps[i] !== !!on, 'state', 'strap ' + i + ' is already ' + (on ? 'on' : 'off'));
  if (!on) { need(!K.moving, 'cart_moving', 'no unstrap while moving'); K.straps[i] = false; say(L, 'strap', null, 'strap' + i, 'strap ' + i + ' taken off', t); return true; }
  need(!K.moving, 'cart_moving'); need(onCart(L).length > 0, 'no_load'); need(touchingCart(L).length === onCart(L).length, 'half_loaded');
  need(!onCart(L).some(tb => ENDS.some(e => tb.ends[e].tool)), 'tool_on_load'); need(STAKES.every(s => K.stakes[s]), 'stakes_out'); need(!lopsided(L).length, 'lopsided', lopsided(L).join(' '));
  need(w && num(w.tension) && w.over === true && w.tension >= C.STRAP_MIN, 'strap_loose');
  K.straps[i] = true; say(L, 'strap', null, 'strap' + i, 'strap ' + i + ' thrown over and pulled tight', t); return true;
}
function latch(L, rid, on, w, t) {
  const K = L.cart, r = L.robots[rid]; need(r, 'unknown', rid); need(!K.moving, 'cart_moving');
  if (on) { need(r.tow, 'cannot_tow', rid); need(!K.latched, 'state', 'the hitch is taken'); need(!r.grip, 'hands_full', rid); need(w && num(w.gap) && Math.abs(w.gap) <= C.HITCH_GAP, 'no_hitch'); K.latched = rid; say(L, 'hitch', rid, null, rid + ' backs its coupler onto the hitch eye: latched', t); return true; }
  need(K.latched === rid, 'not_latched'); need(!K.chains.some(Boolean), 'chained'); need(!K.pinned, 'pinned'); need(K.jack === 'down', 'jack_up'); K.latched = null; say(L, 'hitch', rid, null, rid + ' unlatches', t); return true;
}
/* the two safety chains go from the drawbar to the far side of the tow bar, so they cross and would cradle the drawbar if the hitch let go */
function chain(L, i, on, w, t) {
  const K = L.cart; need(i === 0 || i === 1, 'unknown', 'chain ' + i); need(!K.moving, 'cart_moving'); need(K.chains[i] !== !!on, 'state', 'chain ' + i);
  if (on) { need(K.latched, 'not_latched'); need(w && w.crossed === true, 'chains_uncrossed'); }
  K.chains[i] = !!on; say(L, 'chain', K.latched, 'chain' + i, on ? 'safety chain ' + i + ' hooked across' : 'safety chain ' + i + ' unhooked', t); return true;
}
function pin(L, on, t) {
  const K = L.cart; need(!K.moving, 'cart_moving'); need(K.pinned !== !!on, 'state', 'pin');
  if (on) need(K.latched, 'not_latched'); else need(K.jack === 'down', 'jack_up');
  K.pinned = !!on; say(L, 'pin', K.latched, null, on ? 'safety pin in' : 'safety pin out', t); return true;
}
function jack(L, up, t) {
  const K = L.cart; need(!K.moving, 'cart_moving'); need((K.jack === 'up') !== !!up, 'state', 'jack');
  if (up) { need(K.latched, 'not_latched'); need(K.pinned, 'not_pinned'); }
  K.jack = up ? 'up' : 'down'; say(L, 'jack', null, null, up ? 'jack leg wound up' : 'jack leg wound down', t); return true;
}

/* ---- the journey ---- */
/* the first thing that forbids travel, as [words, code], or null */
function whyNotGo(L) {
  const K = L.cart, on = onCart(L), touch = touchingCart(L), q = c => [REFUSALS[c], c];
  if (!K.latched) return q('not_latched'); if (!K.pinned) return q('not_pinned'); if (!K.chains[0] || !K.chains[1]) return q('chain_off'); if (K.jack !== 'up') return q('jack_down');
  if (touch.length !== on.length) return q('half_loaded'); if (on.some(tb => ENDS.some(e => tb.ends[e].tool))) return q('tool_on_load');
  if (!STAKES.every(s => K.stakes[s])) return q('stakes_out');
  if (on.length) { if (lopsided(L).length) return q('lopsided'); if (!K.straps[0] || !K.straps[1]) return q('strap_off');
    const ld = loadOf(L); if (ld.tongue < C.TONGUE_MIN) return q('tail_heavy'); if (ld.tongue > C.TONGUE_MAX) return q('nose_heavy'); }
  return null;
}
function depart(L, t) {
  const K = L.cart; need(!K.moving, 'state', 'already on a journey'); const w = whyNotGo(L); if (w) refuse(w[1]);
  K.moving = true; K.v = 0; K.trips++; for (const tb of onCart(L)) tb.carried = true; say(L, 'depart', K.latched, null, K.latched + ' takes up the slack and leans into the pull' + (onCart(L).length ? ': ' + onCart(L).map(tb => tb.id).join(', ') + ' aboard' : ': empty'), t); return true;
}
function move(L, dt, v, t) {
  const K = L.cart; need(K.moving, 'not_moving'); need(num(dt) && dt > 0 && num(v) && v >= 0, 'bad_witness');
  need(v <= speedCap(L) + 1e-9, 'too_fast', v + ' m/s'); need(Math.abs(v - K.v) <= C.ACC * dt + 1e-9, 'too_hard', 'from ' + K.v + ' to ' + v);
  K.dist += (K.v + v) / 2 * dt; K.v = v; return true;
}
function arrive(L, t) {
  const K = L.cart; need(K.moving, 'not_moving'); need(K.v <= C.STILL, 'not_stopped', K.v + ' m/s');
  K.moving = false; K.v = 0; say(L, 'arrive', K.latched, null, 'the cart stops and settles', t); return true;
}

return { C, REFUSALS, BUNKS, STAKES, ENDS, create, addRobot, addTimber, addHeap, layBearers, close, testLift, lift, setOn, open, stake, strap, latch, chain, pin, jack, depart, move, arrive, whyNotGo,
  supportOf, placeOf, loadOf, lopsided, steady, speedCap, counts, audit, snapshot, onCart, touchingCart };
});

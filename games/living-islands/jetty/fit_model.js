/* JETTY BY FITTING, the pure model (The Gift). Owner's notes: atlas/pack_5dec/GUIDE.txt, "First playable build", "08 · Jetty by fitting", "15 · Grips".
   Drawings: atlas/pack_5dec/Drawings/08-Set-out, 08-Plank-contact, 08-Push-home, 08-Spacer-arm, 08-Bolting, 08-Unfinished.
   Pure logic: no page, no 3D, no clock, no random. Runs in node and in the browser. The page layer is ../jetty_fit.js.

   ONE robot fits ONE marked plank onto TWO bearers with TWO bolts, using a spacer blade. The steps, in order:
     set_out -> bearers -> pick -> carry -> lower -> push_home -> insert_blade -> start_A -> start_B -> withdraw_blade -> tighten_A -> tighten_B
   A step out of order is refused with a plain reason ({ ok: false, why, text }) and changes nothing.

   WHERE A PLANK IS is not kept here. It is kept in the tested custody ledger (../custody/custody.js: one id, one place), and read from it:
     yard_bay = in stock, gripper:R = held by robot R, site:jetty:dN = resting on the bearers at place dN, installed:jetty:dN = seated (both bolts tight).
   So a plank cannot be in two places, and custody moves only at the ledger's own moments: grip (transfer), release, install.
   The grip rule uses the grip ledger's numbers (../grip/grip_model.js: the grapple, contact gap). This file adds only what fitting needs: the set-out, the bearers,
   the two support contacts, the gap to the previous plank, the spacer blade, the two bolts.
   A bolt is one thing in one place: the tray, the driver, or a hole (started or tight).

   NOT MEASURED (passed to the custody ledger as true by this file, because nothing here can measure them): route clear, ground, joint limits, swept volume,
   pose continuity. The page gives the numbers it can measure on the drawn scene: grip offset, pad gaps, support gaps, plank gap, bolt height, blade clearance.
   Sizes are PROPOSALS (the guide says so): blade 14 mm, clearance when lowering 50 mm, plank 1.4 x 0.2 x 0.08 m (the grip ledger's plank). */
(function (root) {
'use strict';
const NODE = typeof module !== 'undefined' && module.exports;
const CU = NODE ? require('../custody/custody.js') : root.LivingIslands && root.LivingIslands.custody;
const GM = NODE ? require('../grip/grip_model.js') : root.LI_GRIP_MODEL;

const ORDER = ['set_out', 'bearers', 'pick', 'carry', 'lower', 'push_home', 'insert_blade', 'start_A', 'start_B', 'withdraw_blade', 'tighten_A', 'tighten_B'];
const TOOL = 'grapple';                       /* custody: a grapple may carry a plank. grip ledger: the grapple is the timber tool */
const SHAPE = GM.SHAPES.planks;               /* len 1.4, wid .2, th .08, mass 13.4 */
const C = {
  BLADE_MM: 14,                               /* PROPOSAL: thickness of the spacer blade = the gap left between planks */
  GAP_TOL_MM: 1.5,                            /* the gap counts as set when it is the blade's thickness within this */
  JAW_CLEAR_MM: 50,                           /* PROPOSAL: lower the plank at least this far from the previous one, so the jaw can open and lift clear */
  NEAR_MAX_MM: 30,                            /* pushed home = closer than this, and still open enough for the blade */
  GAUGE_MM: 1040,                             /* PROPOSAL: string line to string line = outer face to outer face of the two bearers (the gauge board's fixed width) */
  GAUGE_TOL_MM: 10,
  GRIP_OFF: CU.ANCHOR_TOL,                    /* m: the grip may be this far from the balance point (the custody ledger's anchor rule) */
  PAD_GAP: GM.C.CONTACT,                      /* m: a pad touches when its gap to the plank's edge is within this */
  REST_TOL: GM.C.REST_TOL,                    /* m: underside to bearer top when it rests */
  LIFT_CLEAR: GM.C.LIFT_CLEAR,                /* m: clear of what is under it before it is carried */
  START_MIN_MM: 15, START_MAX_MM: 60,         /* a started bolt stands this proud of its seat: in its thread, not yet down */
  FLUSH_MM: 1.5,                              /* a tight bolt is down on its seat within this */
  CAPACITY: GM.TOOLS.grapple.maxMass, BUILD: 'jetty', STOCK: 'yard_bay'
};
const no = (why, text) => ({ ok: false, why, text });
const yes = o => Object.assign({ ok: true }, o || {});
const num = v => typeof v === 'number' && isFinite(v);
const cp = o => JSON.parse(JSON.stringify(o));
const ID = /^[A-Za-z0-9_-]+$/;
const mm = v => Math.round(v) + ' mm';

/* ---------------- create ---------------- */
/* o: { robot: 'R', slots: 4, stock: [{ id, mark }], bolts: 2, previous: 'plank-prev' }. The previous plank is already fixed at place d1 with its two bolts (the start of the job). */
function create(o) {
  o = o || {}; const robot = o.robot || 'R', n = o.slots || 4, prev = o.previous || 'plank-prev', stock = o.stock || [{ id: 'plank-knot', mark: 'knot' }];
  const L = CU.createLedger(), slots = []; for (let i = 1; i <= n; i++) slots.push('d' + i);
  L.registerRobot({ robotId: robot, tool: TOOL, capacity: C.CAPACITY, cause: 'the fitting robot, with a plank grapple' });
  const sockets = {}; slots.forEach(s => { sockets[s] = 'plank'; }); L.defineBuild({ buildId: C.BUILD, stages: [{ name: 'deck', sockets }], cause: 'one deck span on two bearers' });
  const F = { v: 1, robot, slots, setOut: false, bearers: false, planks: {}, bolts: {}, driver: null, blade: { state: 'holder', at: null }, job: null, seq: 0, log: [] };
  L.addItem({ id: prev, kind: 'plank', mass: SHAPE.mass, place: 'site:' + C.BUILD + ':d1', cause: 'the previous plank, fixed before this job' });
  L.install({ itemId: prev, completionId: 'given-' + prev, witness: { fastened: true, poseOk: true, orientationOk: true, supported: true }, cause: 'given: already bolted down' });
  F.planks[prev] = { mark: 'plain', given: true, slot: 'd1', contactA: true, contactB: true, gapMm: 0, home: true, carried: false };   /* given: the edge of the deck already built; it was not fitted by this job */
  F.bolts['bolt-' + prev + '-A'] = { place: 'plank:' + prev + ':A', turn: 'tight' }; F.bolts['bolt-' + prev + '-B'] = { place: 'plank:' + prev + ':B', turn: 'tight' };
  for (const p of stock) { L.addItem({ id: p.id, kind: 'plank', mass: SHAPE.mass, place: C.STOCK, cause: 'in stock' }); F.planks[p.id] = { mark: p.mark || 'plain', slot: null, contactA: false, contactB: false, gapMm: null, home: false, carried: false }; }
  const nb = o.bolts === undefined ? 2 : o.bolts; for (let i = 1; i <= nb; i++) F.bolts['bolt-' + i] = { place: 'tray', turn: null };
  return { fit: F, ledger: L };
}

/* ---------------- reading the state ---------------- */
function where(S, id) {
  const pl = S.ledger.where(id); if (!pl) return null;
  if (pl === C.STOCK) return { state: 'stock', place: pl };
  const q = pl.split(':');
  if (q[0] === 'gripper') return { state: 'held', holder: q[1], place: pl };
  if (q[0] === 'site') return { state: 'resting', slot: q[2], place: pl };
  if (q[0] === 'installed') return { state: 'seated', slot: q[2], place: pl };
  return { state: 'elsewhere', place: pl };
}
/* in how many places is this plank recorded? Always exactly 1 for a known plank (the ledger has one place per id); 0 for an unknown one. */
function count(S, id) { return S.ledger.items().filter(it => it.id === id).length; }
const stockList = S => S.ledger.items().filter(it => it.kind === 'plank' && it.place === C.STOCK).map(it => it.id);
const nextPlank = S => stockList(S)[0] || null;
const slotOf = (S, slot) => { for (const id in S.fit.planks) if (S.fit.planks[id].slot === slot) return id; return null; };
const openSlots = S => S.fit.slots.filter(s => !slotOf(S, s));
const nextSlot = S => openSlots(S)[0] || null;
const boltIn = (S, id, end) => { for (const b in S.fit.bolts) if (S.fit.bolts[b].place === 'plank:' + id + ':' + end) return Object.assign({ id: b }, S.fit.bolts[b]); return null; };
const boltState = (S, id, end) => { const b = boltIn(S, id, end); if (b) return b.turn; const d = S.fit.driver; return d && S.fit.driverFor === id + ':' + end ? 'driver' : 'tray'; };
const trayBolts = S => Object.keys(S.fit.bolts).filter(b => S.fit.bolts[b].place === 'tray');
/* the plank being fitted now: held, or resting and not yet seated */
function current(S) { for (const id in S.fit.planks) { const w = where(S, id); if (w.state === 'held' || w.state === 'resting') return id; } return null; }
/* walkable only when it is seated: both bolts tight, recorded as installed in the ledger */
function traversable(S, id) { const w = where(S, id); return !!w && w.state === 'seated' && boltState(S, id, 'A') === 'tight' && boltState(S, id, 'B') === 'tight'; }
/* the fitting steps still to do for a plank (or, with no plank named, for the one in hand; with none in hand, for the next in stock) */
function remaining(S, id) {
  const F = S.fit; id = id || current(S) || nextPlank(S); const out = [];
  if (!F.setOut) out.push('set_out'); if (!F.bearers) out.push('bearers'); if (!id || !F.planks[id]) return out;
  const p = F.planks[id], w = where(S, id).state, a = boltState(S, id, 'A'), b = boltState(S, id, 'B'), rested = w === 'resting' || w === 'seated', hole = t => t === 'started' || t === 'tight';
  if (w === 'stock') out.push('pick'); if (w === 'stock' || (w === 'held' && !p.carried)) out.push('carry'); if (!rested) out.push('lower');
  if (!p.home) out.push('push_home'); if (w !== 'seated' && !hole(a) && !hole(b) && !(F.blade.state === 'inserted' && F.blade.at === id)) out.push('insert_blade');
  if (!hole(a)) out.push('start_A'); if (!hole(b)) out.push('start_B');
  if (w !== 'seated' && !(F.blade.state === 'withdrawn' && hole(a) && hole(b))) out.push('withdraw_blade');
  if (a !== 'tight') out.push('tighten_A'); if (b !== 'tight') out.push('tighten_B');
  return out;
}
/* the whole job: every place decked and walkable */
function finished(S) { return S.fit.slots.every(s => { const id = slotOf(S, s); return id && traversable(S, id); }); }
/* what is left undone, in plain words (the unfinished ending: exposed bearer ends) */
function unfinished(S) {
  const open = openSlots(S), stock = stockList(S).length;
  return { open, exposed: open.length > 0, stock, text: open.length === 0 ? 'Every place has its plank.' : open.length + (open.length === 1 ? ' place has' : ' places have') + ' no plank: the bearer ends stay bare.' + (stock === 0 ? ' There are no planks left in stock. The job stops here, unfinished.' : '') };
}
const BOLT_WORD = { tray: 'in the tray', driver: 'in the driver', started: 'started', tight: 'tight' };
/* one line for the screen: where the plank is, the blade, the bolts */
function line(S, id) {
  const F = S.fit; id = id || current(S) || Object.keys(F.planks).filter(k => F.planks[k].mark !== 'plain')[0] || nextPlank(S); if (!id) return 'No plank.';
  const w = where(S, id), p = F.planks[id], pl = w.state === 'stock' ? 'in stock' : w.state === 'held' ? 'held in the claw' : w.state === 'resting' ? 'resting on both bearers' + (p.gapMm !== null ? ', gap ' + mm(p.gapMm) : '') : 'seated, gap ' + mm(p.gapMm) + ', safe to walk on';
  return 'Plank: ' + pl + '. Blade: ' + (F.blade.state === 'holder' ? 'in its holder' : F.blade.state === 'inserted' ? 'in the gap' : 'withdrawn') + '. Bolts: A ' + BOLT_WORD[boltState(S, id, 'A')] + ', B ' + BOLT_WORD[boltState(S, id, 'B')] + '.';
}

/* ---------------- steps ---------------- */
const said = (S, step, id, extra) => { S.fit.seq++; S.fit.log.push(Object.assign({ n: S.fit.seq, step, plank: id || null }, extra || {})); };
/* run ledger calls so that a refusal half-way leaves the ledger as it was */
function atomic(S, why, f) { const before = S.ledger.snapshot(); try { f(S.ledger); return null; } catch (e) { S.ledger = CU.restoreLedger(before); return no(why, String(e && e.message || e)); } }
const heldBy = S => { for (const id in S.fit.planks) { const w = where(S, id); if (w.state === 'held') return id; } return null; };
const resting = S => { for (const id in S.fit.planks) if (where(S, id).state === 'resting') return id; return null; };
const jobOpen = S => !!S.fit.job;

/* stakes and string: four stakes, two taut strings, the gauge board's width between them */
function setOut(S, w) {
  const F = S.fit; if (F.setOut) return no('already_set_out', 'The lines are already set out.');
  if (!w || w.stakes !== 4) return no('stakes_missing', 'Four stakes are needed: two at each end.');
  if (w.strings !== 2 || w.taut !== true) return no('string_slack', 'Both strings must be tied and pulled tight.');
  if (!num(w.gaugeMm) || Math.abs(w.gaugeMm - C.GAUGE_MM) > C.GAUGE_TOL_MM) return no('wrong_gauge', 'The two lines must be ' + mm(C.GAUGE_MM) + ' apart: they are ' + (num(w && w.gaugeMm) ? mm(w.gaugeMm) : 'not measured') + '.');
  F.setOut = true; said(S, 'set_out'); return yes();
}
/* the two bearers are seated on their piles, on the lines */
function seatBearers(S, w) {
  const F = S.fit; if (!F.setOut) return no('not_set_out', 'Set out the lines first: stakes and string. No pile or bearer goes in before that.');
  if (F.bearers) return no('bearers_present', 'Both bearers are already in place.');
  if (!w || w.bearers !== 2 || w.onPiles !== true) return no('bearers_missing', 'Two bearers are needed, each resting on its piles.');
  if (!num(w.offLineMm) || w.offLineMm > C.GAUGE_TOL_MM) return no('off_line', 'A bearer is off its string line.');
  F.bearers = true; said(S, 'bearers'); return yes();
}
/* grip: pad faces pinch the two long edges near the balance point. Custody passes to the robot only if the grip is good. */
function pick(S, id, w) {
  const F = S.fit; if (!F.bearers) return no('no_bearers', F.setOut ? 'There are no bearers to put a plank on yet.' : 'Set out the lines and seat the bearers first.');
  if (heldBy(S)) return no('claw_full', 'The claw already holds a plank.');
  if (resting(S)) return no('plank_unfixed', 'Bolt down the plank on the bearers first.');
  if (jobOpen(S)) return no('arm_busy', 'Fold the arm away from the last plank first.');
  if (!nextSlot(S)) return no('deck_full', 'Every place already has its plank.');
  if (stockList(S).length === 0) return no('out_of_planks', 'There are no planks left in stock. The job stops here, unfinished.');
  if (!id || !F.planks[id]) return no('unknown_plank', 'There is no such plank.');
  if (where(S, id).state !== 'stock') return no('not_in_stock', 'That plank is not in stock.');
  if (!w || !num(w.gripOffset) || !num(w.padGapA) || !num(w.padGapB) || !num(w.battery)) return no('not_measured', 'The grip was not measured.');
  if (Math.abs(w.gripOffset) > C.GRIP_OFF) return no('off_balance', 'The claw is ' + mm(Math.abs(w.gripOffset) * 1000) + ' from the balance point. The plank stays where it is.');
  if (w.padGapA > C.PAD_GAP || w.padGapB > C.PAD_GAP) return no('no_contact', 'A pad is not touching the plank\'s edge. The plank stays where it is.');
  if (w.locked !== true) return no('not_locked', 'The claw has not locked. The plank stays where it is.');
  const job = 'fit-' + (F.seq + 1) + '-' + id, dest = 'site:' + C.BUILD + ':' + nextSlot(S);
  const r = atomic(S, 'grip_refused', L => {
    L.createJob({ jobId: job, itemId: id, robotId: F.robot, dest, cause: 'fit ' + id + ' at ' + dest });
    L.advance({ jobId: job, phase: 'approach', witness: { routeClear: true, groundOk: true, battery: w.battery }, cause: 'claw over the plank' });
    L.advance({ jobId: job, phase: 'align', witness: { orientationOk: true, jointLimitsOk: true, collisionFree: true, anchorDistance: Math.abs(w.gripOffset) }, cause: 'claw at the balance point' });
    L.advance({ jobId: job, phase: 'engage', witness: { gripContact: w.padGapA <= C.PAD_GAP && w.padGapB <= C.PAD_GAP, toolLocked: w.locked === true, supportedLoadInPlace: true }, cause: 'pads on both long edges' });
    L.advance({ jobId: job, phase: 'transfer', witness: { poseContinuous: true, capacityOk: true, stable: true, battery: w.battery }, cause: 'the claw holds the plank' });
  });
  if (r) return r;
  F.job = job; F.planks[id].carried = false; said(S, 'pick', id); return yes({ job, dest });
}
function carry(S, w) {
  const F = S.fit, id = heldBy(S); if (!id) return no('nothing_held', 'The claw holds no plank to carry.');
  if (F.planks[id].carried) return no('already_carried', 'The plank is already over the bearers.');
  if (!w || !num(w.clear) || !num(w.battery)) return no('not_measured', 'The lift was not measured.');
  if (w.clear < C.LIFT_CLEAR) return no('not_clear', 'Lift the plank clear first: it is only ' + mm(w.clear * 1000) + ' up.');
  const r = atomic(S, 'carry_refused', L => L.advance({ jobId: F.job, phase: 'travel', witness: { cargoAttached: true, sweptClear: true, terrainOk: true, battery: w.battery }, cause: 'carried to the bearers' }));
  if (r) return r; F.planks[id].carried = true; said(S, 'carry', id); return yes();
}
/* land and release: the plank lies on BOTH bearers, clear of the previous plank, and the jaws have opened. Only then does it leave the robot's custody. */
function lower(S, w) {
  const F = S.fit, id = heldBy(S); if (!id) return no('nothing_held', 'The claw holds no plank to lower.');
  const p = F.planks[id]; if (!p.carried) return no('not_carried', 'Carry the plank over the bearers first.');
  if (!w || !num(w.contactA) || !num(w.contactB) || !num(w.gapMm)) return no('not_measured', 'The landing was not measured.');
  if (w.contactA > C.REST_TOL || w.contactB > C.REST_TOL) return no('not_on_both', 'The plank is not resting on both bearers. The claw keeps hold.');
  if (w.gapMm < C.JAW_CLEAR_MM) return no('no_jaw_clearance', 'Too close to the last plank: leave ' + mm(C.JAW_CLEAR_MM) + ' so the jaw can open and lift clear.');
  if (w.jawsOpen !== true) return no('jaws_closed', 'The jaws have not opened. The claw keeps hold.');
  const job = F.job, r = atomic(S, 'release_refused', L => {
    L.advance({ jobId: job, phase: 'align_dest', witness: { destinationClear: true, orientationOk: true, collisionFree: true, validSupport: true }, cause: 'over both bearers' });
    L.advance({ jobId: job, phase: 'lower', witness: { destSupport: true, stableTarget: true }, cause: 'down on both bearers' });
    L.advance({ jobId: job, phase: 'release', completionId: 'release-' + job, witness: { destSupport: true, stableTarget: true, jawsOpen: true }, cause: 'jaws open, the plank rests' });
  });
  if (r) return r;
  p.slot = where(S, id).slot; p.contactA = true; p.contactB = true; p.gapMm = w.gapMm; p.home = false; said(S, 'lower', id, { gapMm: w.gapMm }); return yes({ slot: p.slot });
}
/* pushed toward the previous plank by the closed claw: near, and still open enough for the blade */
function pushHome(S, w) {
  const F = S.fit, id = resting(S); if (!id) return no('not_resting', heldBy(S) ? 'Lower the plank onto both bearers first.' : 'There is no plank on the bearers to push.');
  const p = F.planks[id]; if (p.home) return no('already_home', 'The plank is already pushed home.');
  if (!w || !num(w.gapMm)) return no('not_measured', 'The gap was not measured.');
  if (w.gapMm > C.NEAR_MAX_MM) return no('not_near', 'Not home yet: the gap is still ' + mm(w.gapMm) + '.');
  if (w.gapMm < C.BLADE_MM) return no('too_tight', 'Pushed too far: the gap is ' + mm(w.gapMm) + ', and the blade needs ' + mm(C.BLADE_MM) + '.');
  p.gapMm = w.gapMm; p.home = true; said(S, 'push_home', id, { gapMm: w.gapMm }); return yes();
}
/* the blade is down in the gap and the plank is nipped against it: the gap is the blade's thickness */
function insertBlade(S, w) {
  const F = S.fit, id = resting(S); if (!id) return no('not_resting', 'There is no plank on the bearers to space.');
  const p = F.planks[id]; if (!p.home) return no('not_home', 'Push the plank home first.');
  if (F.blade.state === 'inserted') return no('blade_in', 'The blade is already in the gap.');
  if (F.blade.state !== 'holder') return no('blade_out', 'The gap was already set and the blade withdrawn.');
  if (!w || !num(w.gapMm) || !num(w.depthMm)) return no('not_measured', 'The blade was not measured.');
  if (w.depthMm < 20) return no('blade_high', 'The blade is not down in the gap.');
  if (Math.abs(w.gapMm - C.BLADE_MM) > C.GAP_TOL_MM) return no('gap_not_set', 'The plank is not against the blade: the gap is ' + mm(w.gapMm) + ', not ' + mm(C.BLADE_MM) + '.');
  F.blade = { state: 'inserted', at: id }; p.gapMm = w.gapMm; said(S, 'insert_blade', id, { gapMm: w.gapMm }); return yes();
}
/* the driver lifts one bolt out of the tray */
function takeBolt(S, end) {
  const F = S.fit, id = resting(S); if (end !== 'A' && end !== 'B') return no('unknown_end', 'A plank has two bolts: A and B.');
  if (!id) return no('not_resting', 'There is no plank on the bearers to bolt.');
  if (F.driver) return no('driver_full', 'The driver already holds a bolt.');
  if (boltIn(S, id, end)) return no('bolt_in_hole', 'Bolt ' + end + ' is already in its hole.');
  if (!(F.blade.state === 'inserted' && F.blade.at === id)) return no('gap_not_set', 'Set the gap with the blade before any bolt goes in.');
  if (end === 'B' && !boltIn(S, id, 'A')) return no('a_first', 'Start bolt A first.');
  const b = trayBolts(S)[0]; if (!b) return no('no_bolts', 'There are no bolts left in the tray.');
  F.bolts[b].place = 'driver'; F.driver = b; F.driverFor = id + ':' + end; said(S, 'take_' + end, id, { bolt: b }); return yes({ bolt: b });
}
/* the bolt is entered in its hole and turned into the captive nut a few turns: it holds the plank's place but is not down */
function startBolt(S, end, w) {
  const F = S.fit, id = resting(S); if (end !== 'A' && end !== 'B') return no('unknown_end', 'A plank has two bolts: A and B.');
  if (!id) return no('not_resting', heldBy(S) ? 'Lower the plank onto both bearers first.' : 'There is no plank on the bearers to bolt.');
  if (boltIn(S, id, end)) return no('bolt_in_hole', 'Bolt ' + end + ' is already in its hole.');
  if (!F.planks[id].home) return no('not_home', 'Push the plank home first.');
  if (!(F.blade.state === 'inserted' && F.blade.at === id)) return no('gap_not_set', 'Set the gap with the blade before any bolt goes in.');
  if (end === 'B' && !boltIn(S, id, 'A')) return no('a_first', 'Start bolt A first.');
  if (!F.driver || F.driverFor !== id + ':' + end) return no('no_bolt', 'The driver holds no bolt for hole ' + end + '.');
  if (!w || !num(w.proudMm) || !num(w.offMm)) return no('not_measured', 'The bolt was not measured.');
  if (w.offMm > 3) return no('off_hole', 'The bolt is not over its hole.');
  if (w.proudMm < C.START_MIN_MM || w.proudMm > C.START_MAX_MM) return no('not_started', 'The bolt is not in its thread yet.');
  const b = F.driver; F.bolts[b] = { place: 'plank:' + id + ':' + end, turn: 'started' }; F.driver = null; delete F.driverFor; said(S, 'start_' + end, id, { bolt: b }); return yes({ bolt: b });
}
/* the blade comes out only when both bolts hold the plank's place */
function withdrawBlade(S, w) {
  const F = S.fit; if (F.blade.state !== 'inserted') return no('blade_not_in', 'The blade is not in the gap.');
  const id = F.blade.at; if (!boltIn(S, id, 'A') || !boltIn(S, id, 'B')) return no('bolts_not_started', 'Start both bolts before the blade comes out, or the plank can creep.');
  if (!w || !num(w.clearMm)) return no('not_measured', 'The blade was not measured.');
  if (w.clearMm < 5) return no('blade_low', 'The blade is still in the gap.');
  F.blade = { state: 'withdrawn', at: null }; said(S, 'withdraw_blade', id); return yes();
}
/* turned down flush. After the second, the plank is fixed: the ledger records it installed, and it is safe to walk on. */
function tighten(S, end, w) {
  const F = S.fit, id = resting(S); if (end !== 'A' && end !== 'B') return no('unknown_end', 'A plank has two bolts: A and B.');
  if (!id) return no('not_resting', 'There is no plank on the bearers to bolt down.');
  const b = boltIn(S, id, end); if (!b) return no('not_started', 'Bolt ' + end + ' has not been started.');
  if (b.turn === 'tight') return no('already_tight', 'Bolt ' + end + ' is already tight.');
  if (!boltIn(S, id, 'A') || !boltIn(S, id, 'B')) return no('bolts_not_started', 'Start both bolts first.');
  if (F.blade.state === 'inserted') return no('blade_in', 'Withdraw the blade before tightening.');
  if (end === 'B' && boltIn(S, id, 'A').turn !== 'tight') return no('a_first', 'Tighten bolt A first.');
  if (!w || !num(w.proudMm)) return no('not_measured', 'The bolt was not measured.');
  if (w.proudMm > C.FLUSH_MM) return no('not_flush', 'The bolt is not down yet: it stands ' + mm(w.proudMm) + ' proud.');
  if (end === 'B') {
    const p = F.planks[id], r = atomic(S, 'install_refused', L => L.install({ itemId: id, completionId: 'install-' + id, witness: { fastened: true, poseOk: Math.abs(p.gapMm - C.BLADE_MM) <= C.GAP_TOL_MM, orientationOk: true, supported: p.contactA && p.contactB }, cause: 'both bolts tight' }));
    if (r) return r;
  }
  F.bolts[b.id].turn = 'tight'; said(S, 'tighten_' + end, id, { bolt: b.id }); return yes({ traversable: traversable(S, id) });
}
/* the arm is folded away with nothing in it: the robot is free for the next plank, and the blade is back in its holder */
function stow(S, w) {
  const F = S.fit; if (!F.job) return no('nothing_to_stow', 'The arm is already put away.');
  if (heldBy(S)) return no('still_holding', 'The claw still holds a plank.');
  if (resting(S)) return no('plank_unfixed', 'Bolt down the plank on the bearers first.');
  if (F.driver) return no('driver_full', 'The driver still holds a bolt.');
  if (F.blade.state === 'inserted') return no('blade_in', 'Withdraw the blade first.');
  if (!w || w.armFolded !== true) return no('arm_out', 'The arm is not folded.');
  const r = atomic(S, 'stow_refused', L => L.advance({ jobId: F.job, phase: 'return', witness: { armFolded: true, noCargo: true }, cause: 'arm folded' }));
  if (r) return r; F.job = null; F.blade = { state: 'holder', at: null }; said(S, 'stow'); return yes();
}

/* ---------------- audit, snapshot, restore ---------------- */
const bad = m => { throw new Error('jetty fit: ' + m); };
function audit(S) {
  if (!S || !S.fit || !S.ledger) bad('no state');
  const F = S.fit; CU.audit(S.ledger);
  if (F.v !== 1 || !ID.test(F.robot || '') || !Array.isArray(F.slots) || !F.slots.length || !Array.isArray(F.log) || !F.planks || !F.bolts || !F.blade) bad('bad shape');
  if (typeof F.setOut !== 'boolean' || typeof F.bearers !== 'boolean') bad('bad flags');
  if (F.bearers && !F.setOut) bad('bearers without setting out');
  if (F.log.length !== F.seq) bad('the log has ' + F.log.length + ' lines but the counter says ' + F.seq); F.log.forEach((e, i) => { if (!e || e.n !== i + 1) bad('the log has a gap at line ' + (i + 1)); });
  if (!S.ledger.robots().some(r => r.id === F.robot && r.tool === TOOL)) bad('the robot is not in the ledger');
  const b = S.ledger.builds().find(x => x.id === C.BUILD); if (!b || Object.keys(b.stages[0].sockets).join() !== F.slots.join()) bad('the deck places do not match the ledger');
  const items = S.ledger.items().filter(it => it.kind === 'plank'), ids = Object.keys(F.planks);
  if (items.length !== ids.length || items.some(it => !F.planks[it.id])) bad('the planks here and in the ledger are not the same planks');
  const seenSlot = {}; let held = 0, rest = 0;
  for (const id of ids) {
    const p = F.planks[id], w = where(S, id); if (count(S, id) !== 1) bad(id + ' is not recorded exactly once');
    if (!p || typeof p.mark !== 'string' || typeof p.home !== 'boolean' || typeof p.carried !== 'boolean' || typeof p.contactA !== 'boolean' || typeof p.contactB !== 'boolean' || !(p.gapMm === null || num(p.gapMm))) bad(id + ' has a bad record');
    const a = boltIn(S, id, 'A'), bb = boltIn(S, id, 'B');
    if (w.state === 'stock' || w.state === 'held') { if (p.slot !== null || p.contactA || p.contactB || p.gapMm !== null || p.home || a || bb) bad(id + ' is ' + w.state + ' but has fitting marks'); if (w.state === 'held') { held++; if (w.holder !== F.robot) bad(id + ' is held by a stranger'); } if (w.state === 'stock' && p.carried) bad(id + ' is in stock but marked carried'); }
    else if (w.state === 'resting' || w.state === 'seated') {
      if (!F.bearers && !p.given) bad(id + ' rests with no bearers'); if (p.slot !== w.slot || F.slots.indexOf(p.slot) < 0) bad(id + ' is at another place than the ledger says'); if (seenSlot[p.slot]) bad('two planks at ' + p.slot); seenSlot[p.slot] = id;
      if (!p.contactA || !p.contactB || p.gapMm === null) bad(id + ' rests without both contacts and a gap');
      if (bb && !a) bad(id + ' has bolt B without bolt A'); if ((a || bb) && !p.home) bad(id + ' has a bolt but was never pushed home');
      if (bb && bb.turn === 'tight' && a.turn !== 'tight') bad(id + ' has B tight before A');
      const tight = a && bb && a.turn === 'tight' && bb.turn === 'tight';
      if (w.state === 'seated' && !tight) bad(id + ' is marked seated without two tight bolts'); if (w.state === 'resting' && tight) bad(id + ' has two tight bolts but is not recorded seated');
      if (w.state === 'seated' && !p.given && Math.abs(p.gapMm - C.BLADE_MM) > C.GAP_TOL_MM) bad(id + ' is seated with the wrong gap');
      if (a && a.turn === 'tight' && F.blade.at === id) bad(id + ' has a tight bolt with the blade still in');
      if (w.state === 'resting') rest++;
    } else bad(id + ' is nowhere this job knows: ' + w.place);
  }
  if (held + rest > 1) bad('more than one plank is being fitted');
  let inDriver = 0; const holes = {};
  for (const k in F.bolts) { const q = F.bolts[k]; if (!ID.test(k) || !q || typeof q.place !== 'string') bad('bad bolt ' + k);
    if (q.place === 'tray') { if (q.turn !== null) bad('bolt ' + k + ' is in the tray but turned'); }
    else if (q.place === 'driver') { inDriver++; if (q.turn !== null || F.driver !== k) bad('bolt ' + k + ' is in a driver that does not hold it'); }
    else { const m = /^plank:([A-Za-z0-9_-]+):(A|B)$/.exec(q.place); if (!m || !F.planks[m[1]]) bad('bolt ' + k + ' is nowhere'); if (holes[q.place]) bad('two bolts in one hole'); holes[q.place] = k; if (q.turn !== 'started' && q.turn !== 'tight') bad('bolt ' + k + ' is in a hole but neither started nor tight'); const st = where(S, m[1]).state; if (st !== 'resting' && st !== 'seated') bad('bolt ' + k + ' is in a plank that is not on the bearers'); } }
  if (inDriver > 1 || (F.driver ? inDriver !== 1 || !/^[A-Za-z0-9_-]+:(A|B)$/.test(F.driverFor || '') : inDriver !== 0 || F.driverFor !== undefined)) bad('the driver and the bolts disagree');
  if (['holder', 'inserted', 'withdrawn'].indexOf(F.blade.state) < 0) bad('the blade is nowhere');
  if (F.blade.state === 'inserted') { const id = F.blade.at; if (!F.planks[id] || where(S, id).state !== 'resting' || !F.planks[id].home) bad('the blade is in a gap that is not there'); if (Math.abs(F.planks[id].gapMm - C.BLADE_MM) > C.GAP_TOL_MM) bad('the blade is in but the gap is not its thickness'); } else if (F.blade.at !== null) bad('the blade is out but points at a plank');
  for (const id of ids) { const a = boltIn(S, id, 'A'); if (a && where(S, id).state === 'resting' && a.turn === 'started' && !boltIn(S, id, 'B') && !(F.blade.state === 'inserted' && F.blade.at === id)) bad(id + ' has one bolt started and no blade in the gap'); }
  const j = F.job ? S.ledger.job(F.job) : null; if (F.job && (!j || j.status !== 'active' || j.robotId !== F.robot)) bad('the job is not an open job of this robot');
  if (!F.job && (held || rest)) bad('a plank is being fitted with no job'); if (!F.job && S.ledger.jobs().some(x => x.status === 'active')) bad('the ledger has an open job this file does not know');
  if (F.driver && !rest) bad('the driver holds a bolt with no plank to bolt');
  return true;
}
function snapshot(S) { audit(S); return JSON.stringify({ v: 1, kind: 'jetty_fit', fit: S.fit, custody: S.ledger.snapshot() }); }
function restore(text) {
  let o; try { o = typeof text === 'string' ? JSON.parse(text) : null; } catch (e) { o = null; }
  if (!o || o.v !== 1 || o.kind !== 'jetty_fit' || !o.fit || !o.custody) bad('not a saved fitting job');
  let L; try { L = CU.restoreLedger(o.custody); } catch (e) { bad('the custody ledger in the save is bad: ' + (e && e.message)); }
  const S = { fit: cp(o.fit), ledger: L }; audit(S); return S;
}

const API = { ORDER, C, SHAPE, TOOL, create, where, count, stockList, nextPlank, nextSlot, openSlots, slotOf, current, boltState, boltIn, trayBolts, traversable, remaining, finished, unfinished, line,
  setOut, seatBearers, pick, carry, lower, pushHome, insertBlade, takeBolt, startBolt, withdrawBlade, tighten, stow, audit, snapshot, restore };
if (NODE) module.exports = API;
root.LI_JETTY_FIT_MODEL = API;
})(typeof window !== 'undefined' ? window : globalThis);

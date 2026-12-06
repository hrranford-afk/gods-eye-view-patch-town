/* ROAD WORK PARTS, TOW HITCH AND TRAILER, the pure model (no THREE, no page: runs under node, tests in head/tests/test_road.js).
   Owner, 5 December 14:55 to 15:10 (GIFT_MASTER_PLAN.md: "paths by fitted parts", "attachments for road work", "not every robot fits every part; a trailer fills the gap").
   Drawings: atlas/sheet05_path_work.jpg (hopper, spreader, front blade, edging rake), atlas/sheet04_heavy_tools_cargo.jpg (tow hitch, small trailer, compatibility table).
   It sits beside head/mounts_model.js (heads and eyes) and follows its scheme: mounts of two sizes, a part of a size fits a mount of that size, the mount must be free.
   WHAT IS ADDED
     FRAMES   every robot kind has a mass, a safe payload, a tip limit and a tow limit (all PROPOSALS; the roller hauler's 250 kg and the small frame's 25 kg safe are the atlas's numbers; the small frame is the crab.
              After the owner's drawing 01-Collector the collector has a LARGE chassis socket at the back and carries hopper, spreader and blade; a hopper on a small WRIST socket is refused).
     MOUNTS   every robot kind gets its mounts: the head and deck mounts of mounts_model.js (read from there, one table) plus the road mounts: nose (front), tail and tow (rear), and on the
              roller a second large mount behind the deck (the tool boom stands on the deck as standard, so the deck is not free). Each mount says where it is (top, front, rear) and how high.
     PARTS    hopper (large, counted stone), spreader (small, rear), front blade (small, front), edging rake (small), tow hitch (small, rear). Mass in kg, joints with limits, PROPOSAL price,
              a catalogue line of at most 12 words. The trailer is towed, not fitted: it has one large mount of its own (its bed), so a hopper can ride on it.
     FIT      canFit / fit / unfit: the size must match, the part must be at the right end of the robot, the mount must be free, the robot's safe payload must not be passed and the robot
              must not tip (the sum of mass times mount height against the frame's tip limit). A refusal is { ok: false, why: code, text: plain words } and changes nothing.
     TOWING   hitchTrailer needs a tow hitch on the robot; what is on the trailer counts against the robot's tow limit and the trailer's own payload.
     STONE    integer kg. It exists only in piles (addPile, at set-up), in hoppers and on the ground. load and unload move it between a pile and a hopper; spread moves it from a hopper
              (on the same robot, or on the trailer it tows) to the ground at a metered rate per metre driven; compact marks a dropped length as packed and never changes a count.
              piles + hoppers + ground = origin at all times (audit()).
   NOT HERE  no order, no payment, no paths ledger (paths/), no crew job. A later job reads PARTS, partsList(), compat() and the stone calls.
   HONEST    the head parts' state (mounts_model.js fitState) and this world are two separate states: a road part is never allowed on a head or shell socket (wrong place), and the head
             parts only go there, so they cannot collide yet; one shared state is a later job. All masses and limits are game numbers, not engineering. */
(function (root) {
'use strict';
const MD = root.LI_MOUNTS_MODEL || (typeof require !== 'undefined' ? (() => { try { return require('./mounts_model.js'); } catch (e) { return null; } })() : null);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, isInt = n => Number.isInteger(n);
const SIZES = ['small', 'large'];

/* ---------------- the frames (PROPOSAL numbers; atlas: roller hauler 250 kg, small frame 25 kg safe, tow hitch rated 500 kg, trailer payload 500 kg) ---------------- */
/* mass kg, carry = safe payload kg (everything fitted, hoppers counted full), tip = the most (kg x m of mount height) it stands, tow = the most it pulls, kg */
const FRAMES = {
  roller:  { name: 'roller', mass: 620, carry: 250, tip: 260, tow: 500 },
  family:  { name: 'collector', mass: 180, carry: 230, tip: 150, tow: 250 },
  crab:    { name: 'crab', mass: 40, carry: 25, tip: 12, tow: 200 },
  barge:   { name: 'screw barge', mass: 150, carry: 200, tip: 75, tow: 300 },
  trailer: { name: 'trailer', mass: 40, carry: 500, tip: 300, tow: 0, towed: true, hitchLen: 1.5, price: 120, proposal: true, text: 'A small two-wheel trailer. One large mount on its bed.' }
};
const ROBOT_KINDS = ['roller', 'family', 'crab', 'barge'];
const ALIAS = { collector: 'family', tortoise: 'family', screwbarge: 'barge' };
const kindOf = w => FRAMES[w] ? w : ALIAS[w] || null;

/* ---------------- the mounts ---------------- */
/* at: top, front or rear. h: metres above the ground (for the tip rule). standard: what stands there on the standard robot (the mount is not free).
   seat: where the page finds it, in the robot's own units (x right... see road.js); the head and deck mounts keep the source mounts_model.js gives them. */
const HEADS = { roller: { head: 1.3, deck: .7 }, crab: { head_l: .5, head_r: .5, deck: .45 } };
const ROAD_MOUNTS = {
  roller: [
    { id: 'wrist', size: 'small', name: 'Wrist tool socket', at: 'top', h: .6 },
    { id: 'back', size: 'large', name: 'Back deck', at: 'top', h: .85, seat: [0, .56, -.84] },
    { id: 'nose', size: 'small', name: 'Nose arms', at: 'front', h: .5, seat: [0, .34, .30] },
    { id: 'tail', size: 'small', name: 'Tail bracket', at: 'rear', h: .35, seat: [0, .25, -.85] },
    { id: 'tow', size: 'small', name: 'Tow point', at: 'rear', h: .25, seat: [0, .13, -.85] }],
  family: [
    { id: 'back', size: 'large', name: 'Chassis socket', at: 'top', h: .6, seat: [0, .556, -.6] },
    { id: 'wrist', size: 'small', name: 'Wrist tool socket', at: 'top', h: .6 },
    { id: 'deck', size: 'large', name: 'Tool deck', at: 'top', h: .55, standard: 'tool boom' },
    { id: 'nose', size: 'small', name: 'Nose bracket', at: 'front', h: .3, seat: [0, .2, .39] },
    { id: 'tail', size: 'small', name: 'Tail bracket', at: 'rear', h: .45, seat: [0, .3, -.6] },
    { id: 'tow', size: 'small', name: 'Tow point', at: 'rear', h: .25, seat: [0, .135, -.6] }],
  crab: [
    { id: 'wrist', size: 'small', name: 'Wrist tool socket', at: 'top', h: .6 },
    { id: 'nose', size: 'small', name: 'Nose bracket', at: 'front', h: .3 },
    { id: 'tail', size: 'small', name: 'Tail bracket', at: 'rear', h: .3 },
    { id: 'tow', size: 'small', name: 'Tow point', at: 'rear', h: .2 }],
  barge: [
    { id: 'deck', size: 'large', name: 'Deck between the hulls', at: 'top', h: .45 },
    { id: 'nose', size: 'small', name: 'Bow bracket', at: 'front', h: .3 },
    { id: 'tail', size: 'small', name: 'Stern bracket', at: 'rear', h: .3 },
    { id: 'tow', size: 'small', name: 'Tow point', at: 'rear', h: .2 }],
  trailer: [
    { id: 'bed', size: 'large', name: 'Trailer bed', at: 'top', h: .45, seat: [0, .42, 0] }]
};
function mountsOf(kind) {
  const out = [], hs = HEADS[kind] || {};
  if (MD) for (const m of MD.mountsOf(kind)) out.push({ id: m.id, size: m.size, name: m.name, at: 'top', h: hs[m.id] || .5, source: m.source, standard: m.id === 'deck' ? 'tool boom' : undefined, head: m.id !== 'deck' });
  for (const m of ROAD_MOUNTS[kind] || []) if (!out.some(o => o.id === m.id)) out.push(Object.assign({}, m));
  return out;
}
const mountOf = (kind, id) => mountsOf(kind).find(m => m.id === id) || null;

/* ---------------- the parts (prices are PROPOSALS, in the same delivery credit as mounts_model.js) ---------------- */
/* a joint: [min, max, speed per second, rest]. where: the end of the robot it works at. full: its mass with everything it can hold (the fit rule counts a hopper full).
   towable: it can ride on a trailer's bed instead. prefer: the mounts it is tried on first. */
const HOPPER_KG = 120, RATE = 10;   /* PROPOSALS: what a hopper holds, kg; what the spreader drops per metre driven, kg */
const SCOOP_KG = 10;
const PARTS = {
  hopper: { id: 'hopper', name: 'Hopper', size: 'large', where: ['top'], mass: 30, capacity: HOPPER_KG, towable: true, price: 140, proposal: true, text: 'An open bin for counted stone. Feeds the spreader.',
    joints: { gate: [0, 1, 2, 0] } },
  spreader: { id: 'spreader', name: 'Spreader', size: 'small', where: ['rear'], mass: 18, rate: RATE, price: 110, proposal: true, text: 'Drops stone from the hopper in an even strip behind.',
    joints: {}, prefer: ['tail'] },
  front_blade: { id: 'front_blade', name: 'Front blade', size: 'small', where: ['front'], mass: 45, price: 90, proposal: true, text: 'Pushes and levels loose ground. Raise, lower, tilt.',
    joints: { lift: [0, .6, .5, .35], tilt: [-.26, .26, .4, 0] } },   /* lift: 0 = the edge on the ground; tilt: 15 degrees each way (atlas sheet 04) */
  edging_rake: { id: 'edging_rake', name: 'Edging rake', size: 'small', where: ['front', 'rear'], mass: 9, price: 40, proposal: true, text: 'Tidies the path edge and pulls spill back.',
    joints: { lift: [0, 1.1, .8, .9] } },
  tow_hitch: { id: 'tow_hitch', name: 'Tow hitch', size: 'small', where: ['rear'], mass: 4, rated: 500, price: 30, proposal: true, text: 'A pin hitch. Any robot can tow a trailer.',
    joints: {}, prefer: ['tow'] },
  /* the scoop (atlas sheet 03, Soil Scoop): a bucket on a wrist socket. Loose stone is dug with it, never grabbed by a claw. SCOOP_KG a scoop is a PROPOSAL */
  scoop: { id: 'scoop', name: 'Scoop', size: 'small', where: ['top'], mass: 6, capacity: SCOOP_KG, price: 35, proposal: true, text: 'A bucket for the wrist. Digs loose stone, tips it out.',
    joints: {}, prefer: ['wrist'] }
};
const WORDS = { scoop: 'scoop', hopper: 'hopper', spreader: 'spreader', blade: 'front_blade', rake: 'edging_rake', hitch: 'tow_hitch', trailer: 'trailer' };
/* head parts have a mass too, so a later shared state can count them (PROPOSALS) */
const HEAD_MASS = { neck_arm: 6, eye_stalk: 1.5, camera_head: 4 };
const fullOf = p => p.mass + (p.capacity || 0);
const jointsList = p => Object.keys(p.joints).map(j => ({ id: j, min: p.joints[j][0], max: p.joints[j][1] }));
const partsList = () => Object.keys(PARTS).map(k => { const p = PARTS[k]; return { id: p.id, name: p.name, size: p.size, mass: p.mass, price: p.price, proposal: true, text: p.text, joints: jointsList(p), capacity: p.capacity || 0, towed: false }; })
  .concat([{ id: 'trailer', name: 'Small trailer', size: null, mass: FRAMES.trailer.mass, price: FRAMES.trailer.price, proposal: true, text: FRAMES.trailer.text, joints: [], capacity: FRAMES.trailer.carry, towed: true, mounts: ROAD_MOUNTS.trailer.map(m => ({ id: m.id, size: m.size })) }]);

/* ---------------- the world: units (robots and trailers), piles, the ground ---------------- */
function create() { return { units: {}, piles: {}, ground: [], origin: 0 }; }
function addRobot(W, id, kind) { kind = kindOf(kind); if (!kind || FRAMES[kind].towed) return null; if (!W.units[id]) W.units[id] = { id, kind, fitted: {}, tows: null }; return W.units[id]; }
function addTrailer(W, id) { if (!W.units[id]) W.units[id] = { id, kind: 'trailer', fitted: {}, towedBy: null }; return W.units[id]; }
const no = (why, text) => ({ ok: false, why, text });
const loadOf = u => { let kg = 0; for (const m in u.fitted) kg += fullOf(PARTS[u.fitted[m].part]); return kg; };
const tipOf = u => { let t = 0; for (const m in u.fitted) { const mt = mountOf(u.kind, m); t += fullOf(PARTS[u.fitted[m].part]) * (mt ? mt.h : 0); } return t; };
const fittedOf = (W, id) => W.units[id] ? Object.keys(W.units[id].fitted).map(m => ({ mount: m, part: W.units[id].fitted[m].part })) : [];
const instOf = (W, id, partId) => { const u = W.units[id]; if (!u) return null; for (const m in u.fitted) if (u.fitted[m].part === partId) return u.fitted[m]; return null; };

/* ---------------- the fit rule ---------------- */
function canFit(W, id, mountId, partId) {
  const u = W.units[id]; if (!u) return no('unknown_robot', 'there is no robot called ' + id);
  const F = FRAMES[u.kind], p = PARTS[partId]; if (!p) return no('unknown_part', 'there is no part called ' + partId);
  const m = mountOf(u.kind, mountId); if (!m) return no('unknown_mount', 'the ' + F.name + ' has no mount called ' + mountId);
  const lower = p.name.toLowerCase(), trail = p.towable && !F.towed ? ': tow it on a trailer' : '';
  if (loadOf(u) + fullOf(p) > F.carry) return no('too_heavy', 'too heavy for the ' + F.name + trail);
  if (SIZES.indexOf(m.size) < 0 || p.size !== m.size) return no('wrong_size', 'the ' + lower + ' needs a ' + p.size + ' mount: ' + m.name + ' is ' + m.size);
  if (m.head || p.where.indexOf(m.at) < 0) return no('wrong_place', 'the ' + lower + ' works at the ' + p.where.join(' or ') + ': ' + m.name + ' is ' + (m.head ? 'for heads and eyes' : 'at the ' + m.at));
  if (m.standard) return no('mount_taken', m.name + ' is taken by the ' + m.standard);
  if (u.fitted[mountId]) return no('mount_taken', m.name + ' is taken by the ' + PARTS[u.fitted[mountId].part].name.toLowerCase());
  if (tipOf(u) + fullOf(p) * m.h > F.tip) return no('would_tip', 'the ' + lower + ' would tip the ' + F.name + ' over' + trail);
  if (u.towedBy) { const R = W.units[u.towedBy]; if (R && F.mass + loadOf(u) + fullOf(p) > FRAMES[R.kind].tow) return no('too_heavy_to_tow', 'too heavy for the ' + FRAMES[R.kind].name + ' to tow'); }
  return { ok: true };
}
function newInst(p) { const j = {}; for (const k in p.joints) j[k] = { x: p.joints[k][3], g: p.joints[k][3] }; const o = { part: p.id, j }; if (p.capacity) o.kg = 0; if (p.rate) { o.odo = 0; o.out = 0; } return o; }
function fit(W, id, mountId, partId) { const c = canFit(W, id, mountId, partId); if (c.ok) W.units[id].fitted[mountId] = newInst(PARTS[partId]); return c; }
function unfit(W, id, mountId) {
  const u = W.units[id]; if (!u || !u.fitted[mountId]) return no('nothing_fitted', 'nothing is fitted there');
  const inst = u.fitted[mountId]; if (inst.kg > 0) return inst.part === 'scoop' ? no('scoop_not_empty', 'empty the scoop first') : no('hopper_not_empty', 'empty the hopper first');
  if (inst.part === 'tow_hitch' && u.tows) return no('still_towing', 'unhitch the trailer first');
  delete u.fitted[mountId]; return { ok: true, part: inst.part };
}
/* the mounts a part is tried on, in order: the ones it prefers, then the table's order */
function mountsFor(kind, partId) { const p = PARTS[partId], all = mountsOf(kind).map(m => m.id), pre = (p && p.prefer || []).filter(m => all.indexOf(m) >= 0); return pre.concat(all.filter(m => pre.indexOf(m) < 0)); }
const RANK = { too_heavy: 6, would_tip: 5, too_heavy_to_tow: 5, mount_taken: 3, wrong_place: 2, wrong_size: 1 };
/* fit a part on the first mount that takes it. Refused everywhere: the plainest reason is given back (too heavy before would tip before taken before wrong place) */
function place(W, id, partId) {
  const u = W.units[id]; if (!u) return no('unknown_robot', 'there is no robot called ' + id); if (!PARTS[partId]) return no('unknown_part', 'there is no part called ' + partId);
  let best = null; for (const m of mountsFor(u.kind, partId)) { const c = canFit(W, id, m, partId); if (c.ok) { fit(W, id, m, partId); return { ok: true, on: id, mount: m }; } if (!best || (RANK[c.why] || 0) > (RANK[best.why] || 0)) best = c; }
  return best || no('no_mount', 'the ' + FRAMES[u.kind].name + ' has no mount');
}

/* ---------------- towing ---------------- */
function canHitch(W, robotId, trailerId) {
  const R = W.units[robotId], Tr = W.units[trailerId]; if (!R || FRAMES[R.kind].towed) return no('unknown_robot', 'there is no robot called ' + robotId); if (!Tr || Tr.kind !== 'trailer') return no('unknown_trailer', 'there is no trailer called ' + trailerId);
  const F = FRAMES[R.kind]; if (!instOf(W, robotId, 'tow_hitch')) return no('no_hitch', 'the ' + F.name + ' has no tow hitch');
  if (R.tows) return no('already_towing', 'the ' + F.name + ' already tows a trailer'); if (Tr.towedBy) return no('trailer_taken', 'that trailer is already hitched');
  const kg = FRAMES.trailer.mass + loadOf(Tr); if (kg > Math.min(F.tow, PARTS.tow_hitch.rated)) return no('too_heavy_to_tow', 'too heavy for the ' + F.name + ' to tow');
  return { ok: true };
}
function hitchTrailer(W, robotId, trailerId) { const c = canHitch(W, robotId, trailerId); if (c.ok) { W.units[robotId].tows = trailerId; W.units[trailerId].towedBy = robotId; } return c; }
function unhitch(W, robotId) { const R = W.units[robotId]; if (!R || !R.tows) return no('not_towing', 'no trailer is hitched'); const t = R.tows; W.units[t].towedBy = null; R.tows = null; return { ok: true, trailer: t }; }

/* ---------------- the stone: counted, whole kg, conserved ---------------- */
function addPile(W, id, kg) { if (!isInt(kg) || kg < 0 || W.piles[id] !== undefined) return no('bad_pile', 'a pile needs a new name and a whole number of kg'); W.piles[id] = kg; W.origin += kg; return { ok: true }; }
const badKg = kg => !isInt(kg) || kg <= 0;
function load(W, id, pileId, kg) {
  const h = instOf(W, id, 'hopper'); if (!W.units[id]) return no('unknown_robot', 'there is no robot called ' + id); if (!h) return no('no_hopper', 'there is no hopper to load');
  if (W.piles[pileId] === undefined) return no('unknown_pile', 'there is no pile called ' + pileId); if (badKg(kg)) return no('bad_amount', 'stone is counted in whole kg');
  if (W.piles[pileId] < kg) return no('pile_short', 'the pile has only ' + W.piles[pileId] + ' kg'); if (h.kg + kg > PARTS.hopper.capacity) return no('hopper_full', 'the hopper has room for only ' + (PARTS.hopper.capacity - h.kg) + ' kg');
  W.piles[pileId] -= kg; h.kg += kg; return { ok: true, kg, hopper: h.kg, pile: W.piles[pileId] };
}
/* THE SCOOP: dig takes what the bucket has room for from a pile (never more than the pile has); the stone is then IN THE SCOOP, counted there while it is carried;
   tip lets all of it fall into the robot's own hopper (or, for a team, into the hopper of the unit named); spill puts it on the ground as loose counted stone (a miss). Nothing is made, nothing is lost. */
function dig(W, id, pileId) {
  if (!W.units[id]) return no('unknown_robot', 'there is no robot called ' + id); const sc = instOf(W, id, 'scoop'); if (!sc) return no('no_scoop', 'there is no scoop to dig with');
  if (W.piles[pileId] === undefined) return no('unknown_pile', 'there is no pile called ' + pileId); const room = PARTS.scoop.capacity - sc.kg; if (room <= 0) return no('scoop_full', 'the scoop is full');
  if (W.piles[pileId] <= 0) return no('pile_empty', 'the pile is empty'); const kg = Math.min(room, W.piles[pileId]); W.piles[pileId] -= kg; sc.kg += kg; return { ok: true, kg, scoop: sc.kg, pile: W.piles[pileId] };
}
function tip(W, id, into) {
  if (!W.units[id]) return no('unknown_robot', 'there is no robot called ' + id); const sc = instOf(W, id, 'scoop'); if (!sc) return no('no_scoop', 'there is no scoop to tip');
  if (into !== undefined && !W.units[into]) return no('unknown_unit', 'there is nothing called ' + into);   /* into: another robot's (or a trailer's) hopper, for a team: one robot loads, another carries */
  const h = instOf(W, into === undefined ? id : into, 'hopper'); if (!h) return no('no_hopper', 'there is no hopper to tip into'); if (sc.kg <= 0) return no('scoop_empty', 'the scoop is empty');
  if (h.kg + sc.kg > PARTS.hopper.capacity) return no('hopper_full', 'the hopper has room for only ' + (PARTS.hopper.capacity - h.kg) + ' kg');
  const kg = sc.kg; sc.kg = 0; h.kg += kg; return { ok: true, kg, hopper: h.kg };
}
function spill(W, id) {
  if (!W.units[id]) return no('unknown_robot', 'there is no robot called ' + id); const sc = instOf(W, id, 'scoop'); if (!sc) return no('no_scoop', 'there is no scoop'); if (sc.kg <= 0) return no('scoop_empty', 'the scoop is empty');
  const kg = sc.kg; sc.kg = 0; W.ground.push({ kg, packed: false, by: id, spilt: true }); return { ok: true, kg, drop: W.ground.length - 1 };
}
function unload(W, id, pileId, kg) {
  const h = instOf(W, id, 'hopper'); if (!W.units[id]) return no('unknown_robot', 'there is no robot called ' + id); if (!h) return no('no_hopper', 'there is no hopper to unload');
  if (W.piles[pileId] === undefined) return no('unknown_pile', 'there is no pile called ' + pileId); if (badKg(kg)) return no('bad_amount', 'stone is counted in whole kg');
  if (h.kg < kg) return no('hopper_short', 'the hopper has only ' + h.kg + ' kg');
  h.kg -= kg; W.piles[pileId] += kg; return { ok: true, kg, hopper: h.kg, pile: W.piles[pileId] };
}
/* the hopper a robot's spreader is fed from: its own, or the one on the trailer it tows */
function hopperFor(W, id) { const u = W.units[id]; if (!u) return null; const own = instOf(W, id, 'hopper'); if (own) return { on: id, inst: own }; if (u.tows) { const t = instOf(W, u.tows, 'hopper'); if (t) return { on: u.tows, inst: t }; } return null; }
/* the robot has driven `metres` with the spreader running. The meter drops RATE kg for every metre, in whole kg; what it drops leaves the hopper and lies on the ground. */
function spread(W, id, metres) {
  const u = W.units[id]; if (!u) return no('unknown_robot', 'there is no robot called ' + id);
  const sp = instOf(W, id, 'spreader'); if (!sp) return no('no_spreader', 'the ' + FRAMES[u.kind].name + ' has no spreader');
  if (!(metres >= 0) || !Number.isFinite(metres)) return no('bad_distance', 'the distance driven must be a number');
  const hp = hopperFor(W, id); if (!hp) return no('no_hopper', 'no hopper on the ' + FRAMES[u.kind].name + ' or its trailer: the spreader has nothing to drop');
  if (hp.inst.kg <= 0) return no('hopper_empty', 'the hopper is empty');
  const odo = sp.odo + metres, due = Math.floor(odo * PARTS.spreader.rate + 1e-9) - sp.out, kg = Math.min(due, hp.inst.kg);
  sp.odo = odo; if (kg <= 0) return { ok: true, kg: 0, hopper: hp.inst.kg };
  hp.inst.kg -= kg; sp.out += kg; if (kg < due) sp.odo = sp.out / PARTS.spreader.rate;   /* the hopper ran out part way: the meter stops where the stone did */
  W.ground.push({ kg, packed: false, by: id }); return { ok: true, kg, hopper: hp.inst.kg, drop: W.ground.length - 1 };
}
/* the drum has rolled over one drop: it is packed. The count does not change. */
function compact(W, i) { const g = W.ground[i]; if (!g) return no('unknown_drop', 'there is no stone there'); if (g.packed) return no('already_packed', 'that length is already packed'); g.packed = true; return { ok: true, kg: g.kg }; }
function totals(W) { let piles = 0, hoppers = 0, scoops = 0, ground = 0, packed = 0; for (const k in W.piles) piles += W.piles[k]; for (const id in W.units) for (const m in W.units[id].fitted) { const q = W.units[id].fitted[m]; if (q.part === 'scoop') scoops += q.kg || 0; else hoppers += q.kg || 0; } for (const g of W.ground) { ground += g.kg; if (g.packed) packed += g.kg; }
  return { piles, hoppers, scoops, ground, packed, all: piles + hoppers + scoops + ground, origin: W.origin }; }
function audit(W) {
  const bad = [], t = totals(W); if (t.all !== t.origin) bad.push('stone is not conserved: ' + t.all + ' kg against ' + t.origin + ' kg at the start');
  for (const k in W.piles) if (!isInt(W.piles[k]) || W.piles[k] < 0) bad.push('pile ' + k + ' holds ' + W.piles[k]);
  for (const g of W.ground) if (!isInt(g.kg) || g.kg <= 0) bad.push('a drop of ' + g.kg + ' kg');
  for (const id in W.units) { const u = W.units[id], F = FRAMES[u.kind]; if (loadOf(u) > F.carry) bad.push(id + ' carries more than its safe payload'); if (tipOf(u) > F.tip + 1e-9) bad.push(id + ' is past its tip limit');
    for (const m in u.fitted) { const q = u.fitted[m], p = PARTS[q.part], mt = mountOf(u.kind, m); if (!mt || mt.size !== p.size) bad.push(id + ' ' + m + ' holds a part of the wrong size'); if (q.kg !== undefined && (!isInt(q.kg) || q.kg < 0 || q.kg > p.capacity)) bad.push(id + ' hopper holds ' + q.kg);
      for (const j in q.j) if (!(q.j[j].x >= p.joints[j][0] - 1e-9 && q.j[j].x <= p.joints[j][1] + 1e-9)) bad.push(id + ' ' + q.part + ' joint ' + j + ' is past its stop'); }
    if (u.tows && (!W.units[u.tows] || W.units[u.tows].towedBy !== id)) bad.push(id + ' tows a trailer that is not hitched to it'); if (u.tows && !instOf(W, id, 'tow_hitch')) bad.push(id + ' tows without a hitch'); }
  return bad;
}

/* ---------------- joints: a goal inside the limits, reached at the joint's own speed ---------------- */
function setJoint(W, id, partId, joint, goal) { const q = instOf(W, id, partId), p = PARTS[partId]; if (!q || !p || !p.joints[joint] || !Number.isFinite(goal)) return no('no_joint', 'there is no such joint'); const d = p.joints[joint]; q.j[joint].g = clamp(goal, d[0], d[1]); return { ok: true, goal: q.j[joint].g }; }
function stepJoints(W, dt) { if (!(dt > 0)) return; for (const id in W.units) for (const m in W.units[id].fitted) { const q = W.units[id].fitted[m], p = PARTS[q.part]; for (const j in q.j) { const d = p.joints[j], s = q.j[j], mv = d[2] * dt; s.x = clamp(Math.abs(s.g - s.x) <= mv ? s.g : s.x + Math.sign(s.g - s.x) * mv, d[0], d[1]); } } }
const jointOf = (W, id, partId, joint) => { const q = instOf(W, id, partId); return q && q.j[joint] ? q.j[joint].x : null; };

/* ---------------- which robot takes which part (atlas sheet 04's table, for our robots) ---------------- */
/* one row per part, one cell per robot kind, each tried on a bare robot: { ok, mount } or { ok: false, why, text, trailer: true when it can ride on a trailer behind that robot instead } */
function compat() {
  const rows = [];
  for (const pid of Object.keys(PARTS)) { const row = { part: pid, name: PARTS[pid].name, cells: {} };
    for (const k of ROBOT_KINDS) { const W = create(); addRobot(W, 'r', k); const r = place(W, 'r', pid); let cell = r.ok ? { ok: true, mount: r.mount } : { ok: false, why: r.why, text: r.text, trailer: false };
      if (!r.ok && PARTS[pid].towable) { const W2 = create(); addRobot(W2, 'r', k); addTrailer(W2, 't'); cell.trailer = place(W2, 'r', 'tow_hitch').ok && hitchTrailer(W2, 'r', 't').ok && place(W2, 't', pid).ok; }
      row.cells[k] = cell; }
    rows.push(row); }
  { const row = { part: 'trailer', name: 'Small trailer (towed)', cells: {} }; for (const k of ROBOT_KINDS) { const W = create(); addRobot(W, 'r', k); addTrailer(W, 't'); const a = place(W, 'r', 'tow_hitch'), b = a.ok ? hitchTrailer(W, 'r', 't') : a; row.cells[k] = b.ok ? { ok: true, mount: 'towed' } : { ok: false, why: b.why, text: b.text, trailer: false }; } rows.push(row); }
  return rows;
}
function compatText() { const pad = (s, n) => (s + ' '.repeat(n)).slice(0, n); return [pad('part', 24) + ROBOT_KINDS.map(k => pad(FRAMES[k].name, 14)).join('')].concat(compat().map(r => pad(r.name, 24) + ROBOT_KINDS.map(k => { const c = r.cells[k]; return pad(c.ok ? 'yes' : c.trailer ? 'on a trailer' : 'no', 14); }).join(''))).join('\n'); }

/* ---------------- the page's flag: &fit=hopper,spreader or &fit=roller:hopper,collector:hitch,collector:trailer ---------------- */
/* a list of { kind, part } (part 'trailer' = hitch a trailer). No robot named = the roller. Unknown words are ignored (the head parts' words belong to mounts_model.js). */
function fromFlag(s) {
  const out = []; for (const w0 of String(s || '').split(',')) { const w = w0.trim().toLowerCase(); if (!w) continue; const i = w.indexOf(':'), kind = i < 0 ? 'roller' : kindOf(w.slice(0, i)), part = WORDS[i < 0 ? w : w.slice(i + 1)]; if (!kind || FRAMES[kind].towed || !part) continue; if (!out.some(o => o.kind === kind && o.part === part)) out.push({ kind, part }); }
  return out;
}
/* fit a flag's list by the rules. Each robot is the unit named after its kind; its trailer is '<kind>_trailer'. Hitches go on first, then trailers, then the rest in the order given.
   A part refused on the robot that can ride on a trailer goes on that robot's trailer, when it tows one. Returns one result per entry: { kind, part, ok, on, mount } or { kind, part, ok: false, why, text }. */
function applyFlag(W, list) {
  const order = list.filter(f => f.part === 'tow_hitch').concat(list.filter(f => f.part === 'trailer'), list.filter(f => f.part !== 'tow_hitch' && f.part !== 'trailer')), res = [];
  for (const f of order) { addRobot(W, f.kind, f.kind); let r;
    if (f.part === 'trailer') { const tid = f.kind + '_trailer'; addTrailer(W, tid); r = hitchTrailer(W, f.kind, tid); if (r.ok) r = { ok: true, on: tid, mount: 'towed' }; else if (!W.units[tid].towedBy) delete W.units[tid]; }
    else { r = place(W, f.kind, f.part); const u = W.units[f.kind]; if (!r.ok && PARTS[f.part].towable && u.tows) { const r2 = place(W, u.tows, f.part); if (r2.ok) r = Object.assign(r2, { refusedOnRobot: r.text }); } }
    res.push(Object.assign({ kind: f.kind, part: f.part }, r)); }
  return res;
}

const api = { SIZES, FRAMES, ROBOT_KINDS, ROAD_MOUNTS, PARTS, WORDS, HEAD_MASS, HOPPER_KG, RATE, kindOf, mountsOf, mountOf, mountsFor, partsList, fullOf,
  create, addRobot, addTrailer, canFit, fit, unfit, place, fittedOf, instOf, loadOf, tipOf, canHitch, hitchTrailer, unhitch,
  addPile, load, unload, dig, tip, spill, SCOOP_KG, hopperFor, spread, compact, totals, audit, setJoint, stepJoints, jointOf, compat, compatText, fromFlag, applyFlag };
root.LI_ROAD_MODEL = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

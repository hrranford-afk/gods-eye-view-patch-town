// Locked test for PART 2 (rack.js): the tool inventory and rack-slot ledger. Do not edit to make a broken version pass.
// Loads only mounts.js and rack.js. Pure: no files, no network, no timers, no built-in random
// (a seeded generator lives inside this file).
const M = require('../mounts.js');
const R = require('../rack.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
const cp = (o) => JSON.parse(JSON.stringify(o));
let groups = 0;
function pass(msg) { groups++; console.log('PASS: ' + msg); }
function deepFreeze(o) { if (o && typeof o === 'object') { Object.freeze(o); Object.values(o).forEach(deepFreeze); } return o; }

check(R && ['createRack', 'restoreRack', 'audit', 'counts'].every((k) => typeof R[k] === 'function'), 'createRack, restoreRack, audit and counts must be exported');
check(R.MAX_SLOTS === 12 && J(R.CONDITIONS) === J(['good', 'worn', 'broken']), 'MAX_SLOTS must be 12 and CONDITIONS good, worn, broken');
check(J(R.CLASSES) === J(M.TOOL_CLASSES.concat(['reducer'])), 'CLASSES must be the 22 tool classes then the reducer');

// ---------- places and helpers ----------
const cr = (c) => ({ kind: 'crate', crate: c });
const rk = (s) => ({ kind: 'rack', slot: s });
const on = (r, m, role) => ({ kind: 'robot', robot: r, mount: m, role: role || 'tool' });
const TR = { kind: 'transit' };
const W = { crateAtWorkshop: true };

// fixture: 4 slots, crates c1 (delivered) and c2 (not delivered), robots rS (frame S) and rM (frame M)
function mk() {
  const L = R.createRack({ slots: ['s1', 's2', 's3', 's4'], cause: 'test rack' });
  const o = (fn, a) => { L[fn](Object.assign({ cause: 'set up' }, a)); };
  o('addCrate', { id: 'c1', delivered: true }); o('addCrate', { id: 'c2', delivered: false });
  o('addRobot', { id: 'rS', frame: 'S', serial: 'SN-001' }); o('addRobot', { id: 'rM', frame: 'M', serial: 'SN-002' });
  const part = (id, cls, at, condition) => o('addPart', { id, class: cls, condition: condition || 'good', at });
  part('jaw1', 'jaw', on('rS', 'W1')); part('blade1', 'blade', on('rS', 'F1')); part('basket1', 'basket', on('rS', 'D1'));
  part('red1', 'reducer', on('rM', 'W2', 'adapter')); part('jaw2', 'jaw', on('rM', 'W2'), 'worn'); part('hblade1', 'heavy_blade', on('rM', 'F2'));
  part('grap1', 'grapple', rk('s1')); part('scoop1', 'scoop', rk('s3'));
  part('hook1', 'hook', cr('c1')); part('tamp1', 'tamper', cr('c1')); part('gant1', 'gantry', cr('c1')); part('trl1', 'trailer', cr('c1'));
  part('plant1', 'planter', cr('c2'));
  return L;
}
function snapOf(L) { return J(L.snapshot()); }
function inv(L, label) {
  R.audit(L);
  const s = L.snapshot(), c = L.counts();
  const ids = new Set(s.parts.map((p) => p.id));
  check(ids.size === s.parts.length, label + ': a part id must never be listed twice');
  const used = new Set(); const by = { crate: 0, rack: 0, robot: 0, transit: 0 };
  for (const p of s.parts) {
    by[p.place.kind]++;
    check(by[p.place.kind] !== undefined && p.mass === M.massOf(p.class), label + ': a part must keep the mass of its class');
    if (p.place.kind === 'rack' || p.place.kind === 'robot') { const k = J(p.place); check(!used.has(k), label + ': two parts must never share one place ' + k); used.add(k); }
  }
  check(c.parts === s.parts.length && c.crate === by.crate && c.rack === by.rack && c.robot === by.robot && c.transit === by.transit && c.crate + c.rack + c.robot + c.transit === c.parts, label + ': every part must be in exactly one place and the counts must add up, got ' + J(c));
  check(c.slots === s.slots.length && c.freeSlots === s.slots.length - by.rack && c.claims === s.claims.length, label + ': slots, free slots and claims must be counted');
  check(s.log.every((e, i) => e.n === i + 1 && typeof e.cause === 'string' && e.cause.trim() && typeof e.type === 'string'), label + ': the log must be numbered 1, 2, 3 with no gaps and every entry needs a cause');
}
function plain(e) { return e instanceof Error && e.name === 'Error' && typeof e.message === 'string' && e.message.length > 6; }
function refuse(L, fn, why, word) {
  const before = snapOf(L), n = L.log().length;
  let err = null;
  try { fn(); } catch (e) { err = e; }
  check(err !== null, 'must refuse: ' + why);
  check(plain(err), 'the refusal must be a plain Error with a plain reason (' + why + '), got ' + (err && err.name) + ': ' + (err && err.message));
  check(snapOf(L) === before, 'a refused call must change nothing (' + why + ')');
  check(L.log().length === n, 'a refused call must write nothing in the log (' + why + ')');
  if (word) check(err.message.toLowerCase().indexOf(word) >= 0, 'the reason for (' + why + ') must mention "' + word + '", got: ' + err.message);
  return err.message;
}
function ok(L, fn, label) {
  const n = L.log().length;
  const r = fn();
  check(L.log().length === n + 1, (label || 'call') + ': one successful call must add exactly one log entry');
  inv(L, label || 'call');
  return r;
}
const C = (a) => Object.assign({ cause: 'test' }, a);
function reserveArgs(o) { return Object.assign({ job: 'j1', robot: 'rS', mount: 'W1', slot: 's2', oldTool: 'jaw1', newTool: 'grap1' }, o || {}); }

// ===================================================================== creation
{
  const L = R.createRack({ slots: ['a', 'b'], cause: 'first' });
  check(L.log().length === 1 && L.log()[0].n === 1 && L.log()[0].type === 'create' && L.log()[0].cause === 'first', 'a new rack must have one log entry: #1 create with its cause');
  check(J(L.counts()) === J({ parts: 0, crate: 0, rack: 0, robot: 0, transit: 0, slots: 2, freeSlots: 2, claims: 0, classes: {} }), 'a new rack has no parts, got ' + J(L.counts()));
  check(J(L.slots()) === J([{ slot: 'a', part: null, reservedBy: null }, { slot: 'b', part: null, reservedBy: null }]), 'slots must be listed in the order given, empty and unreserved');
  check(L.robots().length === 0 && L.parts().length === 0 && L.crates().length === 0 && L.claims().length === 0, 'a new rack has no robots, parts, crates or claims');
  check(R.counts(L) === undefined || J(R.counts(L)) === J(L.counts()), 'counts(ledger) must equal ledger.counts()');
  const names = (n) => Array.from({ length: n }, (_, i) => 's' + i);
  check(R.createRack({ slots: names(12), cause: 'x' }).slots().length === 12 && R.createRack({ slots: [], cause: 'x' }).slots().length === 0, 'a rack may have 0 to 12 slots');
  for (const [name, a] of [['no arguments', undefined], ['null', null], ['no cause', { slots: ['a'] }], ['a blank cause', { slots: ['a'], cause: ' ' }], ['a number cause', { slots: ['a'], cause: 4 }], ['no slots', { cause: 'x' }], ['slots not a list', { slots: 'a', cause: 'x' }], ['13 slots', { slots: names(13), cause: 'x' }], ['a duplicate slot', { slots: ['a', 'a'], cause: 'x' }], ['a bad slot name', { slots: ['a b'], cause: 'x' }], ['a number slot', { slots: [3], cause: 'x' }], ['an empty slot name', { slots: [''], cause: 'x' }]]) {
    let e = null; try { R.createRack(a); } catch (x) { e = x; }
    check(plain(e), 'createRack must refuse with a plain reason: ' + name + (e ? '' : ' (it did not refuse)'));
  }
  const slots = ['a', 'b']; const L2 = R.createRack({ slots, cause: 'copy' }); slots.push('c'); slots[0] = 'z';
  check(J(L2.slots().map((s) => s.slot)) === J(['a', 'b']), 'the rack must keep its own copy of the slots it was given');
  const fz = deepFreeze({ slots: ['a'], cause: 'frozen' });
  check(R.createRack(fz).slots().length === 1, 'createRack must accept frozen arguments');
  pass('createRack: 0 to 12 plain-named slots, a named cause, own copies');
}

// ===================================================================== setup views
{
  const L = mk();
  inv(L, 'fixture');
  check(J(L.robot('rS')) === J({ id: 'rS', frame: 'S', serial: 'SN-001', wear: 0, mass: 4, budget: 4, mounts: [{ mount: 'W1', tool: 'jaw1', adapter: null }, { mount: 'F1', tool: 'blade1', adapter: null }, { mount: 'D1', tool: 'basket1', adapter: null }, { mount: 'H1', tool: null, adapter: null }], reservedBy: null }), 'the robot view of rS is wrong: ' + J(L.robot('rS')));
  check(J(L.robot('rM')) === J({ id: 'rM', frame: 'M', serial: 'SN-002', wear: 0, mass: 5, budget: 9, mounts: [{ mount: 'W2', tool: 'jaw2', adapter: 'red1' }, { mount: 'F2', tool: 'hblade1', adapter: null }, { mount: 'D2', tool: null, adapter: null }, { mount: 'H1', tool: null, adapter: null }], reservedBy: null }), 'the robot view of rM is wrong (the reducer counts in the mass): ' + J(L.robot('rM')));
  check(J(L.part('jaw2')) === J({ id: 'jaw2', class: 'jaw', mass: 1, condition: 'worn', place: on('rM', 'W2'), claimedBy: null }), 'the part view is wrong: ' + J(L.part('jaw2')));
  check(J(L.part('red1').place) === J(on('rM', 'W2', 'adapter')) && L.part('red1').mass === 1, 'the reducer is a part of mass 1 in the adapter place');
  check(J(L.where('grap1')) === J(rk('s1')) && J(L.where('hook1')) === J(cr('c1')) && L.where('nobody') === null && L.part('nobody') === null && L.robot('nobody') === null && L.slot('nobody') === null && L.crate('nobody') === null && L.claim('nobody') === null, 'where and the views must give null for an unknown name');
  check(J(L.slots()) === J([{ slot: 's1', part: 'grap1', reservedBy: null }, { slot: 's2', part: null, reservedBy: null }, { slot: 's3', part: 'scoop1', reservedBy: null }, { slot: 's4', part: null, reservedBy: null }]), 'the slot views are wrong: ' + J(L.slots()));
  check(J(L.crates()) === J([{ id: 'c1', delivered: true, parts: ['hook1', 'tamp1', 'gant1', 'trl1'] }, { id: 'c2', delivered: false, parts: ['plant1'] }]), 'the crate views are wrong: ' + J(L.crates()));
  check(J(L.counts()) === J({ parts: 13, crate: 5, rack: 2, robot: 6, transit: 0, slots: 4, freeSlots: 2, claims: 0, classes: { basket: 1, blade: 1, gantry: 1, grapple: 1, heavy_blade: 1, hook: 1, jaw: 2, planter: 1, reducer: 1, scoop: 1, tamper: 1, trailer: 1 } }), 'the counts are wrong: ' + J(L.counts()));
  check(J(Object.keys(L.counts().classes)) === J(Object.keys(L.counts().classes).sort()), 'the class counts must be listed in sorted order');
  check(L.parts().length === 13 && L.parts()[0].id === 'jaw1' && L.parts()[12].id === 'plant1', 'parts must be listed in the order they were added');
  check(L.robots().map((r) => r.id).join() === 'rS,rM', 'robots must be listed in the order they were added');
  check(L.log().length === 1 + 2 + 2 + 13 && L.log().map((e) => e.type).slice(0, 6).join() === 'create,crate,crate,robot,robot,add', 'the fixture must log create, crate, robot and add entries in order');
  check(R.audit(L) === true, 'audit must return true for a good ledger');
  // views are copies
  const rv = L.robot('rS'); rv.wear = 99; rv.mounts[0].tool = 'x';
  const pv = L.part('jaw1'); pv.place.robot = 'x'; pv.condition = 'broken';
  L.slots()[0].part = 'x'; L.crates()[0].parts.pop(); L.parts().pop(); L.log().pop(); L.counts().classes.jaw = 99; L.snapshot().parts.pop(); L.where('grap1').slot = 'zz';
  check(L.robot('rS').wear === 0 && L.robot('rS').mounts[0].tool === 'jaw1' && L.part('jaw1').condition === 'good' && L.part('jaw1').place.robot === 'rS' && L.slots()[0].part === 'grap1' && L.crates()[0].parts.length === 4 && L.parts().length === 13 && L.counts().classes.jaw === 2 && L.snapshot().parts.length === 13 && J(L.where('grap1')) === J(rk('s1')), 'changing anything a view returned must never change the ledger');
  pass('setup and views: robots with mass and budget, parts, slots, crates, sorted class counts, copies only');
}

// ===================================================================== setup refusals
{
  const L = mk();
  const cases = [
    ['addCrate without a cause', () => L.addCrate({ id: 'c3', delivered: true })], ['addCrate blank cause', () => L.addCrate({ id: 'c3', delivered: true, cause: '  ' })],
    ['addCrate no argument', () => L.addCrate()], ['addCrate null', () => L.addCrate(null)], ['addCrate bad name', () => L.addCrate(C({ id: 'a b', delivered: true }))], ['addCrate twice', () => L.addCrate(C({ id: 'c1', delivered: true }))],
    ['addCrate text delivered', () => L.addCrate(C({ id: 'c3', delivered: 'yes' }))], ['addCrate missing delivered', () => L.addCrate(C({ id: 'c3' }))],
    ['deliverCrate unknown', () => L.deliverCrate(C({ crate: 'zz', witness: W }))], ['deliverCrate already delivered', () => L.deliverCrate(C({ crate: 'c1', witness: W }))],
    ['deliverCrate no witness', () => L.deliverCrate(C({ crate: 'c2' }))], ['deliverCrate false witness', () => L.deliverCrate(C({ crate: 'c2', witness: { crateAtWorkshop: false } }))],
    ['deliverCrate text witness', () => L.deliverCrate(C({ crate: 'c2', witness: { crateAtWorkshop: 'true' } }))], ['deliverCrate number witness', () => L.deliverCrate(C({ crate: 'c2', witness: { crateAtWorkshop: 1 } }))],
    ['deliverCrate null witness', () => L.deliverCrate(C({ crate: 'c2', witness: null }))], ['deliverCrate array witness', () => L.deliverCrate(C({ crate: 'c2', witness: [true] }))], ['deliverCrate other key', () => L.deliverCrate(C({ crate: 'c2', witness: { delivered: true } }))],
    ['addRobot bad name', () => L.addRobot(C({ id: '', frame: 'S', serial: 'q' }))], ['addRobot twice', () => L.addRobot(C({ id: 'rS', frame: 'S', serial: 'q' }))], ['addRobot unknown frame', () => L.addRobot(C({ id: 'rX', frame: 'L', serial: 'q' }))],
    ['addRobot no serial', () => L.addRobot(C({ id: 'rX', frame: 'S' }))], ['addRobot bad serial', () => L.addRobot(C({ id: 'rX', frame: 'S', serial: 'a b' }))], ['addRobot duplicate serial', () => L.addRobot(C({ id: 'rX', frame: 'S', serial: 'SN-001' }))],
    ['wearRobot unknown', () => L.wearRobot(C({ robot: 'zz', points: 1 }))], ['wearRobot zero', () => L.wearRobot(C({ robot: 'rS', points: 0 }))], ['wearRobot negative', () => L.wearRobot(C({ robot: 'rS', points: -2 }))],
    ['wearRobot fractional', () => L.wearRobot(C({ robot: 'rS', points: 1.5 }))], ['wearRobot text', () => L.wearRobot(C({ robot: 'rS', points: '2' }))],
    ['addPart no cause', () => L.addPart({ id: 'p1', class: 'jaw', condition: 'good', at: rk('s2') })], ['addPart bad id', () => L.addPart(C({ id: 'p 1', class: 'jaw', condition: 'good', at: rk('s2') }))], ['addPart duplicate id', () => L.addPart(C({ id: 'jaw1', class: 'jaw', condition: 'good', at: rk('s2') }))],
    ['addPart unknown class', () => L.addPart(C({ id: 'p1', class: 'laser', condition: 'good', at: rk('s2') }))], ['addPart bad condition', () => L.addPart(C({ id: 'p1', class: 'jaw', condition: 'shiny', at: rk('s2') }))], ['addPart no place', () => L.addPart(C({ id: 'p1', class: 'jaw', condition: 'good' }))],
    ['addPart unknown crate', () => L.addPart(C({ id: 'p1', class: 'jaw', condition: 'good', at: cr('zz') }))], ['addPart unknown slot', () => L.addPart(C({ id: 'p1', class: 'jaw', condition: 'good', at: rk('zz') }))],
    ['addPart occupied slot', () => L.addPart(C({ id: 'p1', class: 'jaw', condition: 'good', at: rk('s1') }))], ['addPart unknown robot', () => L.addPart(C({ id: 'p1', class: 'jaw', condition: 'good', at: on('zz', 'W1') }))],
    ['addPart robot without that mount', () => L.addPart(C({ id: 'p1', class: 'jaw', condition: 'good', at: on('rS', 'W2') }))], ['addPart adapter on a non-W2 mount', () => L.addPart(C({ id: 'p1', class: 'reducer', condition: 'good', at: on('rM', 'F2', 'adapter') }))],
    ['addPart occupied robot mount', () => L.addPart(C({ id: 'p1', class: 'grapple', condition: 'good', at: on('rS', 'W1') }))], ['addPart reducer as a tool', () => L.addPart(C({ id: 'p1', class: 'reducer', condition: 'good', at: on('rM', 'D2') }))],
    ['addPart jaw in an adapter place', () => L.addPart(C({ id: 'p1', class: 'jaw', condition: 'good', at: on('rM', 'W2', 'adapter') }))], ['addPart second reducer', () => L.addPart(C({ id: 'p1', class: 'reducer', condition: 'good', at: on('rM', 'W2', 'adapter') }))],
    ['addPart wrong mount class', () => L.addPart(C({ id: 'p1', class: 'blade', condition: 'good', at: on('rS', 'H1') }))], ['addPart place with an extra key', () => L.addPart(C({ id: 'p1', class: 'jaw', condition: 'good', at: { kind: 'rack', slot: 's2', x: 1 } }))],
    ['addPart crate place with an extra key', () => L.addPart(C({ id: 'p1', class: 'jaw', condition: 'good', at: { kind: 'crate', crate: 'c1', x: 1 } }))],
    ['addPart robot place with an unknown role', () => L.addPart(C({ id: 'p1', class: 'trailer', condition: 'good', at: { kind: 'robot', robot: 'rS', mount: 'H1', role: 'boss' } }))],
    ['addPart place as text', () => L.addPart(C({ id: 'p1', class: 'jaw', condition: 'good', at: 's2' }))], ['addPart place unknown kind', () => L.addPart(C({ id: 'p1', class: 'jaw', condition: 'good', at: { kind: 'shed' } }))],
    ['addPart robot place without a role', () => L.addPart(C({ id: 'p1', class: 'trailer', condition: 'good', at: { kind: 'robot', robot: 'rS', mount: 'H1' } }))], ['addPart robot place with a drive bay', () => L.addPart(C({ id: 'p1', class: 'trailer', condition: 'good', at: { kind: 'robot', robot: 'rS', mount: 'B1', role: 'tool' } }))],
    ['setCondition unknown part', () => L.setCondition(C({ part: 'zz', condition: 'worn' }))], ['setCondition bad condition', () => L.setCondition(C({ part: 'jaw1', condition: 'shiny' }))], ['setCondition unchanged', () => L.setCondition(C({ part: 'jaw1', condition: 'good' }))],
    ['release unknown job', () => L.release(C({ job: 'zz' }))]
  ];
  for (const [name, fn] of cases) refuse(L, fn, name);
  // a robot of frame M without a reducer cannot take a W1 tool on its wrist; with the reducer it can
  ok(L, () => L.addRobot(C({ id: 'rM2', frame: 'M', serial: 'SN-003' })), 'addRobot rM2');
  refuse(L, () => L.addPart(C({ id: 'p9', class: 'jaw', condition: 'good', at: on('rM2', 'W2') })), 'a W1 tool on W2 without the reducer', 'reducer');
  ok(L, () => L.addRobot(C({ id: 'rM3', frame: 'M', serial: 'SN-004' })), 'addRobot rM3');
  refuse(L, () => L.addPart(C({ id: 'red9', class: 'reducer', condition: 'good', at: on('rM3', 'W2') })), 'a reducer in a tool place', 'adapter');
  refuse(L, () => L.addPart(C({ id: 'jaw9', class: 'jaw', condition: 'good', at: on('rM3', 'W2', 'adapter') })), 'a tool in an adapter place');
  ok(L, () => L.addPart(C({ id: 'red2', class: 'reducer', condition: 'good', at: on('rM2', 'W2', 'adapter') })), 'addPart red2');
  ok(L, () => L.addPart(C({ id: 'p9', class: 'jaw', condition: 'good', at: on('rM2', 'W2') })), 'addPart p9 with the reducer');
  check(L.robot('rM2').mass === 2, 'the reducer and the jaw both count in the robot mass');
  check(/mismatch/.test(refuse(L, () => L.addPart(C({ id: 'p10', class: 'blade', condition: 'good', at: on('rM2', 'F2') })), 'a small blade on F2')), 'a mount class mismatch must be named in the reason');
  refuse(L, () => L.addPart(C({ id: 'p10', class: 'jaw', condition: 'good', at: on('rM2', 'W1') })), 'a W1 mount on frame M', 'mount');
  // success cases of the setup calls
  ok(L, () => L.deliverCrate(C({ crate: 'c2', witness: W })), 'deliver c2');
  check(L.crate('c2').delivered === true && L.log()[L.log().length - 1].type === 'deliver', 'a crate must be delivered after deliverCrate');
  refuse(L, () => L.deliverCrate(C({ crate: 'c2', witness: W })), 'delivering twice');
  ok(L, () => L.wearRobot(C({ robot: 'rS', points: 3 })), 'wear');
  ok(L, () => L.wearRobot(C({ robot: 'rS', points: 2 })), 'wear again');
  check(L.robot('rS').wear === 5, 'wear must add up, got ' + L.robot('rS').wear);
  ok(L, () => L.setCondition(C({ part: 'jaw1', condition: 'broken' })), 'condition');
  check(L.part('jaw1').condition === 'broken', 'the condition must change');
  ok(L, () => L.addPart(C({ id: 'q1', class: 'saddle', condition: 'worn', at: TR })), 'a part may be added in transit');
  check(L.counts().transit === 1, 'a part added in transit must be counted in transit');
  const fz = deepFreeze({ id: 'q2', class: 'cradle', condition: 'good', at: rk('s2'), cause: 'frozen' });
  ok(L, () => L.addPart(fz), 'frozen arguments');
  pass('setup calls: every bad argument refused with a plain reason and no change, the reducer rule, wear and condition');
}

// ===================================================================== place and remove
{
  const L = mk();
  refuse(L, () => L.place({ part: 'grap1', to: rk('s2') }), 'place without a cause');
  refuse(L, () => L.place(C({ part: 'zz', to: rk('s2') })), 'an unknown part');
  refuse(L, () => L.place(C({ part: 'grap1', to: rk('zz') })), 'an unknown slot');
  refuse(L, () => L.place(C({ part: 'grap1', to: cr('zz') })), 'an unknown crate');
  refuse(L, () => L.place(C({ part: 'grap1', to: 's2' })), 'a text place');
  refuse(L, () => L.place(C({ part: 'grap1', to: rk('s1') })), 'the same place', 'already');
  refuse(L, () => L.place(C({ part: 'grap1', to: rk('s3') })), 'an occupied slot', 'not empty');
  refuse(L, () => L.place(C({ part: 'plant1', to: rk('s2') })), 'a part in a crate that has not been delivered', 'delivered');
  refuse(L, () => L.place(C({ part: 'grap1', to: cr('c2') })), 'a part into a crate that has not been delivered', 'delivered');
  refuse(L, () => L.place(C({ part: 'jaw1', to: rk('s2') })), 'a tool taken off a robot without a job', 'swap job');
  refuse(L, () => L.place(C({ part: 'grap1', to: on('rS', 'H1') })), 'a tool put on a robot without a job', 'swap job');
  refuse(L, () => L.place(C({ part: 'hook1', to: on('rS', 'H1') })), 'a tool from a crate put on a robot without a job', 'swap job');
  refuse(L, () => L.place(C({ part: 'grap1', to: rk('s2'), by: 'nope' })), 'a job that does not exist', 'job');
  refuse(L, () => L.place(C({ part: 'grap1', to: rk('s2'), by: 7 })), 'a job that is not a name');
  refuse(L, () => L.place(C({ part: 'grap1', to: rk('s2'), by: null })), 'a null job');
  // plain moves that are allowed
  const r = ok(L, () => L.place(C({ part: 'grap1', to: rk('s2') })), 'rack to rack');
  check(r.ok === true && J(r.from) === J(rk('s1')) && J(r.to) === J(rk('s2')), 'place must return ok, from and to');
  check(J(L.where('grap1')) === J(rk('s2')) && L.slot('s1').part === null && L.slot('s2').part === 'grap1', 'a part must leave its old slot and fill the new one');
  ok(L, () => L.place(C({ part: 'hook1', to: rk('s1') })), 'crate to rack');
  ok(L, () => L.place(C({ part: 'scoop1', to: cr('c1') })), 'rack to crate');
  ok(L, () => L.place(C({ part: 'grap1', to: TR })), 'rack to transit');
  check(L.counts().transit === 1 && L.slot('s2').part === null, 'a part in transit has left its slot');
  refuse(L, () => L.place(C({ part: 'grap1', to: TR })), 'transit to transit', 'already');
  ok(L, () => L.place(C({ part: 'grap1', to: rk('s3') })), 'transit to rack');
  const lg = L.log()[L.log().length - 1];
  check(lg.type === 'place' && lg.part === 'grap1' && J(lg.from) === J(TR) && J(lg.to) === J(rk('s3')) && lg.by === null, 'the place log entry must record the part, from, to and by null');
  // remove
  refuse(L, () => L.remove({ part: 'hook1' }), 'remove without a cause');
  refuse(L, () => L.remove(C({ part: 'zz' })), 'remove an unknown part');
  refuse(L, () => L.remove(C({ part: 'jaw1' })), 'remove a tool from a robot', 'swap job');
  refuse(L, () => L.remove(C({ part: 'plant1' })), 'remove from an undelivered crate', 'delivered');
  const rm = ok(L, () => L.remove(C({ part: 'hook1' })), 'remove from a slot');
  check(rm.ok === true && J(rm.from) === J(rk('s1')) && J(L.where('hook1')) === J(TR) && L.slot('s1').part === null, 'remove must take a part to transit and free its slot');
  refuse(L, () => L.remove(C({ part: 'hook1' })), 'remove a part already in transit', 'transit');
  ok(L, () => L.remove(C({ part: 'tamp1' })), 'remove from a delivered crate');
  check(L.counts().transit === 2 && L.counts().parts === 13, 'removing must never delete a part, got ' + J(L.counts()));
  ok(L, () => L.place(C({ part: 'hook1', to: cr('c1') })), 'transit to crate');
  pass('place and remove: one place at a time, crates must be delivered, a robot only changes by a swap job');
}

// ===================================================================== reserve and release
{
  const L = mk();
  const base = reserveArgs();
  refuse(L, () => L.reserve(C({ job: 'a b', robot: 'rS', mount: 'W1', slot: 's2', oldTool: 'jaw1', newTool: 'grap1' })), 'a bad job name');
  refuse(L, () => L.reserve(Object.assign({}, base)), 'reserve without a cause');
  const bad = [
    ['an unknown robot', { robot: 'zz' }, 'robot'], ['a mount the robot does not have', { mount: 'W2' }, 'mount'], ['a drive bay', { mount: 'B1' }, 'mount'], ['an unknown slot', { slot: 'zz' }, 'slot'],
    ['an unknown old tool', { oldTool: 'zz' }, 'old tool'], ['an old tool that is not on that mount', { oldTool: 'blade1' }, 'not on'], ['an old tool in a rack slot', { oldTool: 'scoop1' }, 'not on'],
    ['an unknown new tool', { newTool: 'zz' }, 'new tool'], ['the same tool twice', { newTool: 'jaw1' }, 'different'],
    ['a new tool already on a robot', { newTool: 'basket1' }, 'robot'], ['a reducer as the new tool', { newTool: 'red1' }, 'reducer'],
    ['a new tool in a crate that has not been delivered', { newTool: 'plant1' }, 'delivered'], ['a full slot', { slot: 's1' }, 'not empty'], ['a full slot with another tool', { slot: 's3' }, 'not empty'],
    ['a new tool of the wrong mount class', { newTool: 'scoop1' }, 'mismatch'], ['a new tool of the wrong mount class from a crate', { newTool: 'tamp1' }, 'mismatch'], ['a heavy tool on the small frame', { newTool: 'gant1' }, 'mismatch']
  ];
  for (const [name, o, word] of bad) refuse(L, () => L.reserve(C(reserveArgs(o))), name, word);
  // the reservation is not possession
  const before = J(L.snapshot().parts);
  const r = ok(L, () => L.reserve(C(base)), 'reserve');
  check(r.ok === true && r.job === 'j1', 'reserve must return ok and the job');
  check(J(L.snapshot().parts) === before, 'a reservation is not possession: no part may move when a job reserves');
  check(J(L.claim('j1')) === J({ job: 'j1', robot: 'rS', mount: 'W1', slot: 's2', oldTool: 'jaw1', newTool: 'grap1', newFrom: rk('s1') }) && L.claims().length === 1, 'the claim must record the job, robot, mount, slot, tools and where the new tool came from, got ' + J(L.claim('j1')));
  check(L.robot('rS').reservedBy === 'j1' && L.slot('s2').reservedBy === 'j1' && L.slot('s1').reservedBy === 'j1' && L.slot('s3').reservedBy === null && L.part('jaw1').claimedBy === 'j1' && L.part('grap1').claimedBy === 'j1' && L.part('blade1').claimedBy === null, 'the robot, both slots and both tools must show the job');
  const lg = L.log()[L.log().length - 1];
  check(lg.type === 'reserve' && lg.job === 'j1' && lg.robot === 'rS' && lg.mount === 'W1' && lg.slot === 's2' && lg.oldTool === 'jaw1' && lg.newTool === 'grap1', 'the reserve log entry must record the job and what it claims');
  // two jobs may not claim the same robot, slot, tool or the slot a new tool comes from
  refuse(L, () => L.reserve(C({ job: 'j1', robot: 'rM', mount: 'F2', slot: 's4', oldTool: 'hblade1', newTool: 'gant1' })), 'a job name used twice', 'j1');
  refuse(L, () => L.reserve(C({ job: 'j2', robot: 'rS', mount: 'F1', slot: 's4', oldTool: 'blade1', newTool: 'scoop1' })), 'a robot that is already reserved', 'reserved');
  refuse(L, () => L.reserve(C({ job: 'j2', robot: 'rM', mount: 'W2', slot: 's2', oldTool: 'jaw2', newTool: 'hook1' })), 'a slot that is already reserved', 'reserved');
  refuse(L, () => L.reserve(C({ job: 'j2', robot: 'rM', mount: 'W2', slot: 's4', oldTool: 'jaw2', newTool: 'grap1' })), 'a new tool that is already claimed', 'claimed');
  refuse(L, () => L.reserve(C({ job: 'j2', robot: 'rM', mount: 'F2', slot: 's1', oldTool: 'hblade1', newTool: 'gant1' })), 'the slot the other new tool is waiting in', 'reserved');
  refuse(L, () => L.reserve(C({ job: 'j2', robot: 'rM', mount: 'W2', slot: 's4', oldTool: 'jaw2', newTool: 'jaw1' })), 'a tool that is the old tool of another job', 'claimed');
  refuse(L, () => L.place(C({ part: 'hook1', to: rk('s2') })), 'a plain move into a reserved slot', 'reserved');
  refuse(L, () => L.place(C({ part: 'scoop1', to: rk('s1') })), 'a plain move into the slot the new tool waits in', 'reserved');
  refuse(L, () => L.place(C({ part: 'grap1', to: rk('s4') })), 'a plain move of a claimed tool', 'claimed');
  refuse(L, () => L.remove(C({ part: 'grap1' })), 'remove a claimed tool', 'claimed');
  refuse(L, () => L.addPart(C({ id: 'p1', class: 'jaw', condition: 'good', at: rk('s2') })), 'a new part into a reserved slot', 'reserved');
  refuse(L, () => L.addPart(C({ id: 'p1', class: 'trailer', condition: 'good', at: on('rS', 'H1') })), 'a new part onto a reserved robot', 'reserved');
  // a second job on other things works at the same time, and the new tool may come from a delivered crate
  ok(L, () => L.reserve(C({ job: 'j2', robot: 'rM', mount: 'W2', slot: 's4', oldTool: 'jaw2', newTool: 'hook1' })), 'second job');
  check(J(L.claim('j2').newFrom) === J(cr('c1')) && L.robot('rM').reservedBy === 'j2' && L.slot('s4').reservedBy === 'j2', 'a new tool may be taken from a delivered crate');
  check(L.claims().map((c) => c.job).join() === 'j1,j2', 'claims must be listed in the order made');
  // a W1 tool on the W2 wrist of the mule is fine because the reducer is installed
  // release
  refuse(L, () => L.release({ job: 'j1' }), 'release without a cause');
  ok(L, () => L.release(C({ job: 'j1' })), 'release j1');
  check(L.claim('j1') === null && L.robot('rS').reservedBy === null && L.slot('s2').reservedBy === null && L.slot('s1').reservedBy === null && L.part('jaw1').claimedBy === null && L.claims().length === 1, 'a released job must free its robot, slots and tools');
  check(J(L.snapshot().parts) === before, 'releasing must not move a part');
  refuse(L, () => L.release(C({ job: 'j1' })), 'releasing twice');
  ok(L, () => L.reserve(C(reserveArgs({ job: 'j3' }))), 'the freed robot may be reserved again');
  // broken new tool, undelivered then delivered crate
  ok(L, () => L.release(C({ job: 'j3' })), 'release j3');
  ok(L, () => L.setCondition(C({ part: 'grap1', condition: 'broken' })), 'break grap1');
  refuse(L, () => L.reserve(C(reserveArgs({ job: 'j4' }))), 'a broken new tool', 'broken');
  ok(L, () => L.setCondition(C({ part: 'grap1', condition: 'worn' })), 'mend grap1');
  ok(L, () => L.release(C({ job: 'j2' })), 'release j2');
  refuse(L, () => L.reserve(C({ job: 'j5', robot: 'rS', mount: 'W1', slot: 's2', oldTool: 'jaw1', newTool: 'plant1' })), 'a tool in a crate that is not delivered', 'delivered');
  ok(L, () => L.deliverCrate(C({ crate: 'c2', witness: W })), 'deliver');
  ok(L, () => L.reserve(C({ job: 'j5', robot: 'rS', mount: 'W1', slot: 's2', oldTool: 'jaw1', newTool: 'plant1' })), 'now the crate is delivered');
  // a broken OLD tool may be swapped out (that is the point)
  ok(L, () => L.release(C({ job: 'j5' })), 'release j5');
  ok(L, () => L.setCondition(C({ part: 'jaw1', condition: 'broken' })), 'break jaw1');
  ok(L, () => L.reserve(C(reserveArgs({ job: 'j6' }))), 'a broken old tool may be swapped out');
  { // a replacement in transit is not in the rack or a delivered crate
    const T = mk();
    ok(T, () => T.remove(C({ part: 'hook1' })), 'hook1 into transit');
    refuse(T, () => T.reserve(C(reserveArgs({ newTool: 'hook1' }))), 'a replacement in transit', 'transit');
    ok(T, () => T.place(C({ part: 'hook1', to: rk('s4') })), 'hook1 to the rack');
    ok(T, () => T.reserve(C(reserveArgs({ newTool: 'hook1', slot: 's2' }))), 'a replacement in the rack');
  }
  pass('reserve and release: a reservation is not possession, nothing is claimed twice, only the rack or a delivered crate can supply the new tool');
}

// ===================================================================== moves by a job, placeAll
{
  const L = mk();
  ok(L, () => L.reserve(C(reserveArgs())), 'reserve');
  const tool = on('rS', 'W1');
  refuse(L, () => L.place(C({ part: 'jaw1', to: rk('s2') })), 'a claimed tool moved without the job', 'claimed');
  refuse(L, () => L.place(C({ part: 'grap1', to: tool, by: 'j1' })), 'the new tool seated before the old one is withdrawn', 'holds');
  refuse(L, () => L.place(C({ part: 'jaw1', to: rk('s4'), by: 'j1' })), 'the old tool to another slot than the reserved one', 'may not');
  refuse(L, () => L.place(C({ part: 'jaw1', to: cr('c1'), by: 'j1' })), 'the old tool to a crate', 'may not');
  refuse(L, () => L.place(C({ part: 'jaw1', to: TR, by: 'j1' })), 'the old tool to transit', 'may not');
  refuse(L, () => L.place(C({ part: 'blade1', to: rk('s2'), by: 'j1' })), 'a tool that is not part of the job', 'may not');
  refuse(L, () => L.place(C({ part: 'grap1', to: rk('s2'), by: 'j1' })), 'the new tool to the reserved slot', 'may not');
  const w = ok(L, () => L.place(C({ part: 'jaw1', to: rk('s2'), by: 'j1' })), 'withdraw');
  check(w.ok === true && J(w.from) === J(tool) && J(w.to) === J(rk('s2')), 'the withdraw must report from and to');
  check(L.robot('rS').mounts[0].tool === null && L.slot('s2').part === 'jaw1' && L.counts().parts === 13 && L.robot('rS').mass === 3, 'the old tool is kept on the rack and the mount is empty');
  check(L.log()[L.log().length - 1].by === 'j1', 'the log entry must record the job in by');
  refuse(L, () => L.place(C({ part: 'jaw1', to: tool })) , 'a plain move back onto the robot', 'claimed');
  refuse(L, () => L.place(C({ part: 'grap1', to: on('rS', 'F1'), by: 'j1' })), 'the new tool on another mount', 'may not');
  ok(L, () => L.setCondition(C({ part: 'grap1', condition: 'broken' })), 'break the new tool');
  refuse(L, () => L.place(C({ part: 'grap1', to: tool, by: 'j1' })), 'a broken new tool seated', 'broken');
  ok(L, () => L.setCondition(C({ part: 'grap1', condition: 'good' })), 'mend the new tool');
  const s = ok(L, () => L.place(C({ part: 'grap1', to: tool, by: 'j1' })), 'seat');
  check(J(s.to) === J(tool) && L.robot('rS').mounts[0].tool === 'grap1' && L.slot('s1').part === null && L.slot('s2').part === 'jaw1', 'the new tool is seated and its old slot is free');
  refuse(L, () => L.place(C({ part: 'jaw1', to: tool, by: 'j1' })), 'the old tool refitted while the new one sits there', 'holds');
  // the new tool's old slot stays reserved for the way back
  refuse(L, () => L.place(C({ part: 'scoop1', to: rk('s1') })), 'a plain move into the slot the new tool came from', 'reserved');
  refuse(L, () => L.place(C({ part: 'grap1', to: rk('s4'), by: 'j1' })), 'the new tool taken off the robot to another slot than it came from', 'may not');
  refuse(L, () => L.place(C({ part: 'grap1', to: cr('c1'), by: 'j1' })), 'the new tool taken off the robot to another place than it came from', 'may not');
  ok(L, () => L.place(C({ part: 'grap1', to: rk('s1'), by: 'j1' })), 'unseat');
  ok(L, () => L.place(C({ part: 'jaw1', to: tool, by: 'j1' })), 'refit');
  check(L.robot('rS').mounts[0].tool === 'jaw1' && L.slot('s1').part === 'grap1' && L.slot('s2').part === null, 'unseat and refit give everything back');
  // a broken OLD tool may be withdrawn and refitted: only the NEW tool must be sound
  ok(L, () => L.place(C({ part: 'jaw1', to: rk('s2'), by: 'j1' })), 'withdraw the old tool');
  ok(L, () => L.setCondition(C({ part: 'jaw1', condition: 'broken' })), 'the old tool breaks');
  ok(L, () => L.place(C({ part: 'jaw1', to: tool, by: 'j1' })), 'refit a broken old tool');
  ok(L, () => L.setCondition(C({ part: 'jaw1', condition: 'good' })), 'mend the old tool');
  // placeAll: all or nothing, one log entry
  ok(L, () => L.place(C({ part: 'jaw1', to: rk('s2'), by: 'j1' })), 'withdraw again');
  ok(L, () => L.place(C({ part: 'grap1', to: tool, by: 'j1' })), 'seat again');
  refuse(L, () => L.placeAll({ moves: [{ part: 'grap1', to: rk('s1') }, { part: 'jaw1', to: tool }], by: 'j1' }), 'placeAll without a cause');
  refuse(L, () => L.placeAll(C({ moves: [{ part: 'grap1', to: rk('s1') }, { part: 'jaw1', to: tool }] })), 'placeAll without a job', 'job');
  refuse(L, () => L.placeAll(C({ moves: [{ part: 'hook1', to: rk('s4') }, { part: 'tamp1', to: TR }] })), 'placeAll for plain parts without a job', 'job');
  refuse(L, () => L.placeAll(C({ moves: [], by: 'j1' })), 'placeAll with no moves');
  refuse(L, () => L.placeAll(C({ moves: 'x', by: 'j1' })), 'placeAll with moves that are not a list');
  refuse(L, () => L.placeAll(C({ moves: [{ part: 'grap1' }], by: 'j1' })), 'a move without a place');
  refuse(L, () => L.placeAll(C({ moves: [{ part: 'grap1', to: rk('s1'), x: 1 }], by: 'j1' })), 'a move with an extra key');
  refuse(L, () => L.placeAll(C({ moves: [{ part: 'grap1', to: rk('s1') }, { part: 'jaw1', to: rk('s3') }], by: 'j1' })), 'a second move that is not allowed leaves the first undone', 'may not');
  refuse(L, () => L.placeAll(C({ moves: [{ part: 'jaw1', to: tool }, { part: 'grap1', to: rk('s1') }], by: 'j1' })), 'moves in the wrong order', 'holds');
  refuse(L, () => L.placeAll(C({ moves: [{ part: 'grap1', to: rk('s1') }], by: 'nope' })), 'placeAll for an unknown job', 'job');
  const pa = ok(L, () => L.placeAll(C({ moves: [{ part: 'grap1', to: rk('s1') }, { part: 'jaw1', to: tool }], by: 'j1' })), 'placeAll');
  check(pa.ok === true && pa.moves.length === 2 && pa.moves[0].part === 'grap1' && J(pa.moves[1].to) === J(tool), 'placeAll must report the moves');
  const lg = L.log()[L.log().length - 1];
  check(lg.type === 'placeAll' && lg.by === 'j1' && lg.moves.length === 2 && lg.moves[0].part === 'grap1' && J(lg.moves[0].from) === J(tool) && J(lg.moves[1].to) === J(tool), 'placeAll must write ONE log entry with every move');
  check(L.robot('rS').mounts[0].tool === 'jaw1' && L.slot('s1').part === 'grap1' && L.slot('s2').part === null, 'placeAll must give everything back');
  // a release in the middle of a swap keeps every part in one place
  ok(L, () => L.place(C({ part: 'jaw1', to: rk('s2'), by: 'j1' })), 'withdraw once more');
  ok(L, () => L.release(C({ job: 'j1' })), 'release mid-swap');
  check(L.counts().parts === 13 && L.robot('rS').mounts[0].tool === null && L.slot('s2').part === 'jaw1', 'a release in the middle must not lose or duplicate a tool');
  refuse(L, () => L.place(C({ part: 'jaw1', to: tool })), 'a free move onto a robot after the job is gone', 'swap job');
  // a swap that takes the new tool from a crate and returns it there
  const M2 = mk();
  ok(M2, () => M2.reserve(C({ job: 'k', robot: 'rM', mount: 'W2', slot: 's2', oldTool: 'jaw2', newTool: 'hook1' })), 'crate job');
  ok(M2, () => M2.place(C({ part: 'jaw2', to: rk('s2'), by: 'k' })), 'withdraw jaw2');
  ok(M2, () => M2.place(C({ part: 'hook1', to: on('rM', 'W2'), by: 'k' })), 'seat hook1 through the reducer');
  check(M2.robot('rM').mounts[0].tool === 'hook1' && M2.robot('rM').mounts[0].adapter === 'red1' && M2.crate('c1').parts.indexOf('hook1') < 0, 'the new tool leaves the crate for the robot');
  ok(M2, () => M2.placeAll(C({ moves: [{ part: 'hook1', to: cr('c1') }, { part: 'jaw2', to: on('rM', 'W2') }], by: 'k' })), 'back to the crate');
  check(M2.crate('c1').parts.indexOf('hook1') >= 0 && M2.robot('rM').mounts[0].tool === 'jaw2', 'the new tool goes back to its crate');
  pass('moves by the job: only withdraw, seat, unseat and refit, a broken new tool is never seated, placeAll is all or nothing');
}

// ===================================================================== snapshot and restore
function richState() {
  const L = mk();
  L.reserve(C(reserveArgs()));
  L.reserve(C({ job: 'j2', robot: 'rM', mount: 'W2', slot: 's4', oldTool: 'jaw2', newTool: 'hook1' }));
  L.place(C({ part: 'jaw2', to: rk('s4'), by: 'j2' }));
  L.wearRobot(C({ robot: 'rM', points: 4 }));
  L.remove(C({ part: 'tamp1' }));
  return L;
}
{
  const L = richState();
  const snap = L.snapshot();
  check(J(Object.keys(snap)) === J(['version', 'slots', 'crates', 'robots', 'parts', 'claims', 'log']) && snap.version === 1, 'a snapshot must have exactly version, slots, crates, robots, parts, claims and log in that order');
  const sj = J(snap);
  const back = R.restoreRack(deepFreeze(cp(snap)));
  check(J(back.snapshot()) === sj, 'a restore must give an identical ledger');
  check(sj === snapOf(L), 'snapshotting must change nothing');
  // the restored ledger carries on numbering and behaves like the original
  const n = L.log().length;
  const a = L.place(C({ part: 'hook1', to: on('rM', 'W2'), by: 'j2' })), b = back.place(C({ part: 'hook1', to: on('rM', 'W2'), by: 'j2' }));
  check(J(a) === J(b) && J(L.snapshot()) === J(back.snapshot()) && back.log().length === n + 1 && back.log()[n].n === n + 1, 'a restored ledger must carry on numbering and behave exactly like the original');
  const s2 = L.snapshot(); s2.parts[0].place.robot = 'x'; s2.log.pop(); s2.claims.pop();
  check(J(L.snapshot().claims.length) === '2' && L.part('jaw1').place.robot === 'rS', 'changing a snapshot must never change the ledger');
  const given = cp(snap); const gj = J(given); R.restoreRack(given).place(C({ part: 'tamp1', to: cr('c1') }));
  check(J(given) === gj, 'restoring must not change the snapshot it was given');
  // every state on the way restores to itself
  const W2 = mk();
  const steps = [() => W2.reserve(C(reserveArgs())), () => W2.place(C({ part: 'jaw1', to: rk('s2'), by: 'j1' })), () => W2.place(C({ part: 'grap1', to: on('rS', 'W1'), by: 'j1' })), () => W2.release(C({ job: 'j1' })), () => W2.setCondition(C({ part: 'blade1', condition: 'worn' })), () => W2.deliverCrate(C({ crate: 'c2', witness: W })), () => W2.remove(C({ part: 'plant1' }))];
  for (const st of steps) { st(); const s = W2.snapshot(); check(J(R.restoreRack(cp(s)).snapshot()) === J(s), 'a restore after every call must give the same ledger'); }

  const bad = [];
  const add = (name, fn) => bad.push([name, fn]);
  add('wrong version', (s) => { s.version = 2; });
  add('no version', (s) => { delete s.version; });
  for (const k of ['slots', 'crates', 'robots', 'parts', 'claims', 'log']) add('missing ' + k, (s) => { delete s[k]; });
  add('an extra top-level field', (s) => { s.extra = 1; });
  add('slots not a list', (s) => { s.slots = 'abc'; });
  add('13 slots', (s) => { s.slots = Array.from({ length: 13 }, (_, i) => 's' + i); });
  add('a duplicate slot', (s) => { s.slots[1] = 's1'; });
  add('a bad slot name', (s) => { s.slots[0] = 'a b'; });
  add('a duplicate crate', (s) => { s.crates[1].id = 'c1'; });
  add('a crate delivered as text', (s) => { s.crates[0].delivered = 'yes'; });
  add('a crate with an extra field', (s) => { s.crates[0].x = 1; });
  add('a crate without an id', (s) => { delete s.crates[0].id; });
  add('crates not a list', (s) => { s.crates = {}; });
  add('a duplicate robot', (s) => { s.robots[1].id = 'rS'; });
  add('a duplicate serial', (s) => { s.robots[1].serial = 'SN-001'; });
  add('an unknown frame', (s) => { s.robots[0].frame = 'L'; });
  add('negative wear', (s) => { s.robots[0].wear = -1; });
  add('fractional wear', (s) => { s.robots[0].wear = 1.5; });
  add('wear as text', (s) => { s.robots[0].wear = '2'; });
  add('a robot with an extra field', (s) => { s.robots[0].x = 1; });
  add('robots not a list', (s) => { s.robots = null; });
  add('a duplicate part', (s) => { s.parts[1].id = 'jaw1'; });
  add('an unknown class', (s) => { s.parts[0].class = 'laser'; });
  add('a wrong mass', (s) => { s.parts[0].mass = 2; });
  add('a mass as text', (s) => { s.parts[0].mass = '1'; });
  add('an unknown condition', (s) => { s.parts[0].condition = 'shiny'; });
  add('a part with an extra field', (s) => { s.parts[0].x = 1; });
  add('a part without a place', (s) => { delete s.parts[0].place; });
  add('a place in an unknown slot', (s) => { s.parts.find((p) => p.id === 'grap1').place.slot = 'zz'; });
  add('a place in an unknown crate', (s) => { s.parts.find((p) => p.id === 'gant1').place.crate = 'zz'; });
  add('a place on an unknown robot', (s) => { s.parts.find((p) => p.id === 'blade1').place.robot = 'zz'; });
  add('a place on a mount the robot does not have', (s) => { s.parts.find((p) => p.id === 'basket1').place.mount = 'D2'; });
  add('an adapter place on a non-wrist', (s) => { const p = s.parts.find((x) => x.id === 'red1'); p.place.mount = 'F2'; });
  add('a place with an unknown kind', (s) => { s.parts[0].place = { kind: 'shed' }; });
  add('a place with an extra key', (s) => { s.parts.find((p) => p.id === 'grap1').place.x = 1; });
  add('a robot place without a role', (s) => { delete s.parts[0].place.role; });
  add('two parts in one slot', (s) => { s.parts.find((p) => p.id === 'scoop1').place = { kind: 'rack', slot: 's1' }; });
  add('two parts on one mount', (s) => { s.parts.find((p) => p.id === 'basket1').place = { kind: 'robot', robot: 'rS', mount: 'W1', role: 'tool' }; });
  add('a tool of the wrong mount class on a mount', (s) => { const p = s.parts.find((x) => x.id === 'hook1'); p.place = { kind: 'robot', robot: 'rS', mount: 'H1', role: 'tool' }; });
  add('a W1 tool on W2 without the reducer', (s) => { s.parts = s.parts.filter((p) => p.id !== 'red1'); s.parts.push({ id: 'jx', class: 'jaw', mass: 1, condition: 'good', place: { kind: 'robot', robot: 'rM', mount: 'W2', role: 'tool' } }); });
  add('a W1 tool on W2 with a second tool in the way of a reducer (reducer taken away)', (s) => { s.parts.find((p) => p.id === 'red1').place = { kind: 'transit' }; s.parts.push({ id: 'jx', class: 'jaw', mass: 1, condition: 'good', place: { kind: 'robot', robot: 'rM', mount: 'W2', role: 'tool' } }); });
  add('a reducer in a tool place', (s) => { s.parts.find((p) => p.id === 'red1').place.role = 'tool'; });
  add('a tool in an adapter place', (s) => { s.parts.find((p) => p.id === 'blade1').place = { kind: 'robot', robot: 'rM', mount: 'W2', role: 'adapter' }; });
  add('two reducers on one robot', (s) => { s.parts.push({ id: 'red9', class: 'reducer', mass: 1, condition: 'good', place: { kind: 'robot', robot: 'rM', mount: 'W2', role: 'adapter' } }); });
  add('parts not a list', (s) => { s.parts = 'x'; });
  add('a claim with an extra field', (s) => { s.claims[0].x = 1; });
  add('a claim without newFrom', (s) => { delete s.claims[0].newFrom; });
  add('a duplicate job', (s) => { s.claims[1].job = 'j1'; });
  add('a bad job name', (s) => { s.claims[0].job = 'a b'; });
  add('a claim on an unknown robot', (s) => { s.claims[0].robot = 'zz'; });
  add('a claim on a mount the robot does not have', (s) => { s.claims[0].mount = 'W2'; });
  add('a claim on an unknown slot', (s) => { s.claims[0].slot = 'zz'; });
  add('a claim with unknown tools', (s) => { s.claims[0].newTool = 'zz'; });
  add('a claim with the same tool twice', (s) => { s.claims[0].newTool = 'jaw1'; });
  add('a claim on a reducer', (s) => { s.claims[0].newTool = 'red1'; });
  add('an old tool that is neither on the robot nor in the slot', (s) => { s.parts.find((p) => p.id === 'jaw1').place = { kind: 'crate', crate: 'c1' }; });
  add('a new tool that is neither where it came from nor on the robot', (s) => { s.parts.find((p) => p.id === 'grap1').place = { kind: 'transit' }; });
  add('the reserved slot held by another part', (s) => { s.parts.find((p) => p.id === 'scoop1').place = { kind: 'rack', slot: 's2' }; });
  add('the slot of a new tool held by another part while the tool is away', (s) => { const p = s.parts.find((x) => x.id === 'hook1'); p.place = { kind: 'crate', crate: 'c1' }; s.claims[0].newFrom = { kind: 'rack', slot: 's3' }; });
  add('two claims on one robot', (s) => { s.claims[1].robot = 'rS'; s.claims[1].mount = 'W1'; });
  add('two claims on one slot', (s) => { s.claims[1].slot = 's2'; });
  add('two claims on one tool', (s) => { s.claims[1].newTool = 'grap1'; });
  add('a new-tool slot claimed by two jobs', (s) => { s.claims[1].slot = 's1'; });
  add('a new tool that came from the reserved slot', (s) => { s.claims[0].newFrom = { kind: 'rack', slot: 's2' }; });
  add('a new tool that came from an undelivered crate', (s) => { s.claims[1].newFrom = { kind: 'crate', crate: 'c2' }; });
  add('a new tool that came from a robot', (s) => { s.claims[0].newFrom = { kind: 'robot', robot: 'rM', mount: 'F2', role: 'tool' }; });
  add('a new tool that came from nowhere', (s) => { s.claims[0].newFrom = { kind: 'rack', slot: 'zz' }; });
  add('claims not a list', (s) => { s.claims = {}; });
  add('a log gap', (s) => { s.log[3].n = 99; });
  add('a log starting at 0', (s) => { s.log.forEach((e, i) => { e.n = i; }); });
  add('a log that repeats a number', (s) => { s.log[2].n = 2; });
  add('an unknown log type', (s) => { s.log[1].type = 'steal'; });
  add('a blank log cause', (s) => { s.log[1].cause = '  '; });
  add('a missing log cause', (s) => { delete s.log[1].cause; });
  add('a log entry that is not an object', (s) => { s.log[1] = 'x'; });
  add('the log not a list', (s) => { s.log = {}; });
  for (const [name, fn] of bad) {
    const s = cp(snap); fn(s);
    let e = null; try { R.restoreRack(s); } catch (x) { e = x; }
    check(plain(e), 'restore must reject: ' + name + (e ? '' : ' (it did not)'));
  }
  for (const v of [null, 'abc', 7, [], undefined, true]) {
    let e = null; try { R.restoreRack(v); } catch (x) { e = x; }
    check(plain(e), 'restore must reject a snapshot that is ' + J(v));
  }
  check(bad.length >= 70, 'the corruption table must hold at least 70 cases, has ' + bad.length);
  {
    const B = mk(); B.reserve(C(reserveArgs({ job: 'j1', newTool: 'hook1' })));
    const base = B.snapshot();
    const j2 = (o) => Object.assign({ job: 'j2', robot: 'rM', mount: 'W2', slot: 's4', oldTool: 'jaw2', newTool: 'grap1', newFrom: rk('s1') }, o);
    const withClaim = (c) => { const s = cp(base); s.claims.push(c); return s; };
    check(R.restoreRack(withClaim(j2())).claims().length === 2, 'the crafted second claim must be a good one');
    const crafted = [
      ['two claims on one slot only', withClaim(j2({ slot: 's2' }))],
      ['two claims on one tool only', withClaim(j2({ newTool: 'hook1', newFrom: cr('c1') }))],
      ['a claim whose new tool comes from an undelivered crate', (() => { const s = cp(base); s.claims[0].newTool = 'plant1'; s.claims[0].newFrom = cr('c2'); return s; })()],
      ['a claim whose slot is also the slot the new tool waits in', withClaim(j2({ slot: 's4', newFrom: rk('s4') }))]
    ];
    for (const [name, s] of crafted) { let e = null; try { R.restoreRack(s); } catch (x) { e = x; } check(plain(e), 'restore must reject: ' + name + (e ? '' : ' (it did not)')); }
    let e = null; try { R.audit({ snapshot: () => { const s = cp(base); s.version = 5; return s; } }); } catch (x) { e = x; }
    check(plain(e), 'audit must throw for a ledger whose snapshot breaks a rule');
    check(R.audit({ snapshot: () => cp(base) }) === true, 'audit must accept a ledger whose snapshot is good');
  }
  // audit
  check(R.audit(L) === true && R.audit(back) === true, 'audit must return true for a good ledger');
  for (const v of [null, {}, 'x']) { let e = null; try { R.audit(v); } catch (x) { e = x; } check(plain(e), 'audit must throw for ' + J(v)); }
  pass('snapshot and restore: identical, carries on numbering, copies, and ' + bad.length + ' kinds of corrupt snapshot rejected');
}

// ===================================================================== a long seeded random run
{
  let s = 424242;
  const rnd = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor((s / 2147483648) * n); };
  const pick = (a) => a[rnd(a.length)];
  const L = mk();
  const places = () => [cr('c1'), cr('c2'), cr('zz'), rk('s1'), rk('s2'), rk('s3'), rk('s4'), rk('s9'), on('rS', 'W1'), on('rS', 'F1'), on('rS', 'D1'), on('rS', 'H1'), on('rM', 'W2'), on('rM', 'W2', 'adapter'), on('rM', 'F2'), on('rM', 'D2'), on('rM', 'H1'), TR];
  const CLS = R.CLASSES, wear = { rS: 0, rM: 0 };
  let added = 13, k = 0;
  const wins = { addPart: 0, place: 0, placeBy: 0, remove: 0, reserve: 0, release: 0, condition: 0, deliver: 0, wear: 0, placeAll: 0 };
  const tracked = (id) => L.part(id) !== null;
  for (let i = 0; i < 4000; i++) {
    const before = snapOf(L), n = L.log().length;
    const ids = L.parts().map((p) => p.id), claims = L.claims();
    const op = rnd(11);
    let fn, key;
    if (op === 0) { key = 'addPart'; fn = () => L.addPart(C({ id: 'p' + (k++), class: pick(CLS), condition: pick(R.CONDITIONS), at: pick(places()) })); }
    else if (op === 1 || op === 2) { key = 'place'; fn = () => L.place(C({ part: pick(ids), to: pick(places()) })); }
    else if (op === 3) { key = 'remove'; fn = () => L.remove(C({ part: pick(ids) })); }
    else if (op === 4 || op === 5) {
      key = 'reserve';
      const robot = pick(['rS', 'rM']), mount = pick(L.robot(robot).mounts).mount, tl = L.robot(robot).mounts.find((m) => m.mount === mount).tool;
      const want = mount === 'W2' ? 'W1' : mount;
      const cand = L.parts().filter((p) => (p.place.kind === 'rack' || p.place.kind === 'crate') && M.mountOf(p.class) === want && p.condition !== 'broken').map((p) => p.id);
      const free = L.slots().filter((x) => x.part === null).map((x) => x.slot);
      const smart = rnd(5) > 0 && tl && cand.length && free.length;
      fn = () => L.reserve(C({ job: 'j' + (k++), robot, mount, slot: smart ? pick(free) : pick(['s1', 's2', 's3', 's4']), oldTool: tl || pick(ids), newTool: smart ? pick(cand) : pick(ids) }));
    } else if (op === 6) { key = 'release'; fn = () => L.release(C({ job: claims.length && rnd(8) ? pick(claims).job : 'zz' })); }
    else if (op === 7) { key = 'condition'; fn = () => L.setCondition(C({ part: pick(ids), condition: pick(['good', 'good', 'worn', 'broken']) })); }
    else if (op === 8 && rnd(6) === 0) { key = 'deliver'; fn = () => L.deliverCrate(C({ crate: 'c2', witness: rnd(2) ? W : { crateAtWorkshop: false } })); }
    else if (op === 9) { key = 'wear'; const r = pick(['rS', 'rM']), p = 1 + rnd(3); fn = () => { const x = L.wearRobot(C({ robot: r, points: p })); wear[r] += p; return x; }; }
    else if (claims.length) {
      const c = pick(claims), tool = on(c.robot, c.mount);
      const all = [[c.oldTool, tool, rk(c.slot)], [c.newTool, c.newFrom, tool], [c.newTool, tool, c.newFrom], [c.oldTool, rk(c.slot), tool]];
      const live = all.filter((m) => J(L.where(m[0])) === J(m[1]));
      const m = rnd(6) && live.length ? pick(live) : null;
      const mv = m ? [m[0], m[2]] : [pick(ids), pick(places())];
      if (rnd(3) === 0) { key = 'placeAll'; fn = () => L.placeAll(C({ moves: [{ part: mv[0], to: mv[1] }, { part: pick([c.oldTool, c.newTool]), to: pick([tool, c.newFrom, rk(c.slot)]) }], by: c.job })); }
      else { key = 'placeBy'; fn = () => L.place(C({ part: mv[0], to: mv[1], by: c.job })); }
    } else { key = 'place'; fn = () => L.place(C({ part: pick(ids), to: pick(places()) })); }
    let err = null;
    try { fn(); } catch (e) { err = e; }
    if (err) {
      check(plain(err), 'random run ' + i + ' ' + key + ': a refusal must be a plain Error, got ' + (err && err.name) + ': ' + (err && err.message));
      check(snapOf(L) === before && L.log().length === n, 'random run ' + i + ' ' + key + ': a refused call must change nothing and log nothing');
    } else {
      wins[key]++;
      if (key === 'addPart') added++;
      check(L.log().length === n + 1, 'random run ' + i + ' ' + key + ': a successful call must add exactly one log entry');
      inv(L, 'random run ' + i + ' ' + key);
    }
    check(L.counts().parts === added, 'random run ' + i + ': parts must never be lost or made, expected ' + added + ', got ' + L.counts().parts);
    check(L.robot('rS').serial === 'SN-001' && L.robot('rM').serial === 'SN-002' && L.robot('rS').wear === wear.rS && L.robot('rM').wear === wear.rM, 'random run ' + i + ': a robot must keep its serial and its wear history');
    if (i % 97 === 0) check(J(R.restoreRack(L.snapshot()).snapshot()) === snapOf(L), 'random run ' + i + ': a restore must be identical');
  }
  for (const [kind, min] of [['addPart', 20], ['place', 50], ['placeBy', 20], ['remove', 20], ['placeAll', 2], ['reserve', 10], ['release', 10], ['condition', 50], ['wear', 20]]) check(wins[kind] >= min, 'the random run must reach every kind of call: ' + kind + ' succeeded only ' + wins[kind] + ' times (need ' + min + ') ' + J(wins));
  check(tracked('jaw1') && L.counts().parts >= 13, 'the original parts must still be there');
  pass('4000 seeded random calls (' + J(wins) + '): one place per part, no part lost or made, refusals change nothing, serial and wear kept');
}

console.log('ALL PASS: ' + groups + ' groups');

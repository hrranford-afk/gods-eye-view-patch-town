// Trace test (repo only, not part of the town order): one workshop day told step by step with the exact place of every
// tool after every call, then the same story with a save and restore after every call, then a restore from every
// call followed by the rest of the story. Do not edit to make a broken version pass.
const M = require('../mounts.js');
const R = require('../rack.js');
const S = require('../swap.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
const cp = (o) => JSON.parse(JSON.stringify(o));
const rk = (s) => ({ kind: 'rack', slot: s });
const cr = (c) => ({ kind: 'crate', crate: c });
const on = (r, m, role) => ({ kind: 'robot', robot: r, mount: m, role: role || 'tool' });
const wit = (keys) => { const o = {}; keys.forEach((k) => { o[k] = true; }); return Object.freeze(o); };
const W = {}; Object.keys(S.WITNESS).forEach((k) => { W[k] = wit(S.WITNESS[k]); });
const AW = {}; Object.keys(S.ABORT_WITNESS).forEach((k) => { AW[k] = wit(S.ABORT_WITNESS[k]); });

function build() {
  const L = R.createRack({ slots: ['s1', 's2', 's3'], cause: 'workshop opened' });
  const o = (fn, a) => L[fn](Object.assign({ cause: 'stock' }, a));
  o('addCrate', { id: 'tender', delivered: false });
  o('addRobot', { id: 'relic', frame: 'S', serial: 'RELIC-7' }); o('addRobot', { id: 'mule', frame: 'M', serial: 'MULE-2' });
  o('addPart', { id: 'jaw-a', class: 'jaw', condition: 'worn', at: on('relic', 'W1') });
  o('addPart', { id: 'tamper-a', class: 'tamper', condition: 'good', at: on('relic', 'F1') });
  o('addPart', { id: 'red-a', class: 'reducer', condition: 'good', at: on('mule', 'W2', 'adapter') });
  o('addPart', { id: 'jaw-b', class: 'jaw', condition: 'good', at: on('mule', 'W2') });
  o('addPart', { id: 'grapple-a', class: 'grapple', condition: 'good', at: rk('s1') });
  o('addPart', { id: 'planter-a', class: 'planter', condition: 'good', at: cr('tender') });
  return S.createSwaps({ rack: L, cause: 'workshop opened' });
}
// every call: [name, run, where each watched tool is after it: jaw-a, grapple-a, planter-a, jaw-b, state of job (or null)]
const WATCH = ['jaw-a', 'grapple-a', 'planter-a', 'jaw-b'];
const TENDER_AT = (L) => L.rack.where('planter-a');
const STORY = [
  ['reserve relic', (L) => L.reserve({ job: 'w1', robot: 'relic', mount: 'W1', slot: 's2', oldTool: 'jaw-a', newTool: 'grapple-a', witness: W.reserve, cause: 'timber needs a grapple' }), [on('relic', 'W1'), rk('s1'), cr('tender'), on('mule', 'W2')], 'reserved'],
  ['deliver tender', (L) => L.rack.deliverCrate({ crate: 'tender', witness: { crateAtWorkshop: true }, cause: 'the tender arrived' }), [on('relic', 'W1'), rk('s1'), cr('tender'), on('mule', 'W2')], 'reserved'],
  ['reserve mule', (L) => L.reserve({ job: 'w2', robot: 'mule', mount: 'W2', slot: 's3', oldTool: 'jaw-b', newTool: 'planter-a', witness: W.reserve, cause: 'seedlings need a planter' }), [on('relic', 'W1'), rk('s1'), cr('tender'), on('mule', 'W2')], 'reserved'],
  ['park w1', (L) => L.park({ job: 'w1', witness: W.park, cause: 'relic stopped on the workshop ground, empty, powered off' }), [on('relic', 'W1'), rk('s1'), cr('tender'), on('mule', 'W2')], 'parked'],
  ['support w1', (L) => L.support({ job: 'w1', witness: W.support, cause: 'the rack cradle takes the jaw' }), [on('relic', 'W1'), rk('s1'), cr('tender'), on('mule', 'W2')], 'supported'],
  ['unlock w1', (L) => L.unlock({ job: 'w1', witness: W.unlock, cause: 'latch open' }), [on('relic', 'W1'), rk('s1'), cr('tender'), on('mule', 'W2')], 'unlocked'],
  ['withdraw w1', (L) => L.withdraw({ job: 'w1', witness: W.withdraw, cause: 'jaw lifted onto the rack' }), [rk('s2'), rk('s1'), cr('tender'), on('mule', 'W2')], 'withdrawn'],
  ['park w2', (L) => L.park({ job: 'w2', witness: W.park, cause: 'mule parked' }), [rk('s2'), rk('s1'), cr('tender'), on('mule', 'W2')], 'parked'],
  ['seat w1', (L) => L.seat({ job: 'w1', witness: W.seat, cause: 'grapple seated' }), [rk('s2'), on('relic', 'W1'), cr('tender'), on('mule', 'W2')], 'seated'],
  ['lock w1', (L) => L.lock({ job: 'w1', witness: W.lock, cause: 'latch confirmed closed' }), [rk('s2'), on('relic', 'W1'), cr('tender'), on('mule', 'W2')], 'locked'],
  ['test w1', (L) => L.test({ job: 'w1', witness: W.test, cause: 'powered on, empty, jaws move' }), [rk('s2'), on('relic', 'W1'), cr('tender'), on('mule', 'W2')], 'tested'],
  ['release w1', (L) => L.release({ job: 'w1', witness: W.release, cause: 'relic back to work' }), [rk('s2'), on('relic', 'W1'), cr('tender'), on('mule', 'W2')], 'released'],
  ['support w2', (L) => L.support({ job: 'w2', witness: W.support, cause: 'rack cradle takes the old jaw' }), [rk('s2'), on('relic', 'W1'), cr('tender'), on('mule', 'W2')], 'supported'],
  ['unlock w2', (L) => L.unlock({ job: 'w2', witness: W.unlock, cause: 'latch open' }), [rk('s2'), on('relic', 'W1'), cr('tender'), on('mule', 'W2')], 'unlocked'],
  ['withdraw w2', (L) => L.withdraw({ job: 'w2', witness: W.withdraw, cause: 'old jaw on the rack' }), [rk('s2'), on('relic', 'W1'), cr('tender'), rk('s3')], 'withdrawn'],
  ['seat w2', (L) => L.seat({ job: 'w2', witness: W.seat, cause: 'planter seated through the reducer' }), [rk('s2'), on('relic', 'W1'), on('mule', 'W2'), rk('s3')], 'seated'],
  ['lock w2', (L) => L.lock({ job: 'w2', witness: W.lock, cause: 'latch confirmed closed' }), [rk('s2'), on('relic', 'W1'), on('mule', 'W2'), rk('s3')], 'locked'],
  ['failed test w2 then abort', (L) => L.abort({ job: 'w2', witness: AW.locked, cause: 'the test showed a bent dibber, put the jaw back' }), [rk('s2'), on('relic', 'W1'), cr('tender'), on('mule', 'W2')], 'aborted']
];
const SWAPLOG = ['create', 'reserve', 'reserve', 'park', 'support', 'unlock', 'withdraw', 'park', 'seat', 'lock', 'test', 'release', 'support', 'unlock', 'withdraw', 'seat', 'lock', 'abort'];

function checkStep(L, i, label) {
  const [name, , where, state] = STORY[i];
  check(J(WATCH.map((id) => L.rack.where(id))) === J(where), label + ' / ' + name + ': the tools must be at ' + J(where) + ', got ' + J(WATCH.map((id) => L.rack.where(id))));
  const c = L.rack.counts();
  check(c.parts === 6 && c.crate + c.rack + c.robot + c.transit === 6 && c.transit === 0, label + ' / ' + name + ': six tools, each in one place, none in transit, got ' + J(c));
  const jobsNow = L.jobs().map((j) => j.job + ':' + j.state).join();
  if (name.indexOf('w1') >= 0 || name === 'reserve relic') check(L.job('w1').state === (name === 'reserve relic' ? 'reserved' : state), label + ' / ' + name + ': job w1 must be ' + state + ', jobs are ' + jobsNow);
  check(L.rack.robot('relic').serial === 'RELIC-7' && L.rack.robot('mule').serial === 'MULE-2' && L.rack.robot('relic').wear === 0, label + ' / ' + name + ': serials and wear must stay');
  S.audit(L);
}

// 1. straight through, exact places after each call
{
  const L = build();
  STORY.forEach((st, i) => { st[1](L); checkStep(L, i, 'straight'); });
  check(L.log().map((e) => e.type).join() === SWAPLOG.join(), 'the swap log must hold ' + SWAPLOG.join() + ', got ' + L.log().map((e) => e.type).join());
  check(L.job('w1').state === 'released' && L.job('w2').state === 'aborted' && J(L.job('w2').phases) === J(['reserved', 'parked', 'supported', 'unlocked', 'withdrawn', 'seated', 'locked', 'aborted']), 'w1 must be released and w2 aborted after seven phases');
  check(L.toolOn('relic', 'W1') === 'grapple-a' && L.toolOn('mule', 'W2') === 'jaw-b' && L.rack.slot('s2').part === 'jaw-a' && L.rack.slot('s3').part === null && L.rack.slot('s1').part === null, 'the relic holds the grapple, the mule its old jaw, the worn jaw is kept in slot s2');
  check(J(TENDER_AT(L)) === J(cr('tender')) && L.rack.claims().length === 0, 'the planter is back in its tender crate and no claim is left');
  check(L.rack.log().filter((e) => e.type === 'placeAll').length === 1, 'the abort of a seated job takes the new tool out and puts the old one back in one logged call');
}
// 2. a save and restore after every call, 3. a restore from every call followed by the rest
{
  const end = (() => { const L = build(); STORY.forEach((st) => st[1](L)); return J(L.snapshot()); })();
  let A = build();
  STORY.forEach((st, i) => {
    st[1](A);
    const saved = A.snapshot();
    const back = S.restoreSwaps(cp(saved));
    check(J(back.snapshot()) === J(saved), 'a restore after ' + st[0] + ' must give the same ledger');
    checkStep(back, i, 'restored');
    for (let j = i + 1; j < STORY.length; j++) STORY[j][1](back);
    check(J(back.snapshot()) === end, 'a restore after ' + st[0] + ' followed by the rest must end exactly like the straight run');
    A = S.restoreSwaps(cp(saved));
  });
  check(J(A.snapshot()) === end, 'a save and restore after every call must end exactly like the straight run');
}
// 4. the same day, but the restore is followed by an abort of whatever job is open (an interruption), at every call
{
  let L = build();
  STORY.forEach((st, i) => {
    st[1](L);
    const back = S.restoreSwaps(cp(L.snapshot()));
    for (const id of back.active()) {
      const j = back.job(id);
      back.abort({ job: id, witness: AW[j.state], cause: 'interrupted after ' + st[0] });
    }
    check(back.active().length === 0 && back.rack.claims().length === 0, 'after an interruption and recovery no job may stay open (' + st[0] + ')');
    check(back.rack.counts().parts === 6 && back.rack.counts().transit === 0, 'after recovery six tools, none in transit (' + st[0] + ')');
    for (const id of ['jaw-a', 'tamper-a', 'jaw-b']) check(back.rack.where(id) !== null, 'the tool ' + id + ' must still exist after recovery');
    for (const r of ['relic', 'mule']) check(back.rack.robot(r).mounts[0].tool !== null || id0(back, r), 'a robot must be fully equipped or supported on the rack after recovery (' + r + ' after ' + st[0] + ')');
  });
  function id0(L, r) { return L.rack.robot(r).mounts[0].tool === null && L.rack.counts().rack >= 1; }
}
console.log('PASS: trace: a workshop day with two jobs, exact tool places after every call, save and restore after every call, restore then the rest, recovery by abort at every call');

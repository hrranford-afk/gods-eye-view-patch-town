/* LEVEL 1 (&level=1), pure node test of the one-goal function (gift_day.js levelGoal).
   It plays the whole opening as a list of steps and asks the function at every step.
   Run: node games/living-islands/tests/first-goal-test.js */
await import('../gift_day.js');
const K = globalThis.LI_GIFT.core;
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS: ' : 'FAIL: ') + m); if (!c) fails++; };

const pos = { spares: { x: 57, z: -20 }, robot: { x: 38, z: 16 }, post: { x: 39, z: 12 }, plank: { x: 22, z: 30 }, glow: { x: 60, z: 5 } };
const base = () => ({ stage: 'dock', easy: true, sparesOpen: false, faultIdx: 2, partName: 'battery', fitting: false, plankOk: true, plankGot: false, dockDone: false, mk: 'float', pos });
/* each step: what the player does to the state, then the goal we expect */
const steps = [
  ['start', s => s, 'spares', /spares crate/i, pos.spares],
  ['open the crate', s => { s.sparesOpen = true; return s; }, 'robot', /Fit a battery/, pos.robot],
  ['tap Fit a battery (the robot is called to its bay)', s => { s.fitting = true; return s; }, 'post', /Hold on the charging post/, pos.post],
  ['hold half way (still fitting)', s => s, 'post', /Hold on the charging post/, pos.post],
  ['battery fitted', s => { s.fitting = false; s.faultIdx = -1; return s; }, 'plank', /plank on the beach/, pos.plank],
  ['plank in hand', s => { s.plankGot = true; return s; }, 'row', /Row out/, pos.glow],
  ['plank loaded, boat full', s => { s.mk = 'unload'; return s; }, 'row', /unload/, pos.glow],
  ['dock done', s => { s.dockDone = true; s.stage = 'arrive'; return s; }, null, null, null]
];
const order = [], seen = [];
let s = base();
for (const [name, act, id, re, tgt] of steps) {
  s = act(s); const g = K.levelGoal(JSON.parse(JSON.stringify(s)));
  seen.push(g); order.push(g ? g.id : null);
  if (id === null) { ok(g === null, 'after "' + name + '" there is no level goal (the game\'s own hints speak)'); continue; }
  ok(!!g && g.id === id && re.test(g.text), 'step "' + name + '": one goal "' + (g && g.id) + '": ' + (g && g.text));
  ok(!!g && !!g.target && g.target.x === tgt.x && g.target.z === tgt.z, 'step "' + name + '": the target is the thing the goal names');
}
ok(JSON.stringify(order) === JSON.stringify(['spares', 'robot', 'post', 'post', 'plank', 'row', 'row', null]), 'the order is crate, robot, post, plank, row: ' + order.join(' > '));
ok(!order.slice(0, order.indexOf('row')).includes('row') && order.indexOf('row') > order.indexOf('plank') && order.indexOf('row') > order.indexOf('post'), 'no row goal before the shore goals (battery, plank) are done');

/* exactly one goal at every step: the function returns one object (never a list), with one id and one text */
ok(seen.filter(Boolean).every(g => !Array.isArray(g) && typeof g.id === 'string' && typeof g.text === 'string' && g.text.length > 0 && Object.keys(g).sort().join() === 'id,target,text'), 'every answer is a single { id, text, target }');

/* exhaustive: every combination of the flags gives at most one goal, and a row goal only when the shore tasks are done */
let combos = 0, bad = 0, rowEarly = 0;
for (const sp of [false, true]) for (const fi of [-1, 2]) for (const fit of [false, true]) for (const po of [false, true]) for (const pg of [false, true]) for (const dd of [false, true]) for (const mk of ['float', 'unload', null]) {
  const st = { stage: 'dock', easy: true, sparesOpen: sp, faultIdx: fi, partName: 'battery', fitting: fit, plankOk: po, plankGot: pg, dockDone: dd, mk, pos };
  const g = K.levelGoal(st); combos++;
  if (g && (Array.isArray(g) || !g.id || !g.text)) bad++;
  if (g && g.id === 'row' && (!sp || fi >= 0 || (po && !pg))) rowEarly++;
}
ok(bad === 0, 'across ' + combos + ' combinations the answer is never a list or empty');
ok(rowEarly === 0, 'across ' + combos + ' combinations "row" never comes before the crate, the battery and the plank');

/* the battery goal persists until fitted: the same goal for the whole time the fault stands, with or without the hold */
let persists = true;
for (const fit of [false, true]) for (const po of [false, true]) for (const pg of [false, true]) for (const mk of ['float', 'unload', null]) {
  const g = K.levelGoal({ stage: 'dock', easy: true, sparesOpen: true, faultIdx: 2, partName: 'battery', fitting: fit, plankOk: po, plankGot: pg, dockDone: false, mk, pos });
  if (!g || (fit ? g.id !== 'post' : g.id !== 'robot')) persists = false;
}
ok(persists, 'while the battery is not fitted the goal is always the robot (tap) or the post (hold), whatever else is true');
ok(K.levelGoal({ stage: 'dock', easy: true, sparesOpen: true, faultIdx: -1, plankOk: true, plankGot: false, mk: 'float', pos }).id === 'plank', 'once fitted, the plank is next, not the boat');

/* off the opening, or without Easy start, the function says nothing: the old rules stay */
ok(K.levelGoal({ stage: 'jobs', easy: true, sparesOpen: true, faultIdx: -1, pos }) === null, 'not in the dock stage: no level goal');
ok(K.levelGoal({ stage: 'dock', easy: false, pos }) === null, 'not Easy start: no level goal');
ok(K.levelGoal(null) === null && K.levelGoal(undefined) === null, 'no state: no level goal');
/* if the world has no free plank the goal does not stall on a plank that is not there */
ok(K.levelGoal({ stage: 'dock', easy: true, sparesOpen: true, faultIdx: -1, plankOk: false, plankGot: false, mk: 'float', pos }).id === 'row', 'no plank in the world: the goal does not wait for one');
/* the tutorial fault moves to a robot that exists at every tier (high 3, low 2, ar 1) */
for (const [tier, nb] of [['high', 3], ['low', 2], ['ar', 1]]) {
  const st = { fault: [null, null, 'battery'], robots: [true, true, false], jobs: ['planks', 'metal', null] };
  const p = K.levelFault(st, nb), fault = p ? p.fault : st.fault, robots = p ? p.robots : st.robots, fi = fault.findIndex(Boolean);
  ok(fi >= 0 && fi < nb && fault.filter(Boolean).length === 1 && robots[fi] === false, tier + ' tier (' + nb + ' robots): the battery fault is on robot ' + fi + ', which exists and is switched off');
  const g = K.levelGoal({ stage: 'dock', easy: true, sparesOpen: true, faultIdx: fi, partName: 'battery', fitting: false, plankOk: true, pos });
  ok(g.id === 'robot', tier + ' tier: the goal is still the battery');
}
ok(K.levelFault({ fault: [null, null, 'battery'], robots: [true, true, false], jobs: [] }, 3) === null, 'three robots: nothing moves');
ok(K.levelGoal({ stage: 'dock', easy: true, sparesOpen: true, faultIdx: null, plankOk: true, plankGot: false, pos }).id === 'plank', 'a null fault index is no fault (not index 0)');
ok(K.levelGoal({ stage: 'dock', easy: true, sparesOpen: true, faultIdx: -1, plankOk: true, plankGot: false, pos }).id === 'plank', 'no fault at this tier: the goal passes to the plank');
/* a reload keeps the plank: the flag goes through the save */
{ const s0 = K.newState(1122, { easy: true }); s0.plankGot = true; const back = K.deserialize(K.serialize(s0)); ok(back && back.plankGot === true, 'the picked-up plank survives save and load');
  const s1 = K.newState(1122, { easy: true }); const b1 = K.deserialize(K.serialize(s1)); ok(b1 && !b1.plankGot, 'a new game has no plank flag (old saves unchanged)'); }

/* plain short words */
const texts = seen.filter(Boolean).map(g => g.text);
ok(texts.every(t => t.split(/\s+/).length <= 8 && !/[;:]/.test(t) && /[.]$/.test(t)), 'every goal text is one short plain sentence (at most 8 words): ' + texts.join(' | '));
/* the function does not change its input */
const frozen = Object.freeze(Object.assign(base(), { pos: Object.freeze(pos) }));
let threw = false; try { K.levelGoal(frozen); } catch (e) { threw = true; }
ok(!threw, 'the function does not write to its input');

console.log(n - fails + ' of ' + n + ' passed');
process.exit(fails ? 1 : 0);

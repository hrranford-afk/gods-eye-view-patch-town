// Locked trace test for the story engine: a simulated three-year run (1080 game days), saved and restored at every step.
// Plain FAIL lines, no requires beyond story.js. Deterministic and fast. Do not edit to make a broken version pass.
const S = require('../story.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
let checks = 0;
function check(ok, why) { checks++; if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
let passes = 0;
function pass(msg) { passes++; console.log('PASS: ' + msg); }
const J = (o) => JSON.stringify(o);
const cp = (o) => JSON.parse(JSON.stringify(o));

// The engine may not read a wall clock or built-in random: make both explode while it runs.
const realRandom = Math.random, realNow = Date.now;
Math.random = () => { throw new Error('the story engine used Math.random'); };
Date.now = () => { throw new Error('the story engine read the clock'); };

const REG = {
  kinds: ['storm', 'find', 'stranger', 'neighbour', 'season', 'wildlife', 'robot', 'boat', 'letter', 'bottle', 'weather', 'clue', 'delivery', 'guest', 'uncle', 'build'],
  locations: { any: 'x', home_beach: 'x', home_yard: 'x', hut: 'x', hoard: 'x', sea: 'x' },
  weather: ['storm', 'fog', 'rain', 'overcast', 'fair', 'clear'],
  tide: { any: 'x', low: 'x', high: 'x', spring_low: 'x', spring_high: 'x' },
  time: ['any', 'dawn', 'day', 'dusk', 'night'], seasons: ['spring', 'summer', 'autumn', 'winter'],
  stock: ['planks', 'rope', 'glass', 'metal'], counts: ['seals', 'birds', 'guests'], voices: ['narration', 'helper', 'office', 'bottle'],
  acts: { '0': [0, 0], '1': [1, 360], '2': [361, 720], '3': [721, 1080], '4': [1081, 1440] },
  flags: {
    robot_started: { set_by: 'game' }, has_boat: { set_by: 'game' }, storm_seen: { set_by: 'deck' }, guest_first: { set_by: 'deck' },
    item_vanished: { set_by: 'deck' }, neighbour_seen: { set_by: 'deck' }, wash_signs: { set_by: 'deck' }, great_wash_done: { set_by: 'deck' },
    picked: { set_by: 'deck' }, handed: { set_by: 'deck' }, note: { set_by: 'deck' }, stamp_a: { set_by: 'deck' }, stamp_b: { set_by: 'deck' }, stamp_c: { set_by: 'deck' },
    att_trust: { set_by: 'derived' }, att_distrust: { set_by: 'derived' }, stamps_seen_3: { set_by: 'derived' }
  }
};
function ev(id, o) {
  o = o || {};
  const act = id.indexOf('p0_') === 0 ? 0 : +id[1];
  const tr = Object.assign({ day_min: act === 0 ? 0 : (act - 1) * 360 + 1, day_max: act === 0 ? 0 : act * 360, tide: 'any', time: 'any', location: 'any' }, o.trigger || {});
  for (const k of Object.keys(tr)) if (tr[k] === undefined) delete tr[k];
  const e = { id, act, season: ['any'], kind: 'find', voice: 'narration', trigger: tr, weight: 1, repeat: 'once', cooldown_days: 0, force: false, text: 'A plain line about the shore and the tide.', effects: {}, cause: 'A thing is visible on the map.', tags: { avenue: [], attitude: [], mood: 'good' }, source: null };
  for (const k of Object.keys(o)) if (k !== 'trigger') e[k] = o[k];
  return e;
}
const LET = (id, trig, extra) => ev(id, Object.assign({ kind: 'letter', voice: 'helper', force: true, trigger: trig, text: 'A short plain letter, with no name and no signature, for the island.' }, extra || {}));
function makeDeck() {
  const E = [
    ev('p0_P1', { voice: 'office', kind: 'uncle', force: true, text: 'Dear beneficiary, we write on behalf of an estate that has named you.' }),
    LET('p0_P2', {}, { text: 'Dear you, I am sorry we never met. Somehow it was always easier to send something than to turn up.' }),
    LET('a1_L1_key', { day_min: 1, day_max: 1, time: 'dawn', location: 'home_beach' }, { effects: { flags_set: ['note'] } }),
    LET('a1_L2_evening', { day_min: 1, day_max: 1, time: 'dusk', location: 'home_yard' }),
    ev('a1_first_storm', { kind: 'storm', force: true, trigger: { day_min: 2, day_max: 12 }, effects: { stock: { planks: 4, rope: 2, metal: 2 }, flags_set: ['storm_seen'] } }),
    LET('a1_L3_storm', { day_min: 2, day_max: 12, location: 'home_yard', flags_all: ['storm_seen'] }),
    ev('a1_offer_boards', { force: true, trigger: { day_min: 3, day_max: 20, flags_all: ['storm_seen'], location: 'home_yard' }, choices: [{ id: 'take', label: 'Take the dry boards', effects: { stock: { planks: 6 }, flags_set: ['picked'], attitude: { trust: 1 } } }, { id: 'hand', label: 'Hand them back', effects: { flags_set: ['handed'], attitude: { distrust: 1 } } }] }),
    LET('a1_L4_winter', { day_min: 211, day_max: 240, location: 'home_yard' }, { season: ['winter'] }),
    LET('a1_L5_guest', { day_min: 8, day_max: 360, location: 'home_yard', flags_any: ['guest_first'] }),
    ev('a1_first_guest', { kind: 'guest', force: true, trigger: { day_min: 40, day_max: 360, location: 'home_beach', time: 'day', weather: ['fair', 'clear'] }, effects: { flags_set: ['guest_first'], counts: { guests: 1 } } }),
    ev('a2_vanish', { force: true, trigger: { day_min: 400, day_max: 480, location: 'home_yard' }, effects: { flags_set: ['item_vanished'] } }),
    LET('a2_L6_thin', { day_min: 400, day_max: 480, location: 'home_yard', flags_all: ['item_vanished'] }, { variants: { trust: 'The ledger shows what was spent. The shelf shows what is gone.' } }),
    ev('a2_stamp1', { force: true, trigger: { day_min: 370, day_max: 720, location: 'hut' }, effects: { flags_set: ['stamp_a'] } }),
    ev('a2_stamp2', { force: true, trigger: { day_min: 390, day_max: 720, location: 'hoard' }, effects: { flags_set: ['stamp_b'] } }),
    ev('a2_stamp3', { force: true, trigger: { day_min: 410, day_max: 720, location: 'sea' }, effects: { flags_set: ['stamp_c'] } }),
    LET('a2_L7_stamp', { day_min: 370, day_max: 720, location: 'home_yard', flags_all: ['stamps_seen_3'] }),
    ev('a2_neighbour', { force: true, trigger: { day_min: 420, day_max: 720, location: 'home_beach', time: 'dawn' }, effects: { flags_set: ['neighbour_seen'] } }),
    LET('a2_L8_neighbour', { day_min: 400, day_max: 720, location: 'home_yard', flags_all: ['neighbour_seen'] }),
    LET('a3_L10_quiet', { day_min: 721, day_max: 740, location: 'home_yard', credit_level_min: 2, credit_level_max: 2 }),
    ev('a3_great_wash_signs', { kind: 'storm', force: true, trigger: { day_min: 841, day_max: 930, location: 'home_yard' }, effects: { flags_set: ['wash_signs'] } }),
    ev('a3_great_wash', { kind: 'storm', force: true, trigger: { day_min: 841, day_max: 940, location: 'home_beach', after: ['a3_great_wash_signs'], wait_days: 1 }, effects: { flags_set: ['great_wash_done'], stock: { planks: 20, rope: 8, glass: 6, metal: 8 } } }),
    LET('a3_L9_wash', { day_min: 842, day_max: 960, location: 'home_yard', flags_all: ['great_wash_done'] })
  ];
  // twenty-four drawn once events and eighteen repeatable ones, spread over places, seasons, weather and tides
  const seasons = ['spring', 'summer', 'autumn', 'winter'], places = ['any', 'home_beach', 'home_yard', 'hut', 'hoard', 'sea'], weathers = [['rain', 'overcast'], ['fair', 'clear'], ['fog'], null];
  for (let i = 0; i < 24; i++) {
    const act = 1 + (i % 3);
    E.push(ev('a' + act + '_once_' + i, { trigger: { day_min: (act - 1) * 360 + 1 + i * 3, day_max: act * 360, location: places[i % places.length], weather: weathers[i % 4] || undefined }, season: i % 2 ? [seasons[i % 4]] : ['any'], effects: i % 4 === 0 ? { stock: { rope: 1 } } : i % 4 === 1 ? { flags_set: ['note'] } : {} }));
  }
  for (let i = 0; i < 18; i++) {
    const act = 1 + (i % 3);
    E.push(ev('a' + act + '_rep_' + i, { repeat: 'repeatable', cooldown_days: 25 + (i % 5) * 20, weight: 1 + (i % 3), trigger: { day_min: (act - 1) * 360 + 1 + i, day_max: act * 360, location: places[(i + 1) % places.length], tide: i % 6 === 0 ? 'low' : 'any' }, effects: i % 3 === 0 ? { stock: { glass: 1, metal: 1 } } : {}, tags: { avenue: [], attitude: i % 5 === 0 ? ['trust'] : [], mood: 'mid' } }));
  }
  return { schema_version: 1, registries: cp(REG), events: E };
}

function stateFor(day, slot, game) {
  const times = ['dawn', 'day', 'dusk', 'night'], time = times[slot];
  const where = { dawn: 'home_beach', dusk: 'home_yard', night: 'hut' };
  const roam = ['home_yard', 'hoard', 'sea', 'home_beach'];
  const weathers = ['fair', 'rain', 'overcast', 'fog', 'clear', 'fair'];
  const tides = ['any', 'low', 'high', 'spring_low', 'any', 'spring_high'];
  const h = (day * 7 + slot * 13) >>> 0;
  const flags = []; if (day >= 3) flags.push('robot_started'); if (day >= 6) flags.push('has_boat');
  return { day, time, location: slot === 1 ? roam[h % roam.length] : where[time], weather: weathers[(day + slot) % weathers.length], tide: tides[(day * 3 + slot) % tides.length], flags, stock: Object.assign({}, game.ledger), credit_level: day <= 360 ? 4 : day <= 720 ? 3 : 2, cash: 1000, robots: day >= 3 ? 1 + (day > 300 ? 1 : 0) : 0, since_storm_days: game.lastStorm < 0 ? null : day - game.lastStorm };
}
const STOCKS = ['planks', 'rope', 'glass', 'metal'];

// play a run; opts.reload replaces the live story with its restored copy after every step; opts.check verifies a snapshot at every step
function play(data, seed, opts) {
  opts = opts || {};
  const D = S.loadDeck(data);
  let story = S.createStory(D, { seed });
  const game = { ledger: { planks: 0, rope: 0, glass: 0, metal: 0 }, lastStorm: -1 }, snaps = [];
  let steps = 0;
  const step = () => {
    steps++;
    if (!opts.check && !opts.reload) return;
    const snap = story.snapshot(), back = S.restoreStory(D, cp(snap));
    check(J(back.snapshot()) === J(snap), 'step ' + steps + ': the story did not survive save and restore');
    if (opts.check) snaps.push(J(snap));
    if (opts.reload) story = back;
  };
  const applyStock = (ef) => { for (const k of Object.keys((ef && ef.stock) || {})) game.ledger[k] += ef.stock[k]; };
  const lastDay = opts.days || 1080;
  for (let day = 0; day <= lastDay; day++) {
    for (let slot = 0; slot < 4; slot++) {
      if (day === 0 && slot > 0) break;
      const state = stateFor(day, slot, game);
      for (let guard = 0; guard < 12; guard++) {
        const items = story.due(state).items;
        if (!items.length) break;
        const it = items[0], r = story.fire(it.id, 'seen on the island on day ' + day + ' at ' + state.time, state);
        check(r.ok && !r.replayed, 'a due item must fire the first time: ' + it.id);
        step();
        if (it.kind === 'storm') game.lastStorm = day;
        if (Object.keys(r.effects).length) { applyStock(r.effects); story.markApplied(r.entry.n, 'event', 'ledger entry for ' + it.id + ' on day ' + day, day); step(); }
        if (r.choices.length) {
          const c = r.choices[(day + r.entry.n) % r.choices.length], cr = story.choose(r.entry.n, c.id, 'the player picks ' + c.id, day); step();
          if (Object.keys(cr.effects).length) { applyStock(cr.effects); story.markApplied(r.entry.n, 'choice', 'ledger entry for the choice ' + c.id, day); step(); }
        }
      }
    }
  }
  return { story, D, game, snaps, steps, data };
}

const TRACE = makeDeck();
const A = play(TRACE, 21, { check: true });
check(A.steps > 200, 'the run has enough steps to mean something (' + A.steps + ')');
const log = A.story.log();

// ---------- every step restores, and every snapshot is a prefix of the final log
{
  for (let i = 0; i < A.snaps.length; i++) {
    const s = JSON.parse(A.snaps[i]);
    check(s.log.length === i + 1, 'step ' + (i + 1) + ': the snapshot holds the log so far');
    check(J(s.log) === J(log.slice(0, i + 1)), 'step ' + (i + 1) + ': the snapshot is a prefix of the final log');
  }
  pass('save and restore at every step of a three-year run (' + A.snaps.length + ' steps)');
}

// ---------- reloading the story from its save at every step gives the very same run
{
  const B = play(TRACE, 21, { reload: true });
  check(J(B.story.log()) === J(log), 'a run that is saved and reloaded at every step must be the same run');
  check(J(B.game.ledger) === J(A.game.ledger), 'the caller ledger agrees after reloading at every step');
  pass('a run reloaded at every step is identical');
}

// ---------- deterministic from the seed, never from a clock
{
  const A2 = play(makeDeck(), 21, {});
  check(J(A2.story.log()) === J(log), 'the same seed and the same deck give the same run');
  const rev = makeDeck(); rev.events.reverse();
  check(J(play(rev, 21, {}).story.log()) === J(log), 'the order of the deck does not change the run');
  const other = play(TRACE, 22, {});
  const daysA = log.filter((e) => e.type === 'fire').map((e) => e.id + '@' + e.day).join(), daysB = other.story.log().filter((e) => e.type === 'fire').map((e) => e.id + '@' + e.day).join();
  check(daysA !== daysB, 'another seed gives another run');
  pass('deterministic, no clock, no built-in random');
}

// ---------- the rules hold over the whole run
{
  const fires = log.filter((e) => e.type === 'fire'), D = A.D;
  check(log.every((e, i) => e.n === i + 1), 'the log is gapless from 1');
  check(log.every((e, i) => i === 0 || e.day >= log[i - 1].day), 'the log never runs backwards');
  const count = {}; fires.forEach((e) => { count[e.id] = (count[e.id] || 0) + 1; });
  for (const id of Object.keys(count)) { const e = D.byId.get(id); if (e.repeat === 'once') check(count[id] === 1, id + ' is once only but fired ' + count[id] + ' times'); }
  const perDay = {}; fires.forEach((e) => { if (!D.byId.get(e.id).force) perDay[e.day] = (perDay[e.day] || 0) + 1; });
  check(Object.keys(perDay).every((d) => perDay[d] <= 2), 'never more than two drawn events a day');
  const rep = fires.filter((e) => D.byId.get(e.id).repeat === 'repeatable');
  const seenDay = {}; rep.forEach((e) => { const k = e.id; if (seenDay[k] !== undefined) check(e.day - seenDay[k] >= D.byId.get(k).cooldown_days, k + ' fired inside its cooldown'); seenDay[k] = e.day; });
  // letters
  const ofLetter = (id) => fires.filter((e) => e.id === id);
  const want = ['p0_P2', 'a1_L1_key', 'a1_L2_evening', 'a1_L3_storm', 'a1_L4_winter', 'a1_L5_guest', 'a2_L6_thin', 'a2_L7_stamp', 'a2_L8_neighbour', 'a3_L10_quiet', 'a3_L9_wash'];
  for (const id of want) check(ofLetter(id).length === 1, 'the letter ' + id + ' is delivered exactly once in three years, got ' + ofLetter(id).length);
  check(ofLetter('a1_L1_key')[0].day === 1 && ofLetter('a1_L2_evening')[0].day === 1, 'L1 and L2 come on the first day');
  check(ofLetter('p0_P2')[0].day === 0 && ofLetter('p0_P1')[0].day === 0, 'the prelude letters come on day 0');
  check(ofLetter('a1_first_storm')[0].day >= 2 && ofLetter('a1_L3_storm')[0].day >= ofLetter('a1_first_storm')[0].day, 'L3 follows the first storm');
  check(S.seasonOf(ofLetter('a1_L4_winter')[0].day) === 'winter', 'L4 arrives in winter');
  check(ofLetter('a3_L10_quiet')[0].day >= 721 && ofLetter('a3_L10_quiet')[0].day <= 740, 'L10 arrives at the start of year three');
  // the Great Wash
  const wash = ofLetter('a3_great_wash'), signs = ofLetter('a3_great_wash_signs'), l9 = ofLetter('a3_L9_wash');
  check(wash.length === 1 && signs.length === 1 && l9.length === 1, 'the signs, the Great Wash and L9 each happen exactly once');
  check(wash[0].day >= 842 && wash[0].day <= 1080 && signs[0].day >= 842 && l9[0].day >= 842, 'the Great Wash and its letter never come before day 842');
  check(signs[0].day < wash[0].day && l9[0].day >= wash[0].day, 'signs, then the wash, then L9');
  check(A.story.greatWash().state === 'done' && A.story.greatWash().doneDay === wash[0].day, 'the story reports the wash as done on its day');
  const storms = fires.filter((e) => D.byId.get(e.id).kind === 'storm');
  check(storms.length === 3 && storms[0].id === 'a1_first_storm', 'storms in this deck: the small first one, then the signs and the wash');
  check(fires.filter((e) => D.byId.get(e.id).effects.flags_set && D.byId.get(e.id).effects.flags_set.indexOf('great_wash_done') >= 0).length === 1, 'exactly one event ended in the Great Wash');
  check(A.story.audit() === true, 'the finished run audits clean');
  check(A.story.lastDay() >= 721 && log.some((e) => e.day > 842), 'the run reached into year three');
  pass('rules hold over three years: once only, cooldowns, drawn cap, letters, Great Wash');
}

// ---------- effects applied exactly once
{
  const D = A.D, byN = new Map(log.map((e) => [e.n, e]));
  const expect = { planks: 0, rope: 0, glass: 0, metal: 0 }, applies = log.filter((e) => e.type === 'apply'), seen = new Set();
  for (const a of applies) {
    const k = a.fire + ':' + a.what; check(!seen.has(k), 'an effect was applied twice: ' + k); seen.add(k);
    const f = byN.get(a.fire), ev0 = D.byId.get(f.id);
    let ef;
    if (a.what === 'event') ef = ev0.effects; else { const ch = log.find((e) => e.type === 'choose' && e.fire === a.fire); ef = ev0.choices.find((c) => c.id === ch.choice).effects; }
    for (const s of STOCKS) expect[s] += (ef.stock && ef.stock[s]) || 0;
  }
  check(J(expect) === J(A.game.ledger), 'the caller ledger equals the effects the log says were applied, once each: ' + J(expect) + ' against ' + J(A.game.ledger));
  check(A.story.pending().length === 0, 'nothing is left waiting at the end of the run');
  // every named effect has exactly one apply entry
  const named = log.filter((e) => e.type === 'fire' && Object.keys(D.byId.get(e.id).effects).some((k) => ['flags_set', 'flags_clear', 'attitude'].indexOf(k) < 0)).length
    + log.filter((e) => e.type === 'choose' && Object.keys(D.byId.get(byN.get(e.fire).id).choices.find((c) => c.id === e.choice).effects).some((k) => ['flags_set', 'flags_clear', 'attitude'].indexOf(k) < 0)).length;
  check(applies.length === named, 'every named effect has exactly one apply entry (' + applies.length + ' of ' + named + ')');
  check(expect.planks > 20, 'the run applied the wash and the boards (planks ' + expect.planks + ')');
  // a caller that applies an effect twice is stopped
  const s2 = S.createStory(D, { seed: 1 }), t = { day: 3, location: 'home_yard', time: 'day', flags: ['robot_started'] };
  s2.fire('a1_first_storm', 'the first small storm leaves a few heaps', Object.assign({}, t, { day: 3 }));
  const w = s2.markApplied(1, 'event', 'ledger entry 1', 3), w2 = s2.markApplied(1, 'event', 'ledger entry 2', 3);
  check(w.replayed === false && w2.replayed === true && s2.log().filter((e) => e.type === 'apply').length === 1, 'a second apply of the same effect is a replay and adds nothing');
  pass('effects applied once');
}

// ---------- the first storm is small
{
  const first = log.find((e) => e.id === 'a1_first_storm'), ef = A.D.byId.get('a1_first_storm').effects.stock;
  check(first.day <= 12 && Object.keys(ef).reduce((s, k) => s + ef[k], 0) <= S.FIRST_STORM_MAX_UNITS, 'the first storm is early and small');
  const big = makeDeck(); big.events.find((e) => e.id === 'a1_first_storm').effects.stock = { planks: 40 };
  let m = ''; try { S.loadDeck(big); } catch (e) { m = e.message; }
  check(m.indexOf('small storm') >= 0, 'a deck whose first storm is big is refused');
  pass('the first storm is small');
}

// ---------- the same run, played with a saved copy swapped in at random, also ends the same way
{
  const D = A.D; let story = S.createStory(D, { seed: 21 }); const game = { ledger: { planks: 0, rope: 0, glass: 0, metal: 0 }, lastStorm: -1 };
  let k = 0;
  for (let day = 0; day <= 1080; day++) for (let slot = 0; slot < 4; slot++) {
    if (day === 0 && slot > 0) break;
    const state = stateFor(day, slot, game);
    for (let guard = 0; guard < 12; guard++) {
      const items = story.due(state).items; if (!items.length) break;
      const it = items[0], r = story.fire(it.id, 'seen on the island on day ' + day + ' at ' + state.time, state);
      if (it.kind === 'storm') game.lastStorm = day;
      if (Object.keys(r.effects).length) { for (const s of Object.keys(r.effects.stock || {})) game.ledger[s] += r.effects.stock[s]; story.markApplied(r.entry.n, 'event', 'ledger entry for ' + it.id + ' on day ' + day, day); }
      if (r.choices.length) { const c = r.choices[(day + r.entry.n) % r.choices.length], cr = story.choose(r.entry.n, c.id, 'the player picks ' + c.id, day); if (Object.keys(cr.effects).length) { for (const s of Object.keys(cr.effects.stock || {})) game.ledger[s] += cr.effects.stock[s]; story.markApplied(r.entry.n, 'choice', 'ledger entry for the choice ' + c.id, day); } }
      k++;
      if (k % 7 === 0) story = S.restoreStory(D, story.snapshot());
    }
    if (day % 90 === 0) story = S.restoreStory(D, story.snapshot());
  }
  check(J(story.log()) === J(log), 'a run saved and reloaded at odd moments is the same run');
  pass('reload at odd moments');
}

Math.random = realRandom; Date.now = realNow;
console.log('OK: ' + passes + ' trace groups passed, ' + log.length + ' log entries, ' + A.steps + ' steps, ' + checks + ' checks');

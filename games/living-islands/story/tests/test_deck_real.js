// Locked test: the REAL event deck (gift/events.json) against the story engine. This is the only test that reads a file.
// Plain FAIL lines. The deck is read, never edited. Do not edit to make a broken version pass.
const fs = require('fs');
const path = require('path');
const S = require('../story.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
let checks = 0;
function check(ok, why) { checks++; if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
let passes = 0;
function pass(msg) { passes++; console.log('PASS: ' + msg); }
const J = (o) => JSON.stringify(o);
const cp = (o) => JSON.parse(JSON.stringify(o));

const FILE = path.join(__dirname, '..', '..', 'gift', 'events.json');
const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));

// ---------- the real deck is accepted, with the two known notes
const v = S.validateDeck(data);
check(v.errors.length === 0, 'the real deck must pass the story rules, got: ' + v.errors.slice(0, 5).join(' | '));
check(v.warnings.length === 2 && v.warnings.every((w) => w.indexOf('day_min 841') >= 0) && v.warnings.some((w) => w.indexOf('a3_great_wash_signs') === 0) && v.warnings.some((w) => w.indexOf('a3_great_wash:') === 0), 'the only notes on the real deck are the two Great Wash events that open on day 841 (the engine clamps them to 842): ' + v.warnings.join(' | '));
const D = S.loadDeck(data);
check(D.events.length === 260 && D.events.filter((e) => e.act === 0).length === 7, 'the real deck has 260 events, 7 of them prelude');
check(D.events.filter((e) => e.force).length === 41 && D.events.filter((e) => e.repeat === 'repeatable').length === 118, 'the real deck has 41 forced and 118 repeatable events');
pass('the real deck loads (260 events, 2 gate notes)');

// ---------- the letters in the deck
const LETTERS = ['a1_L1_key', 'a1_L2_evening', 'a1_L3_storm', 'a1_L4_winter', 'a1_L5_guest', 'a2_L6_thin', 'a2_L7_stamp', 'a2_L8_neighbour', 'a3_L9_wash', 'a3_L10_quiet', 'a4_L11_last', 'a4_L12_after'];
{
  for (const id of LETTERS.concat(['p0_P1', 'p0_P2'])) check(D.byId.has(id), 'the deck has ' + id);
  for (const id of LETTERS) { const e = D.byId.get(id); check(e.kind === 'letter' && e.voice === 'helper' && e.force === true && e.repeat === 'once', id + ' is a forced, once-only helper letter'); }
  const sc = S.createStory(D, { seed: 1 }).schedule();
  const byLetter = {}; sc.forEach((r) => { if (r.letter) byLetter[r.letter] = r; });
  for (let i = 1; i <= 12; i++) check(byLetter['L' + i], 'the schedule lists L' + i);
  check(byLetter.P1 && byLetter.P2 && byLetter.P1.from === 0 && byLetter.P2.to === 0, 'the schedule lists the prelude letters on day 0');
  check(byLetter.L1.from === 1 && byLetter.L1.to === 1 && byLetter.L2.from === 1 && byLetter.L2.to === 1, 'L1 and L2 are for day 1');
  check(byLetter.L3.from === 2 && byLetter.L3.to === 12, 'L3 is for days 2 to 12');
  check(byLetter.L4.from === 211 && S.seasonOf(byLetter.L4.from) === 'winter', 'L4 opens in the first winter, day 211');
  check(byLetter.L9.from === 842 && byLetter.L9.to === 960 && byLetter.L9.needs.indexOf('great_wash_done') >= 0, 'L9 opens on day 842 and needs the Great Wash');
  const gw = sc.filter((r) => r.id.indexOf('great_wash') >= 0 && r.letter === null);
  check(gw.length === 2 && gw.every((r) => r.from === 842), 'the schedule shows both Great Wash events opening on 842, not 841');
  check(byLetter.L11.from === 1081 && byLetter.L12.from === 1425, 'L11 and L12 are in year four');
  check(sc.every((r, i) => i === 0 || sc[i - 1].from <= r.from), 'the schedule is in calendar order');
  pass('letters and the schedule');
}

// ---------- a three-year run on the real deck, saved and restored at every step
const REG = D.registries, LOCS = Object.keys(REG.locations).filter((k) => k !== 'any'), WEATHERS = REG.weather, TIDES = Object.keys(REG.tide).filter((k) => k !== 'any').concat(['any']);
const GAME = Object.keys(REG.flags).filter((k) => REG.flags[k].set_by === 'game');
function play(seed, opts) {
  opts = opts || {};
  let story = S.createStory(D, { seed }), steps = 0;
  const game = { lastStorm: -1 };
  const step = () => {
    steps++;
    const snap = story.snapshot(), back = S.restoreStory(D, cp(snap));
    check(J(back.snapshot()) === J(snap), 'step ' + steps + ': the real-deck story did not survive save and restore');
    if (opts.reload) story = back;
  };
  for (let day = 0; day <= 1080; day++) {
    for (let slot = 0; slot < 4; slot++) {
      if (day === 0 && slot > 0) break;
      const time = ['dawn', 'day', 'dusk', 'night'][slot], h = (day * 31 + slot * 17 + seed * 5) >>> 0;
      const state = {
        day, time, location: slot === 0 ? 'home_beach' : slot === 2 ? 'home_yard' : LOCS[h % LOCS.length], weather: day === 2 || (day >= 850 && day <= 900) ? 'storm' : WEATHERS[h % WEATHERS.length], tide: TIDES[(day + slot) % TIDES.length],
        flags: GAME.filter((f, i) => day >= 3 + i * 6), stock: { planks: 12, rope: 8, glass: 8, metal: 8 }, credit_level: Object.keys(REG.credit_levels).map(Number).filter((l) => day >= REG.credit_levels[l][0] && day <= REG.credit_levels[l][1])[0] || 0,
        cash: 200000, robots: 3, since_storm_days: game.lastStorm < 0 ? null : day - game.lastStorm
      };
      for (let guard = 0; guard < 15; guard++) {
        const items = story.due(state).items; if (!items.length) break;
        const it = items[0], r = story.fire(it.id, 'seen on the island on day ' + day, state);
        step();
        if (it.kind === 'storm') game.lastStorm = day;
        if (Object.keys(r.effects).length) { story.markApplied(r.entry.n, 'event', 'ledger entry for ' + it.id, day); step(); }
        if (r.choices.length) { const c = r.choices[(day + r.entry.n) % r.choices.length], cr = story.choose(r.entry.n, c.id, 'the player picks ' + c.id, day); step(); if (Object.keys(cr.effects).length) { story.markApplied(r.entry.n, 'choice', 'ledger entry for ' + c.id, day); step(); } }
      }
    }
  }
  return { story, steps };
}
const R = play(1), log = R.story.log(), fires = log.filter((e) => e.type === 'fire'), byId = (id) => fires.filter((e) => e.id === id);
{
  check(R.steps > 400, 'the real-deck run is long enough to mean something (' + R.steps + ' steps)');
  check(log.every((e, i) => e.n === i + 1) && log.every((e, i) => i === 0 || e.day >= log[i - 1].day), 'the real-deck log is gapless and never runs backwards');
  const count = {}; fires.forEach((e) => { count[e.id] = (count[e.id] || 0) + 1; });
  for (const id of Object.keys(count)) if (D.byId.get(id).repeat === 'once') check(count[id] === 1, id + ' fired more than once');
  check(R.story.audit() === true, 'the real-deck run audits clean');
  // the letters of the first year
  check(byId('p0_P1').length === 1 && byId('p0_P2').length === 1 && byId('p0_P1')[0].day === 0, 'the prelude letters arrive on day 0, once');
  check(byId('a1_L1_key').length === 1 && byId('a1_L1_key')[0].day === 1 && byId('a1_L2_evening').length === 1 && byId('a1_L2_evening')[0].day === 1, 'L1 and L2 arrive on day 1, once');
  check(byId('a1_first_storm').length === 1 && byId('a1_first_storm')[0].day <= 12 && byId('a1_L3_storm').length === 1 && byId('a1_L3_storm')[0].day >= byId('a1_first_storm')[0].day, 'the first storm comes in the first twelve days and L3 follows it');
  check(byId('a1_L4_winter').length === 1 && S.seasonOf(byId('a1_L4_winter')[0].day) === 'winter', 'L4 arrives in the first winter');
  // the Great Wash
  const signs = byId('a3_great_wash_signs'), wash = byId('a3_great_wash'), l9 = byId('a3_L9_wash');
  check(signs.length <= 1 && wash.length <= 1 && l9.length <= 1, 'the signs, the wash and L9 fire at most once');
  for (const e of fires) { const ev0 = D.byId.get(e.id); if (ev0.effects.flags_set && (ev0.effects.flags_set.indexOf('great_wash_done') >= 0 || ev0.effects.flags_set.indexOf('wash_signs') >= 0)) check(e.day >= 842 && e.day <= 1080, e.id + ' fired outside days 842 to 1080'); }
  if (l9.length) check(wash.length === 1 && l9[0].day >= wash[0].day && l9[0].day >= 842, 'L9 never comes before the Great Wash or before day 842');
  const early = fires.filter((e) => e.day < 842 && ['a3_great_wash', 'a3_great_wash_signs', 'a3_L9_wash'].indexOf(e.id) >= 0);
  check(early.length === 0, 'nothing of the Great Wash happens before day 842');
  check(wash.length === 1 && l9.length === 1, 'in this run the Great Wash and L9 both happen (' + J(wash.map((e) => e.day)) + ', ' + J(l9.map((e) => e.day)) + ')');
  check(fires.every((e) => e.day <= 1080), 'the three-year run stops at the end of year three');
  const storms = fires.filter((e) => D.byId.get(e.id).kind === 'storm').filter((e) => e.day < 842);
  for (const s of storms) { const st0 = D.byId.get(s.id).effects.stock || {}; check(Object.keys(st0).reduce((a, k) => a + Math.max(0, st0[k]), 0) <= S.FIRST_STORM_MAX_UNITS, s.id + ' is a storm before the wash and must stay small'); }
  console.log('INFO: real deck, seed 1: ' + fires.length + ' fires, ' + log.length + ' log entries, letters ' + LETTERS.concat(['p0_P1', 'p0_P2']).filter((id) => byId(id).length).map((id) => id.replace(/^[a-z0-9]+_/, '') + '@' + byId(id)[0].day).join(' '));
  pass('a three-year run on the real deck, saved and restored at every step (' + R.steps + ' steps)');
}
{
  const R2 = play(1, { reload: true });
  check(J(R2.story.log()) === J(log), 'reloading the real-deck story at every step gives the same run');
  check(J(play(1).story.log()) === J(log), 'the real-deck run is deterministic');
  check(J(play(2).story.log()) !== J(log), 'another seed gives another real-deck run');
  pass('the real-deck run is deterministic and survives reloading at every step');
}
console.log('OK: ' + passes + ' real-deck groups passed, ' + checks + ' checks');

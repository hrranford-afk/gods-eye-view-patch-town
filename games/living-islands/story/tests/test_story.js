// Locked test for the story engine (story.js). Plain FAIL lines, no requires beyond story.js.
// Do not edit to make a broken version pass.
const S = require('../story.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
let checks = 0;
function check(ok, why) { checks++; if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
let passes = 0;
function pass(msg) { passes++; console.log('PASS: ' + msg); }
const J = (o) => JSON.stringify(o);
const cp = (o) => JSON.parse(JSON.stringify(o));
function throws(fn, part, why) {
  let m = null;
  try { fn(); } catch (e) { m = String(e && e.message); }
  check(m !== null, why + ' (it did not throw)');
  if (part) check(m.indexOf(part) >= 0, why + ' (wrong reason: ' + m + ')');
  return m;
}

check(S && ['calOf', 'seasonOf', 'yearOf', 'actOf', 'dayOf', 'seasonStart', 'greatWashGate', 'validateDeck', 'loadDeck', 'createStory', 'restoreStory', 'audit'].every((k) => typeof S[k] === 'function'), 'story.js must export its calendar helpers, the gate, validateDeck, loadDeck, createStory, restoreStory and audit');
check(S.GW_FROM === 842 && S.GW_TO === 1080, 'the Great Wash window is day 842 to day 1080');

// ---------- a small deck made here (the real one is tested in test_deck_real.js)
const REG = {
  kinds: ['storm', 'find', 'stranger', 'neighbour', 'season', 'wildlife', 'robot', 'boat', 'letter', 'bottle', 'weather', 'clue', 'delivery', 'guest', 'uncle', 'build'],
  locations: { any: 'x', home_beach: 'x', home_yard: 'x', hut: 'x', hoard: 'x', sea: 'x' },
  weather: ['storm', 'fog', 'rain', 'overcast', 'fair', 'clear'],
  tide: { any: 'x', low: 'x', high: 'x', spring_low: 'x', spring_high: 'x' },
  time: ['any', 'dawn', 'day', 'dusk', 'night'],
  seasons: ['spring', 'summer', 'autumn', 'winter'],
  stock: ['planks', 'rope', 'glass', 'metal'], counts: ['seals', 'birds', 'guests'],
  voices: ['narration', 'helper', 'office', 'bottle'],
  acts: { '0': [0, 0], '1': [1, 360], '2': [361, 720], '3': [721, 1080], '4': [1081, 1440] },
  flags: {
    robot_started: { set_by: 'game' }, has_boat: { set_by: 'game' }, storm_seen: { set_by: 'deck' }, letter_L1: { set_by: 'deck' },
    letter_L9: { set_by: 'deck' }, wash_signs: { set_by: 'deck' }, great_wash_done: { set_by: 'deck' }, picked: { set_by: 'deck' },
    stamp_a: { set_by: 'deck' }, stamp_b: { set_by: 'deck' }, stamp_c: { set_by: 'deck' }, att_trust: { set_by: 'derived' }, stamps_seen_3: { set_by: 'derived' }, note: { set_by: 'deck' }
  }
};
const TEXT = 'A plain line about the shore and the tide.';
function ev(id, o) {
  o = o || {};
  const act = id.indexOf('p0_') === 0 ? 0 : +id[1];
  const tr = Object.assign({ day_min: act === 0 ? 0 : (act - 1) * 360 + 1, day_max: act === 0 ? 0 : act * 360, tide: 'any', time: 'any', location: 'any' }, o.trigger || {});
  const e = { id, act, season: ['any'], kind: 'find', voice: 'narration', trigger: tr, weight: 1, repeat: 'once', cooldown_days: 0, force: false, text: TEXT, effects: {}, cause: 'A thing is visible on the map.', tags: { avenue: [], attitude: [], mood: 'good' }, source: null };
  for (const k of Object.keys(o)) if (k !== 'trigger') e[k] = o[k];
  return e;
}
const deckData = (events, reg) => ({ schema_version: 1, registries: reg || cp(REG), events });
const load = (events) => S.loadDeck(deckData(events));
const fresh = (events, seed) => S.createStory(load(events), { seed: seed === undefined ? 7 : seed });
const st = (o) => Object.assign({ day: 1, time: 'day', tide: 'any', weather: 'fair', location: 'home_yard', flags: [], stock: {}, credit_level: 4, cash: 0, robots: 0, since_storm_days: null }, o);
const ids = (story, s) => story.due(s).items.map((i) => i.id);

// ---------- calendar
{
  const c1 = S.calOf(1);
  check(c1.year === 1 && c1.season === 'spring' && c1.monthName === 'May' && c1.dom === 1 && c1.yearDay === 1, 'day 1 is 1 May in spring of year 1');
  const seasons = [[30, 'spring'], [31, 'summer'], [120, 'summer'], [121, 'autumn'], [210, 'autumn'], [211, 'winter'], [300, 'winter'], [301, 'spring'], [360, 'spring'], [361, 'spring'], [391, 'summer'], [842, 'autumn'], [1080, 'spring']];
  for (const [d, s] of seasons) check(S.calOf(d).season === s && S.seasonOf(d) === s, 'day ' + d + ' is in ' + s);
  check(S.calOf(360).year === 1 && S.calOf(361).year === 2 && S.calOf(720).year === 2 && S.calOf(721).year === 3 && S.calOf(1080).year === 3 && S.calOf(1081).year === 4, 'years turn at days 361, 721 and 1081');
  check(S.yearOf(842) === 3 && S.calOf(842).yearDay === 122 && S.calOf(30).dom === 30 && S.calOf(31).monthName === 'June', 'year, year day and month are derived from the day');
  check(S.actOf(0) === 0 && S.actOf(1) === 1 && S.actOf(361) === 2 && S.actOf(1081) === 4 && S.actOf(1440) === 4, 'the act follows the year');
  check(S.calOf(0).season === 'any' && S.calOf(0).year === 0, 'day 0 is the prelude');
  check(S.dayOf(1, 1, 1) === 1 && S.dayOf(1, 12, 30) === 360 && S.dayOf(3, 1, 1) === 721 && S.dayOf(2, 2, 1) === 391, 'dayOf maps year, month and day of month to a game day');
  check(S.seasonStart(3, 'autumn') === 841 && S.seasonStart(1, 'winter') === 211 && S.seasonStart(2, 'summer') === 391 && S.seasonStart(1, 'spring') === 1, 'seasonStart gives the first day of a season');
  throws(() => S.calOf(-1), 'whole number', 'a negative day is refused');
  throws(() => S.calOf(1.5), 'whole number', 'a fractional day is refused');
  throws(() => S.calOf('3'), 'whole number', 'a string day is refused');
  throws(() => S.dayOf(1, 13, 1), 'bad', 'month 13 is refused');
  throws(() => S.dayOf(1, 1, 31), 'bad', 'day of month 31 is refused');
  throws(() => S.seasonStart(1, 'monsoon'), 'bad', 'an unknown season is refused');
  pass('calendar helpers');
}

// ---------- the Great Wash gate
{
  check(!S.greatWashGate(841, false).eligible && S.greatWashGate(841, false).state === 'early', 'day 841 is too early for the Great Wash');
  check(S.greatWashGate(842, false).eligible && S.greatWashGate(842, false).state === 'open', 'day 842 opens the Great Wash');
  check(S.greatWashGate(1000, false).eligible && S.greatWashGate(1080, false).eligible, 'the Great Wash stays open to the end of year three (day 1080)');
  check(!S.greatWashGate(1081, false).eligible && S.greatWashGate(1081, false).state === 'closed', 'day 1081 is past the end of year three');
  check(!S.greatWashGate(900, true).eligible && S.greatWashGate(900, true).state === 'done', 'a Great Wash that has happened does not come again');
  check(!S.greatWashGate(1, false).eligible && !S.greatWashGate(0, false).eligible && !S.greatWashGate(400, false).eligible, 'years one and two never have a Great Wash');
  check(typeof S.greatWashGate(900, false).reason === 'string' && S.greatWashGate(900, false).reason.length > 5, 'the gate gives a plain reason');
  throws(() => S.greatWashGate(1.5, false), 'whole number', 'a fractional gate day is refused');
  pass('great wash gate');
}

// ---------- deck validation: good deck and every banned thing
const GOOD = [ev('a1_one'), ev('a1_two', { kind: 'letter', voice: 'helper', force: true, text: 'The sea gives and takes. What it leaves is not rubbish, only things that have not found a use yet.' })];
check(S.validateDeck(deckData(GOOD)).errors.length === 0, 'a plain deck has no errors');
check(S.loadDeck(deckData(GOOD)).events.length === 2, 'loadDeck loads a good deck');
function bad(label, events, part, reg) {
  const v = S.validateDeck(deckData(events, reg));
  check(v.errors.length > 0, label + ' must be rejected');
  check(v.errors.some((m) => m.indexOf(part) >= 0), label + ' must give the reason "' + part + '", got: ' + v.errors.join(' | '));
  let thrown = null; try { S.loadDeck(deckData(events, reg)); } catch (e) { thrown = e; }
  check(thrown && Array.isArray(thrown.reasons) && thrown.reasons.length > 0 && thrown.message.indexOf('deck rejected') === 0, label + ': loadDeck must throw with plain reasons');
}
function good(label, events) { const v = S.validateDeck(deckData(events)); check(v.errors.length === 0, label + ' must be accepted, got: ' + v.errors.join(' | ')); }
{
  check(S.validateDeck(null).errors.length > 0 && S.validateDeck('x').errors.length > 0 && S.validateDeck({}).errors.length > 0, 'a non-deck is rejected without throwing');
  const w2 = deckData(GOOD); w2.schema_version = 2; check(S.validateDeck(w2).errors.some((m) => m.indexOf('schema_version') >= 0), 'schema version 2 is rejected');
  const w3 = deckData([]); check(S.validateDeck(w3).errors.some((m) => m.indexOf('events') >= 0), 'an empty deck is rejected');
  const w4 = deckData(GOOD); delete w4.registries.flags; check(S.validateDeck(w4).errors.length > 0, 'a deck without a flag registry is rejected');
  bad('duplicate id', [ev('a1_one'), ev('a1_one')], 'duplicate id');
  bad('bad id', [ev('a1 one')], 'bad or missing id');
  bad('id prefix', [ev('a1_one', { act: 2 })], 'must start with');
  bad('no cause', [ev('a1_one', { cause: '  ' })], 'cause is required');
  bad('short text', [ev('a1_one', { text: 'Too short.' })], 'shorter than');
  bad('long text', [ev('a1_one', { text: 'x'.repeat(261) })], 'longer than');
  bad('long letter', [ev('a1_one', { kind: 'letter', voice: 'helper', force: true, text: 'x'.repeat(331) })], 'longer than 330');
  good('a letter of 330 characters', [ev('a1_one', { kind: 'letter', voice: 'helper', force: true, text: 'a'.repeat(330) })]);
  good('a prelude text of 414 characters', [ev('p0_one', { text: 'a'.repeat(414) })]);
  bad('prelude too long', [ev('p0_one', { text: 'a'.repeat(701) })], 'longer than 700');
  bad('bad kind', [ev('a1_one', { kind: 'magic' })], 'unregistered kind');
  bad('bad voice', [ev('a1_one', { voice: 'ghost' })], 'unregistered voice');
  bad('bad season', [ev('a1_one', { season: ['monsoon'] })], 'bad season');
  bad('bad repeat', [ev('a1_one', { repeat: 'twice' })], 'repeat must be');
  bad('repeatable without cooldown', [ev('a1_one', { repeat: 'repeatable', cooldown_days: 0 })], 'cooldown');
  bad('force not boolean', [ev('a1_one', { force: 'yes' })], 'force must be');
  bad('zero weight', [ev('a1_one', { weight: 0 })], 'weight');
  bad('days outside act', [ev('a1_one', { trigger: { day_max: 400 } })], 'outside act');
  bad('min above max', [ev('a1_one', { trigger: { day_min: 50, day_max: 40 } })], 'min not above max');
  bad('bad tide', [ev('a1_one', { trigger: { tide: 'flood' } })], 'unregistered tide');
  bad('bad time', [ev('a1_one', { trigger: { time: 'noon' } })], 'unregistered time');
  bad('bad location', [ev('a1_one', { trigger: { location: 'moon' } })], 'unregistered location');
  bad('bad weather', [ev('a1_one', { trigger: { weather: ['hail'] } })], 'unregistered weather');
  bad('bad trigger flag', [ev('a1_one', { trigger: { flags_all: ['nope'] } })], 'unregistered flag');
  bad('bad credit level', [ev('a1_one', { trigger: { credit_level_min: 7 } })], 'credit_level_min');
  bad('credit min above max', [ev('a1_one', { trigger: { credit_level_min: 3, credit_level_max: 2 } })], 'above credit_level_max');
  bad('bad stock_min', [ev('a1_one', { trigger: { stock_min: { gold: 3 } } })], 'stock_min');
  bad('unknown after', [ev('a1_one', { trigger: { after: ['a1_ghost'] } })], 'unknown event');
  bad('after circle', [ev('a1_one', { trigger: { after: ['a1_two'] } }), ev('a1_two', { trigger: { after: ['a1_one'] } })], 'circle');
  // banned content
  bad('AI named in act one', [ev('a1_one', { text: 'Somewhere an AI is watching over the island.' })], 'AI in act one');
  bad('AI named in the prelude', [ev('p0_one', { text: 'Somewhere an artificial mind is watching over you.' })], 'AI in act one');
  good('the word AI in act three is not an act one breach', [ev('a3_one', { text: 'A guest jokes that an AI could sort the heaps.' })]);
  bad('uncle in a helper line', [ev('a1_one', { voice: 'helper', text: 'You have your uncle to thank for this island.' })], 'family relation');
  bad('relative in an office line', [ev('a1_one', { voice: 'office', text: 'We cannot confirm that you have a relative.' })], 'family relation');
  bad('family in a helper line', [ev('a1_one', { voice: 'helper', text: 'Think of me as family and rest easy.' })], 'family relation');
  good('the one allowed phrase', [ev('a1_one', { voice: 'helper', text: 'This was left by someone who has always thought of you as family.' })]);
  good('a neighbour guesses at family', [ev('a3_one', { text: 'A visitor says: so you have family with an island.' })]);
  bad('a real brand', [ev('a1_one', { text: 'The robot was a Roomba with a worn belt on the table.' })], 'real brand');
  bad('a real place', [ev('a1_one', { text: 'The crate was franked in London and sent on.' })], 'real place');
  bad('gore', [ev('a1_one', { text: 'The wave left a pool of blood on the sand.' })], 'gory');
  bad('despair', [ev('a1_one', { text: 'It felt hopeless, and nothing would ever grow.' })], 'hopeful');
  bad('markup', [ev('a1_one', { text: 'A plain line <b>with markup</b> in it, not allowed.' })], 'angle brackets');
  bad('markup in a variant', [ev('a2_one', { variants: { trust: 'A plain line <b>bold</b> for the player.' } })], 'angle brackets');
  bad('banned word in a cause', [ev('a1_one', { cause: 'A skull washes up on the beach.' })], 'cause');
  bad('banned word in a choice label', [ev('a1_one', { choices: [{ id: 'c1', label: 'Go to Paris', effects: {} }] })], 'real place');
  bad('helper letter mentions money as a reward', [ev('a1_one', { kind: 'letter', voice: 'helper', force: true, text: 'Keep going and a reward will come to you soon.' })], 'money');
  bad('helper letter asks something', [ev('a1_one', { kind: 'letter', voice: 'helper', force: true, text: 'Will you look after the lamp this winter, please?' })], 'asks the player');
  bad('helper makes a speech', [ev('a1_one', { voice: 'helper', text: 'You are here to save humanity from what comes next.' })], 'saving the world');
  bad('helper names the office', [ev('a1_one', { voice: 'helper', text: 'The office has sent this along with the boat.' })], 'office, an uncle or the inheritance');
  good('narration may speak of an office', [ev('a1_one', { text: 'A small dull office with a brass plate and a clerk.' })]);
  good('narration may count cash', [ev('a1_one', { text: 'You count the cash left in the tin and find enough for rope.' })]);
  good('a helper line that is not a letter may name a price', [ev('a1_one', { voice: 'helper', text: 'The part was cheap, a few pounds, and it fits the old cart.' })]);
  good('a helper line may use "offer" and "kinder"', [ev('a1_one', { voice: 'helper', text: 'Take what the shore will offer and be kinder to the tired.' })]);
  // effects
  bad('unknown effect key', [ev('a1_one', { effects: { gold: 5 } })], 'unknown effect');
  bad('unregistered stock kind', [ev('a1_one', { effects: { stock: { gold: 2 } } })], 'unregistered kind');
  bad('fractional stock', [ev('a1_one', { effects: { stock: { planks: 1.5 } } })], 'whole number');
  bad('unregistered counts kind', [ev('a1_one', { effects: { counts: { dragons: 1 } } })], 'unregistered kind');
  bad('derived flag set by an event', [ev('a1_one', { effects: { flags_set: ['att_trust'] } })], 'derived flag');
  bad('game flag set by an event', [ev('a1_one', { effects: { flags_set: ['robot_started'] } })], 'game flag');
  bad('unregistered flag set', [ev('a1_one', { effects: { flags_set: ['nope'] } })], 'unregistered flag');
  bad('flags_clear on a derived flag', [ev('a1_one', { effects: { flags_clear: ['stamps_seen_3'] } })], 'derived flag');
  bad('unknown attitude', [ev('a1_one', { effects: { attitude: { smug: 1 } } })], 'unknown attitude');
  bad('fractional attitude', [ev('a1_one', { effects: { attitude: { trust: 0.5 } } })], 'whole number');
  bad('effects not an object', [ev('a1_one', { effects: 5 })], 'effects must be an object');
  bad('credit_delta not a number', [ev('a1_one', { effects: { credit_delta: 'lots' } })], 'must be a number');
  // choices and variants
  bad('empty choices', [ev('a1_one', { choices: [] })], 'choices must be');
  bad('duplicate choice ids', [ev('a1_one', { choices: [{ id: 'c1', label: 'One', effects: {} }, { id: 'c1', label: 'Two', effects: {} }] })], 'duplicate choice id');
  bad('choice without label', [ev('a1_one', { choices: [{ id: 'c1', label: '', effects: {} }] })], 'needs an id and a label');
  bad('choice with a derived flag', [ev('a1_one', { choices: [{ id: 'c1', label: 'One', effects: { flags_set: ['att_trust'] } }] })], 'derived flag');
  bad('variant for an unknown attitude', [ev('a2_one', { variants: { smug: 'Some other plain words for the line.' } })], 'unknown attitude');
  // letters
  bad('a letter that is not forced', [ev('a1_L1_key', { kind: 'letter', voice: 'helper', force: false })], 'forced, once-only');
  bad('a letter that repeats', [ev('a1_L1_key', { kind: 'letter', voice: 'helper', force: true, repeat: 'repeatable', cooldown_days: 3 })], 'forced, once-only');
  bad('a letter in the wrong voice', [ev('a1_L1_key', { kind: 'letter', voice: 'office', force: true })], 'forced, once-only');
  // the Great Wash and small storms
  bad('a Great Wash that repeats', [ev('a3_wash', { kind: 'storm', repeat: 'repeatable', cooldown_days: 5, effects: { flags_set: ['great_wash_done'] } })], 'fires once');
  bad('a Great Wash past year three', [ev('a4_wash', { kind: 'storm', trigger: { day_min: 1081, day_max: 1100 }, effects: { flags_set: ['great_wash_done'] } })], 'past the end of year three');
  bad('a signs event past year three', [ev('a4_signs', { kind: 'storm', trigger: { day_min: 1081, day_max: 1100 }, effects: { flags_set: ['wash_signs'] } })], 'past the end of year three');
  {
    const v = S.validateDeck(deckData([ev('a3_wash', { kind: 'storm', trigger: { day_min: 841, day_max: 940 }, effects: { flags_set: ['great_wash_done'] } })]));
    check(v.errors.length === 0 && v.warnings.length === 1 && v.warnings[0].indexOf('841') >= 0 && v.warnings[0].indexOf('clamps') >= 0, 'a Great Wash that starts on day 841 is a warning (the engine clamps it), not an error');
  }
  good('a Great Wash that starts on day 842', [ev('a3_wash', { kind: 'storm', trigger: { day_min: 842, day_max: 940 }, effects: { flags_set: ['great_wash_done'], stock: { planks: 20, rope: 8, glass: 6, metal: 8 } } })]);
  bad('a small storm that hauls too much', [ev('a1_storm', { kind: 'storm', effects: { stock: { planks: 30, rope: 6 } } })], 'small storm hauls at most');
  good('a small storm of 35 units', [ev('a1_storm', { kind: 'storm', effects: { stock: { planks: 30, rope: 5 } } })]);
  bad('the first storm shows a hulk', [ev('a1_storm', { kind: 'storm', text: 'The sea drops a whole hulk on the beach for you.' })], 'no hulk');
  pass('deck validation and banned content');
}

// ---------- eligibility, one trigger field at a time
{
  const E = (id, trigger, extra) => ev(id, Object.assign({ trigger, force: true }, extra || {}));
  const one = (e, s) => ids(fresh([e]), s);
  check(one(E('a1_d', { day_min: 5, day_max: 9 }), st({ day: 4 })).length === 0 && one(E('a1_d', { day_min: 5, day_max: 9 }), st({ day: 5 })).length === 1 && one(E('a1_d', { day_min: 5, day_max: 9 }), st({ day: 9 })).length === 1 && one(E('a1_d', { day_min: 5, day_max: 9 }), st({ day: 10 })).length === 0, 'the day window is inclusive at both ends');
  check(one(E('a1_s', {}, { season: ['summer'] }), st({ day: 30 })).length === 0 && one(E('a1_s', {}, { season: ['summer'] }), st({ day: 31 })).length === 1 && one(E('a1_s', {}, { season: ['spring', 'winter'] }), st({ day: 211 })).length === 1, 'the season list follows the calendar');
  check(one(E('a1_t', { time: 'dawn' }), st({ time: 'dusk' })).length === 0 && one(E('a1_t', { time: 'dawn' }), st({ time: 'dawn' })).length === 1 && one(E('a1_t', { time: 'dawn' }), st({ time: undefined })).length === 0, 'time must match, and an unknown time does not');
  check(one(E('a1_l', { location: 'hut' }), st({ location: 'home_yard' })).length === 0 && one(E('a1_l', { location: 'hut' }), st({ location: 'hut' })).length === 1 && one(E('a1_l', { location: 'hut' }), st({ location: undefined })).length === 0, 'location must match');
  check(one(E('a1_w', { weather: ['rain', 'fog'] }), st({ weather: 'fair' })).length === 0 && one(E('a1_w', { weather: ['rain', 'fog'] }), st({ weather: 'fog' })).length === 1, 'weather must be on the list');
  check(one(E('a1_ti', { tide: 'low' }), st({ tide: 'high' })).length === 0 && one(E('a1_ti', { tide: 'low' }), st({ tide: 'low' })).length === 1 && one(E('a1_ti', { tide: 'low' }), st({ tide: 'spring_low' })).length === 1, 'a spring low counts as a low');
  check(one(E('a1_th', { tide: 'high' }), st({ tide: 'spring_high' })).length === 1 && one(E('a1_th', { tide: 'high' }), st({ tide: 'spring_low' })).length === 0 && one(E('a1_ts', { tide: 'spring_low' }), st({ tide: 'low' })).length === 0 && one(E('a1_ts', { tide: 'spring_low' }), st({ tide: 'spring_low' })).length === 1, 'a high is not a low, and a plain low is not a spring low');
  check(one(E('a1_f1', { flags_all: ['has_boat', 'robot_started'] }), st({ flags: ['has_boat'] })).length === 0 && one(E('a1_f1', { flags_all: ['has_boat', 'robot_started'] }), st({ flags: ['has_boat', 'robot_started'] })).length === 1, 'flags_all needs every flag');
  check(one(E('a1_f2', { flags_any: ['has_boat', 'robot_started'] }), st({ flags: [] })).length === 0 && one(E('a1_f2', { flags_any: ['has_boat', 'robot_started'] }), st({ flags: ['robot_started'] })).length === 1, 'flags_any needs one flag');
  check(one(E('a1_f3', { flags_none: ['has_boat'] }), st({ flags: ['has_boat'] })).length === 0 && one(E('a1_f3', { flags_none: ['has_boat'] }), st({ flags: [] })).length === 1, 'flags_none refuses a set flag');
  check(one(E('a1_f4', { flags_all: ['has_boat'] }), st({ flags: { has_boat: true } })).length === 1 && one(E('a1_f4', { flags_all: ['has_boat'] }), st({ flags: { has_boat: false } })).length === 0 && one(E('a1_f4', { flags_all: ['has_boat'] }), { day: 1 }).length === 0, 'caller flags may be a list or an object; an object value of false is not set');
  check(one(E('a1_sm', { stock_min: { planks: 3 } }), st({ stock: { planks: 2 } })).length === 0 && one(E('a1_sm', { stock_min: { planks: 3 } }), st({ stock: { planks: 3 } })).length === 1 && one(E('a1_sm', { stock_min: { planks: 3 } }), st({ stock: {} })).length === 0, 'stock_min needs the stock');
  check(one(E('a1_sx', { stock_max: { rope: 2 } }), st({ stock: { rope: 3 } })).length === 0 && one(E('a1_sx', { stock_max: { rope: 2 } }), st({ stock: { rope: 2 } })).length === 1 && one(E('a1_sx', { stock_max: { rope: 2 } }), st({ stock: {} })).length === 0, 'stock_max caps the stock');
  check(one(E('a1_c', { credit_level_min: 2, credit_level_max: 3 }), st({ credit_level: 4 })).length === 0 && one(E('a1_c', { credit_level_min: 2, credit_level_max: 3 }), st({ credit_level: 1 })).length === 0 && one(E('a1_c', { credit_level_min: 2, credit_level_max: 3 }), st({ credit_level: 2 })).length === 1 && one(E('a1_c', { credit_level_min: 2, credit_level_max: 3 }), st({ credit_level: 3 })).length === 1 && one(E('a1_c', { credit_level_min: 2 }), st({ credit_level: undefined })).length === 0, 'credit level window');
  check(one(E('a1_ca', { cash_min: 100 }), st({ cash: 99 })).length === 0 && one(E('a1_ca', { cash_min: 100 }), st({ cash: 100 })).length === 1, 'cash_min');
  check(one(E('a1_r', { robots_min: 2 }), st({ robots: 1 })).length === 0 && one(E('a1_r', { robots_min: 2 }), st({ robots: 2 })).length === 1, 'robots_min');
  check(one(E('a1_ss', { since_storm_days_min: 1, since_storm_days_max: 3 }), st({ since_storm_days: 0 })).length === 0 && one(E('a1_ss', { since_storm_days_min: 1, since_storm_days_max: 3 }), st({ since_storm_days: 1 })).length === 1 && one(E('a1_ss', { since_storm_days_min: 1, since_storm_days_max: 3 }), st({ since_storm_days: 3 })).length === 1 && one(E('a1_ss', { since_storm_days_min: 1, since_storm_days_max: 3 }), st({ since_storm_days: 4 })).length === 0 && one(E('a1_ss', { since_storm_days_min: 1, since_storm_days_max: 3 }), st({ since_storm_days: null })).length === 0, 'days since the storm');
  // derived flags
  {
    const e = E('a1_att', { flags_all: ['att_trust'] }), s0 = fresh([ev('a1_gain', { force: true, effects: { attitude: { trust: 2 } } }), ev('a1_gain2', { force: true, trigger: { day_min: 2, day_max: 5 }, effects: { attitude: { trust: 1 } } }), e]);
    check(ids(s0, st({ day: 1 })).indexOf('a1_att') < 0, 'two trust points are not yet a lean');
    s0.fire('a1_gain', 'the player is trusting', st({ day: 1 }));
    check(s0.attitude().trust === 2 && ids(s0, st({ day: 2 })).indexOf('a1_att') < 0, 'still two points');
    s0.fire('a1_gain2', 'one more trusting act', st({ day: 2 }));
    check(s0.attitude().trust === 3 && ids(s0, st({ day: 3 })).indexOf('a1_att') >= 0, 'three points make the derived flag att_trust');
    const stamps = fresh([ev('a1_s1', { force: true, effects: { flags_set: ['stamp_a'] } }), ev('a1_s2', { force: true, effects: { flags_set: ['stamp_b'] } }), ev('a1_s3', { force: true, effects: { flags_set: ['stamp_c'] } }), ev('a1_st', { force: true, trigger: { flags_all: ['stamps_seen_3'] } })]);
    stamps.fire('a1_s1', 'a stamp is seen', st()); stamps.fire('a1_s2', 'a stamp is seen', st()); stamps.fire('a1_s3', 'a stamp is seen', st());
    check(ids(stamps, st({ day: 2 })).indexOf('a1_st') >= 0, 'three different stamp flags make stamps_seen_3');
    const two = fresh([ev('a1_s1', { force: true, effects: { flags_set: ['stamp_a'] } }), ev('a1_s2', { force: true, effects: { flags_set: ['stamp_b'] } }), ev('a1_st', { force: true, trigger: { flags_all: ['stamps_seen_3'] } })]);
    two.fire('a1_s1', 'a stamp is seen', st()); two.fire('a1_s2', 'a stamp is seen', st());
    check(ids(two, st({ day: 2 })).indexOf('a1_st') < 0, 'two stamps are not three');
    check(ids(fresh([ev('a1_st', { force: true, trigger: { flags_all: ['stamps_seen_3'] } })]), st({ flags: ['stamp_a', 'stamp_b', 'stamp_c'] })).length === 1, 'stamps held by the caller count too');
  }
  // after + wait_days
  {
    const sA = fresh([ev('a1_first', { force: true }), ev('a1_next', { force: true, trigger: { after: ['a1_first'], wait_days: 2 } })]);
    check(J(ids(sA, st({ day: 5 }))) === J(['a1_first']), 'the second event waits for the first');
    sA.fire('a1_first', 'the first thing happens', st({ day: 5 }));
    check(ids(sA, st({ day: 5 })).length === 0 && ids(sA, st({ day: 6 })).length === 0 && J(ids(sA, st({ day: 7 }))) === J(['a1_next']), 'it waits two further days after the first has fired');
    const sB = fresh([ev('a1_first', { force: true }), ev('a1_next', { force: true, trigger: { after: ['a1_first'] } })]);
    sB.fire('a1_first', 'the first thing happens', st({ day: 5 }));
    check(J(ids(sB, st({ day: 5 }))) === J(['a1_next']), 'with no wait the second may fire the same day');
  }
  // state checks
  {
    const s0 = fresh([ev('a1_x', { force: true })]);
    throws(() => s0.due(null), 'object', 'a null state is refused');
    throws(() => s0.due({ day: 1.5 }), 'whole number', 'a fractional day is refused');
    throws(() => s0.due({ day: 1, season: 'winter' }), 'disagrees with the calendar', 'a season that disagrees with the day is refused');
    check(s0.due({ day: 1, season: 'spring' }).items.length === 1, 'a matching season is accepted');
    throws(() => s0.due({ day: 1, time: 'noon' }), 'time', 'an unknown time is refused');
    throws(() => s0.due({ day: 1, tide: 'flood' }), 'tide', 'an unknown tide is refused');
    throws(() => s0.due({ day: 1, weather: 'hail' }), 'weather', 'an unknown weather is refused');
    throws(() => s0.due({ day: 1, location: 'moon' }), 'location', 'an unknown location is refused');
    throws(() => s0.due({ day: 1, credit_level: 9 }), 'credit_level', 'a bad credit level is refused');
    throws(() => s0.due({ day: 1, cash: 'x' }), 'cash', 'a bad cash value is refused');
    throws(() => s0.due({ day: 1, robots: -1 }), 'robots', 'a bad robot count is refused');
    throws(() => s0.due({ day: 1, stock: 3 }), 'stock', 'a bad stock is refused');
    throws(() => s0.due({ day: 1, flags: 5 }), 'flags', 'bad flags are refused');
    throws(() => s0.due({ day: 1, since_storm_days: 'x' }), 'since_storm_days', 'bad storm days are refused');
  }
  pass('eligibility');
}

// ---------- the Great Wash in the engine
{
  const wash = [
    ev('a3_signs', { kind: 'storm', force: true, trigger: { day_min: 841, day_max: 930 }, effects: { flags_set: ['wash_signs'] } }),
    ev('a3_wash', { kind: 'storm', force: true, trigger: { day_min: 841, day_max: 940, after: ['a3_signs'] }, effects: { flags_set: ['great_wash_done'] } }),
    ev('a3_L9_wash', { kind: 'letter', voice: 'helper', force: true, trigger: { day_min: 842, day_max: 960, flags_all: ['great_wash_done'] }, text: 'Everything the sea has been holding came at once. It is a lot.' }),
    ev('a3_again', { kind: 'storm', force: true, trigger: { day_min: 721, day_max: 1080 }, effects: { flags_set: ['note'] } })
  ];
  const s0 = fresh(wash);
  check(ids(s0, st({ day: 841 })).indexOf('a3_signs') < 0 && ids(s0, st({ day: 841 })).indexOf('a3_wash') < 0, 'the Great Wash events do not become due on day 841, whatever the deck window says');
  throws(() => s0.fire('a3_signs', 'the glass falls and falls', st({ day: 841 })), 'Great Wash gate', 'the signs cannot fire on day 841');
  check(s0.log().length === 0, 'a refused fire leaves no log entry');
  check(ids(s0, st({ day: 842 })).indexOf('a3_signs') >= 0, 'the signs are due on day 842');
  s0.fire('a3_signs', 'the glass falls and falls', st({ day: 842 }));
  check(ids(s0, st({ day: 842 })).indexOf('a3_wash') >= 0, 'the Great Wash is due once the signs have shown');
  check(s0.greatWash().state === 'open' && s0.greatWash().doneDay === 0, 'the story reports the gate as open and not yet done');
  check(ids(s0, st({ day: 842 })).indexOf('a3_L9_wash') < 0, 'L9 does not come before the Great Wash');
  s0.fire('a3_wash', 'the sea lets go in the night', st({ day: 843 }));
  check(s0.greatWash().state === 'done' && s0.greatWash().doneDay === 843, 'the story reports the Great Wash as done on its day');
  check(J(ids(s0, st({ day: 843 }))) === J(['a3_L9_wash', 'a3_again']), 'L9 follows the Great Wash, and a letter comes before other forced events');
  const again = s0.fire('a3_wash', 'the sea lets go once more', st({ day: 900 }));
  check(again.replayed === true && s0.fired('a3_wash') === 1, 'the Great Wash fires once; asking again answers with the first');
  // a deck that offers a second wash event
  const two = fresh([ev('a3_w1', { kind: 'storm', force: true, trigger: { day_min: 842, day_max: 900 }, effects: { flags_set: ['great_wash_done'] } }), ev('a3_w2', { kind: 'storm', force: true, trigger: { day_min: 842, day_max: 900 }, effects: { flags_set: ['great_wash_done'] } })]);
  two.fire('a3_w1', 'the sea lets go in the night', st({ day: 850 }));
  check(ids(two, st({ day: 851 })).length === 0, 'a second Great Wash event is never due after the first');
  throws(() => two.fire('a3_w2', 'the sea lets go again', st({ day: 851 })), 'Great Wash gate', 'a second Great Wash is refused');
  // after year three
  const late = fresh([ev('a3_w1', { kind: 'storm', force: true, trigger: { day_min: 1070, day_max: 1080 }, effects: { flags_set: ['great_wash_done'] } })]);
  check(ids(late, st({ day: 1080 })).length === 1 && late.greatWash(1080).state === 'open' && late.greatWash(1081).state === 'closed' && late.greatWash(841).state === 'early', 'the Great Wash may fire on the last day of year three, and the story reports the gate for any day');
  pass('great wash in the engine');
}

// ---------- order and determinism
{
  const forced = [
    ev('a2_late', { force: true, trigger: { day_min: 400, day_max: 500 } }),
    ev('a1_zeta', { force: true, trigger: { day_min: 3, day_max: 20 } }),
    ev('a1_alpha', { force: true, trigger: { day_min: 3, day_max: 20 } }),
    ev('a1_early', { force: true, trigger: { day_min: 1, day_max: 20 } }),
    ev('a1_L9_letter', { kind: 'letter', voice: 'helper', force: true, trigger: { day_min: 9, day_max: 20 } }),
    ev('a2_L1_letter', { kind: 'letter', voice: 'helper', force: true, trigger: { day_min: 380, day_max: 500 } })
  ];
  const s0 = fresh(forced), want = ['a1_L9_letter', 'a1_early', 'a1_alpha', 'a1_zeta'];
  check(J(ids(s0, st({ day: 10 }))) === J(want), 'forced order: letters first, then act, then opening day, then id; got ' + J(ids(s0, st({ day: 10 }))));
  check(J(ids(s0, st({ day: 450 }))) === J(['a2_L1_letter', 'a2_late']), 'a letter comes before another forced event of the same act');
  check(J(s0.due(st({ day: 10 })).items.map((i) => i.order)) === '[1,2,3,4]', 'the order numbers count from 1');
  check(s0.due(st({ day: 10 })).items.every((i) => i.force === true && i.slot === 'forced' && typeof i.reason === 'string' && i.reason.indexOf('forced') === 0 && i.reason.indexOf('day 10') >= 0), 'every due item carries a plain reason');
  const rev = fresh(forced.slice().reverse());
  check(J(rev.due(st({ day: 10 }))) === J(s0.due(st({ day: 10 }))), 'the order does not depend on the order of the deck');
  check(J(s0.due(st({ day: 10 }))) === J(s0.due(st({ day: 10 }))), 'asking twice gives the same answer');
  const src = st({ day: 10 }), before = J(src); s0.due(src); check(J(src) === before, 'due never changes the state it is given');
  // the draw
  const R = { repeat: 'repeatable', cooldown_days: 1, trigger: { day_min: 1, day_max: 360 } };
  const pool = [ev('a1_a', R), ev('a1_b', R), ev('a1_c', R)];
  const p1 = fresh(pool, 5), p1b = fresh(pool.slice().reverse(), 5), p2 = fresh(pool, 6);
  let drawnDays = 0, seconds = 0, differs = 0;
  for (let d = 1; d <= 360; d++) {
    const a = p1.due(st({ day: d })), b = p1b.due(st({ day: d })), c = p2.due(st({ day: d }));
    check(J(a) === J(b), 'the draw does not depend on the order of the deck (day ' + d + ')');
    check(J(a) === J(p1.due(st({ day: d }))), 'the draw is the same each time it is asked (day ' + d + ')');
    check(a.items.length <= 2 && a.items.every((i) => i.force === false), 'at most two drawn events a day');
    if (a.items.length >= 1) drawnDays++;
    if (a.items.length === 2) { seconds++; check(a.items[0].id !== a.items[1].id && a.items[0].slot === 'draw1' && a.items[1].slot === 'draw2' && a.items[0].reason.indexOf('drawn') === 0, 'a second draw is a different event'); }
    if (J(a) !== J(c)) differs++;
    check(J(a.items.map((i) => i.id)) === J(p1.due(st({ day: d, time: 'dusk' })).items.map((i) => i.id)), 'the draw for a day does not depend on the time of day (day ' + d + ')');
  }
  check(drawnDays > 360 * 0.5 && drawnDays < 360 * 0.75, 'about 62 percent of days draw something, got ' + drawnDays + ' of 360');
  check(seconds > 5 && seconds < 360 * 0.2, 'a second draw is uncommon, got ' + seconds);
  check(differs > 50, 'another seed draws another story (differs on ' + differs + ' days)');
  // weights, far places and the attitude lean
  const heavy = fresh([ev('a1_heavy', Object.assign({ weight: 6 }, R)), ev('a1_light', Object.assign({ weight: 1 }, R))], 3);
  let h = 0, l = 0;
  for (let d = 1; d <= 360; d++) { const it = heavy.due(st({ day: d })).items.filter((i) => i.slot === 'draw1'); if (it.length) { if (it[0].id === 'a1_heavy') h++; else l++; } }
  check(h > l * 3, 'a heavier event is drawn more often (' + h + ' to ' + l + ')');
  const farR = Object.assign({}, R, { trigger: { day_min: 1, day_max: 360, location: 'hoard' } });
  const far = fresh([ev('a1_far', farR), ev('a1_near', R)], 3);
  let f = 0, n = 0;
  for (let d = 1; d <= 360; d++) { const it = far.due(st({ day: d, location: 'hoard' })).items.filter((i) => i.slot === 'draw1'); if (it.length) { if (it[0].id === 'a1_far') f++; else n++; } }
  check(n > f * 1.1, 'a far place is drawn less often than a near one (' + f + ' far, ' + n + ' near)');
  const lean = fresh([ev('a1_lead', { force: true, effects: { attitude: { trust: 3 } } }), ev('a1_trust', Object.assign({ tags: { attitude: ['trust'], avenue: [], mood: 'good' } }, R)), ev('a1_plain', R)], 3);
  lean.fire('a1_lead', 'the player trusts the helper', st({ day: 1 }));
  let tr = 0, pl = 0;
  for (let d = 2; d <= 360; d++) { const it = lean.due(st({ day: d })).items.filter((i) => i.slot === 'draw1'); if (it.length) { if (it[0].id === 'a1_trust') tr++; else pl++; } }
  check(tr > pl * 1.2, 'a soft lean makes the matching event more likely but never certain (' + tr + ' to ' + pl + ')');
  check(pl > 20, 'the other events are never zero');
  pass('order and determinism');
}

// ---------- firing: once only, atomic, logged, idempotent
{
  const deck = [
    ev('a1_L1_key', { kind: 'letter', voice: 'helper', force: true, trigger: { day_min: 1, day_max: 1, time: 'dawn', location: 'home_beach' }, effects: { flags_set: ['letter_L1'] }, text: 'This island is yours. So is what is in the ledger. Spend it slowly.' }),
    ev('a1_gift', { force: true, effects: { stock: { planks: 2, rope: 1 }, flags_set: ['note'], counts: { guests: 1 }, cash_delta: 50 } }),
    ev('a1_rep', { force: true, repeat: 'repeatable', cooldown_days: 5, trigger: { day_min: 1, day_max: 360 } }),
    ev('a1_choice', { force: true, trigger: { day_min: 2, day_max: 10 }, choices: [{ id: 'take', label: 'Take the boards', effects: { stock: { planks: 4 }, flags_set: ['picked'], attitude: { trust: 1 } } }, { id: 'hand', label: 'Hand them back', effects: { attitude: { distrust: 1 } } }] })
  ];
  const FD = load(deck), s = S.createStory(FD, { seed: 11 });
  const day1 = st({ day: 1, time: 'dawn', location: 'home_beach' });
  throws(() => s.fire('a1_L1_key', 'the lid lifts', st({ day: 1, time: 'dusk', location: 'home_beach' })), 'not due', 'a letter cannot fire at the wrong time');
  throws(() => s.fire('a1_L1_key', 'the lid lifts', st({ day: 1, time: 'dawn', location: 'hut' })), 'not due', 'a letter cannot fire at the wrong place');
  throws(() => s.fire('a1_nothing', 'the lid lifts', day1), 'unknown event', 'an unknown event is refused');
  throws(() => s.fire('a1_L1_key', '', day1), 'named cause', 'a fire needs a cause');
  throws(() => s.fire('a1_L1_key', '   ', day1), 'named cause', 'a blank cause is no cause');
  throws(() => s.fire('a1_L1_key', 42, day1), 'named cause', 'a number is no cause');
  check(s.log().length === 0 && s.fired('a1_L1_key') === 0, 'refused fires change nothing');
  const snap0 = J(s.snapshot());
  const r = s.fire('a1_L1_key', 'the lid of the crate is lifted', day1);
  check(r.ok === true && r.replayed === false && r.entry.n === 1 && r.entry.type === 'fire' && r.entry.id === 'a1_L1_key' && r.entry.day === 1 && r.entry.cause === 'the lid of the crate is lifted', 'the first fire is logged as entry 1 with its cause');
  check(r.panel.title === 'Letter one' && r.panel.plain === true && r.panel.lines[0] === 'This island is yours. So is what is in the ledger. Spend it slowly.', 'a letter comes as a plain paper panel with its own title');
  check(s.flags().indexOf('letter_L1') >= 0 && s.fired('a1_L1_key') === 1 && J(s.firedOn('a1_L1_key')) === '[1]', 'the letter flag is set and the fire is counted');
  const again = s.fire('a1_L1_key', 'the lid is lifted again', day1);
  check(again.replayed === true && again.entry.n === 1 && s.log().length === 1 && s.fired('a1_L1_key') === 1, 'firing a letter twice the same day logs nothing new');
  const later = s.fire('a1_L1_key', 'the letter is read again', st({ day: 40, time: 'dusk', location: 'hut' }));
  check(later.replayed === true && s.log().length === 1, 'a once-only letter never fires a second time, on any later day');
  check(ids(s, day1).indexOf('a1_L1_key') < 0, 'a fired letter is no longer due');
  // atomic: a refused fire changes nothing at all
  const before = J(s.snapshot());
  throws(() => s.fire('a1_choice', 'the dry boards are found', st({ day: 1 })), 'not due', 'an event outside its window is refused');
  check(J(s.snapshot()) === before, 'a refused fire leaves the snapshot byte for byte the same');
  throws(() => s.fire('a1_gift', 'a crate is opened', st({ day: 0 })), 'before the last logged day', 'time does not run backwards');
  check(J(s.snapshot()) === before, 'a backwards fire leaves nothing behind');
  check(J(s.snapshot()) !== snap0, 'the first fire did change the snapshot');
  // returned copies
  const lg = s.log(); lg[0].cause = 'tampered'; lg.push({ n: 2 });
  check(s.log()[0].cause === 'the lid of the crate is lifted' && s.log().length === 1, 'the log handed out is a copy');
  r.entry.day = 99; check(s.log()[0].day === 1, 'a returned entry is a copy');
  const sn = s.snapshot(); sn.log[0].id = 'a1_gift'; sn.summary.flags.push('x'); check(s.log()[0].id === 'a1_L1_key' && s.snapshot().summary.flags.indexOf('x') < 0, 'a snapshot is a copy');
  // effects are named, never applied
  const g = s.fire('a1_gift', '  a crate is opened at the dock ', st({ day: 2, time: 'day', location: 'home_yard' }));
  check(g.entry.cause === 'a crate is opened at the dock', 'a fire stores its cause trimmed');
  check(J(g.effects) === J({ stock: { planks: 2, rope: 1 }, counts: { guests: 1 }, cash_delta: 50 }) && g.entry.n === 2, 'the engine names the stock, money and count effects for the caller and keeps only flags itself');
  check(s.flags().indexOf('note') >= 0, 'a soft flag set by an event is kept by the engine');
  check(J(s.pending().map((p) => [p.fire, p.what, p.id])) === J([[2, 'event', 'a1_gift']]) && s.pending()[0].applied === false, 'the effect waits as pending');
  throws(() => s.markApplied(2, 'event', '', 2), 'named cause', 'applying needs a cause');
  throws(() => s.markApplied(99, 'event', 'ledger entry 7', 2), 'no event effect waiting', 'applying an unknown fire is refused');
  throws(() => s.markApplied(1, 'event', 'ledger entry 7', 2), 'no event effect waiting', 'a fire with no stock or money effect has nothing to apply');
  throws(() => s.markApplied(2, 'choice', 'ledger entry 7', 2), 'no choice effect waiting', 'there is no choice effect to apply');
  const a1 = s.markApplied(2, 'event', 'ledger entry 7: dock crate unpacked', 2);
  check(a1.ok && !a1.replayed && a1.entry.type === 'apply' && a1.entry.n === 3 && s.pending().length === 0, 'the effect is applied once and recorded as entry 3');
  const a2 = s.markApplied(2, 'event', 'ledger entry 8: the same crate again', 2);
  check(a2.replayed === true && s.log().length === 3, 'applying the same effect again is a no-op');
  check(s.log().filter((e) => e.type === 'apply').length === 1, 'exactly one apply entry exists');
  // repeatable
  const rp = s.fire('a1_rep', 'a gull lands on the post', st({ day: 3 }));
  check(rp.replayed === false && rp.entry.n === 4, 'a repeatable event fires');
  check(s.fire('a1_rep', 'a gull lands on the post again', st({ day: 3 })).replayed === true && s.log().length === 4, 'a repeatable event fires at most once a day');
  check(ids(s, st({ day: 5 })).indexOf('a1_rep') < 0 && ids(s, st({ day: 7 })).indexOf('a1_rep') < 0, 'a repeatable event waits out its cooldown');
  check(ids(s, st({ day: 8 })).indexOf('a1_rep') >= 0, 'a repeatable event is due again on the first day after its cooldown (fired day 3, cooldown 5, due day 8)');
  throws(() => s.fire('a1_rep', 'a gull lands on the post', st({ day: 7 })), 'cooling down', 'a repeatable event is refused inside its cooldown');
  // choices
  const c = s.fire('a1_choice', 'dry boards are left under a tarp', st({ day: 4 }));
  check(c.choices.length === 2 && c.choices[0].id === 'take' && c.entry.n === 5, 'the choices are offered');
  throws(() => s.choose(99, 'take', 'the player takes them', 4), 'unknown fire', 'a choice needs a real fire');
  throws(() => s.choose(5, 'steal', 'the player takes them', 4), 'does not offer', 'a choice must be one on offer');
  throws(() => s.choose(5, 'take', '', 4), 'named cause', 'a choice needs a cause');
  throws(() => s.choose(1, 'take', 'the player takes them', 4), 'does not offer', 'a choice cannot be made on an event with none');
  throws(() => s.choose(5, 'take', 'the player takes them', 2), 'backwards', 'a choice cannot be made in the past');
  const ch = s.choose(5, 'take', '  the player carries the boards up the beach  ', 4);
  check(s.log()[s.log().length - 1].cause === 'the player carries the boards up the beach', 'a cause is stored trimmed');
  check(ch.ok && !ch.replayed && J(ch.effects) === J({ stock: { planks: 4 } }) && s.flags().indexOf('picked') >= 0 && s.attitude().trust === 1, 'a choice names its stock effect and sets its flag and attitude');
  check(s.choose(5, 'take', 'the player again', 4).replayed === true, 'the same choice twice is a replay');
  throws(() => s.choose(5, 'hand', 'the player changes their mind', 4), 'already has the choice', 'a different second choice is refused');
  check(s.attitude().distrust === 0, 'the refused choice changed nothing');
  check(J(s.pending().map((p) => p.what)) === '["choice"]', 'the choice effect waits as pending');
  s.markApplied(5, 'choice', 'ledger entry 9: planks counted in the yard', 4);
  check(s.pending().length === 0 && s.log().length === 7, 'the choice effect is applied once');
  check(s.audit() === true && S.audit(s, FD) === true, 'a healthy story audits clean');
  pass('firing, atomic, idempotent, effects applied once');
}

// ---------- the story never touches what it is given, and the cap on drawn events
{
  const frozen = Object.freeze(st({ day: 3, flags: Object.freeze(['has_boat']), stock: Object.freeze({ planks: 5 }) }));
  const s = fresh([ev('a1_x', { force: true, trigger: { flags_all: ['has_boat'], stock_min: { planks: 5 } }, effects: { stock: { planks: 9 } } })]);
  s.fire('a1_x', 'a crate is opened', frozen);
  check(frozen.stock.planks === 5 && J(frozen.flags) === '["has_boat"]', 'the state the caller gave is not changed');
  const W = { trigger: { day_min: 1, day_max: 360 } };
  const many = fresh([ev('a1_a', W), ev('a1_b', W), ev('a1_c', W), ev('a1_d', W)], 2);
  let day = 0;
  for (let d = 1; d <= 60 && day === 0; d++) { if (many.due(st({ day: d })).items.length) day = d; }
  check(day > 0, 'a day with a draw exists');
  const planned = many.due(st({ day })).items.map((i) => i.id);
  planned.forEach((id) => many.fire(id, 'seen on the shore', st({ day })));
  check(many.due(st({ day })).items.length === 0 && many.log().length === planned.length, 'once the plan for the day is fired, nothing more is drawn that day');
  const rest = ['a1_a', 'a1_b', 'a1_c', 'a1_d'].filter((i) => planned.indexOf(i) < 0);
  throws(() => many.fire(rest[0], 'seen on the shore', st({ day })), 'not due', 'a drawn event that was not in the plan is refused');
  pass('inputs untouched and the drawn cap');
}

// ---------- save and restore
{
  const deck = [
    ev('a1_one', { force: true, effects: { stock: { planks: 1 } } }),
    ev('a1_two', { force: true, trigger: { day_min: 2, day_max: 40, after: ['a1_one'] }, choices: [{ id: 'yes', label: 'Yes', effects: { stock: { rope: 1 } } }, { id: 'no', label: 'No', effects: {} }] }),
    ev('a1_rep', { force: true, repeat: 'repeatable', cooldown_days: 4, trigger: { day_min: 1, day_max: 360 } }),
    ev('a3_signs', { kind: 'storm', force: true, trigger: { day_min: 841, day_max: 930 }, effects: { flags_set: ['wash_signs'] } }),
    ev('a3_wash', { kind: 'storm', force: true, trigger: { day_min: 842, day_max: 940, after: ['a3_signs'] }, effects: { flags_set: ['great_wash_done'] } }),
    ev('a1_L4', { force: true, trigger: { day_min: 1, day_max: 360 }, season: ['winter'] })
  ];
  const D = load(deck), s = S.createStory(D, { seed: 4 });
  s.fire('a1_one', 'a crate is opened', st({ day: 1 })); s.markApplied(1, 'event', 'ledger entry 1', 1);
  s.fire('a1_two', 'a question is put', st({ day: 3 })); s.choose(3, 'yes', 'the player says yes', 3);
  const snap = s.snapshot();
  check(snap.version === 1 && snap.seed === 4 && typeof snap.deckSig === 'string' && snap.log.length === 4, 'a snapshot has a version, the seed, the deck signature and the log');
  const back = S.restoreStory(D, cp(snap));
  check(J(back.snapshot()) === J(snap), 'restore gives back the same snapshot');
  check(J(back.pending()) === J(s.pending()) && J(back.flags()) === J(s.flags()) && J(back.attitude()) === J(s.attitude()) && back.fired('a1_one') === 1 && back.lastDay() === 3 && back.seed() === 4, 'restore keeps pending effects, flags, counts, the last day and the seed');
  check(back.fire('a1_one', 'the crate again', st({ day: 4 })).replayed === true && back.log().length === 4, 'a restored story does not fire a letter again');
  check(back.markApplied(1, 'event', 'ledger entry 99', 3).replayed === true && back.log().length === 4, 'a restored story does not apply an effect again');
  check(back.choose(3, 'yes', 'the player says yes', 4).replayed === true, 'a restored story remembers the choice');
  throws(() => back.choose(3, 'no', 'the player changes their mind', 4), 'already has the choice', 'a restored story refuses a second choice');
  check(back.pending().length === 1 && back.pending()[0].what === 'choice', 'the unapplied choice effect survives the restore');
  const n = back.fire('a1_rep', 'a gull lands', st({ day: 5 }));
  check(n.entry.n === 5, 'the log numbering carries on after a restore');
  // restoring does not share memory with the snapshot
  const sc = cp(snap), r2 = S.restoreStory(D, sc); sc.log[0].cause = 'tampered'; sc.summary.flags.push('x');
  check(r2.log()[0].cause === 'a crate is opened' && r2.flags().indexOf('x') < 0, 'a restored story does not share memory with its snapshot');
  // the whole run survives a save at every step
  const both = S.createStory(D, { seed: 4 });
  for (const [id, d] of [['a1_one', 1], ['a1_two', 3], ['a1_rep', 5], ['a1_rep', 12]]) { both.fire(id, 'seen', st({ day: d })); check(J(S.restoreStory(D, both.snapshot()).snapshot()) === J(both.snapshot()), 'every step restores'); }
  // bad snapshots
  const rej = (label, mut, part) => { const x = cp(snap); mut(x); throws(() => S.restoreStory(D, x), part, 'restore must refuse ' + label); };
  throws(() => S.restoreStory(D, null), 'bad snapshot', 'restore refuses null');
  throws(() => S.restoreStory(D, 'x'), 'bad snapshot', 'restore refuses a string');
  rej('a wrong version', (x) => { x.version = 2; }, 'version');
  rej('a bad seed', (x) => { x.seed = 'a'; }, 'bad snapshot: seed');
  rej('a fractional seed', (x) => { x.seed = 1.5; }, 'bad snapshot: seed');
  rej('a different deck', (x) => { x.deckSig = 'other'; }, 'different deck');
  rej('a log that is not a list', (x) => { x.log = {}; }, 'log');
  rej('a missing summary', (x) => { delete x.summary; }, 'summary');
  rej('a gap in the log', (x) => { x.log[1].n = 5; }, 'gapless');
  rej('a log that starts at zero', (x) => { x.log.forEach((e) => { e.n -= 1; }); }, 'gapless');
  rej('a duplicated number', (x) => { x.log[2].n = 2; }, 'gapless');
  rej('an unknown event', (x) => { x.log[0].id = 'a1_ghost'; }, 'unknown event');
  rej('an unknown type', (x) => { x.log[1].type = 'rewind'; }, 'unknown type');
  rej('a bad day', (x) => { x.log[0].day = 1.5; }, 'bad day');
  rej('a log that runs backwards', (x) => { x.log[1].day = 0; x.log[0].day = 2; }, 'backwards');
  rej('a log entry without a cause', (x) => { x.log[0].cause = ''; }, 'no cause');
  rej('a letter fired twice', (x) => { x.log.push({ n: 5, type: 'fire', id: 'a1_one', day: 4, cause: 'again' }); }, 'once only');
  rej('an event fired before the one it waits for', (x) => { x.log = [{ n: 1, type: 'fire', id: 'a1_two', day: 3, cause: 'early' }]; }, 'before a1_one');
  rej('an event fired outside its window', (x) => { x.log.forEach((e) => { e.day = 400; }); }, 'outside its window');
  rej('a choice for a fire that does not exist', (x) => { x.log[3].fire = 9; }, 'does not exist');
  rej('a choice the event does not offer', (x) => { x.log[3].choice = 'maybe'; }, 'does not offer');
  rej('a choice answered twice', (x) => { x.log.push({ n: 5, type: 'choose', fire: 3, choice: 'no', day: 3, cause: 'twice' }); }, 'already has a choice');
  rej('an apply for an effect never named', (x) => { x.log.push({ n: 5, type: 'apply', fire: 3, what: 'event', day: 3, cause: 'x' }); }, 'never named');
  rej('an apply twice', (x) => { x.log.push({ n: 5, type: 'apply', fire: 1, what: 'event', day: 3, cause: 'x' }); }, 'already applied');
  rej('an apply for a fire that does not exist', (x) => { x.log.push({ n: 5, type: 'apply', fire: 99, what: 'event', day: 3, cause: 'x' }); }, 'does not exist');
  rej('a summary that forgets a choice', (x) => { x.summary.chosen = []; }, 'does not match its log');
  rej('an apply of an unknown part', (x) => { x.log[1].what = 'both'; }, 'unknown part');
  rej('a summary with an extra flag', (x) => { x.summary.flags.push('great_wash_done'); }, 'does not match its log');
  rej('a summary with lost attitude', (x) => { x.summary.attitude.trust = 7; }, 'does not match its log');
  rej('a summary that forgets an applied effect', (x) => { x.summary.applied = []; }, 'does not match its log');
  rej('a summary that invents a fire', (x) => { x.summary.fired.a1_rep = 1; }, 'does not match its log');
  // gate, cooldown, season, drawn cap
  const bogus = (entries) => { const x = cp(snap); x.log = entries; x.summary = {}; return x; };
  const g = (id, n, day) => ({ n, type: 'fire', id, day, cause: 'seen' });
  throws(() => S.restoreStory(D, bogus([g('a3_signs', 1, 800)])), 'outside its window', 'the signs of the wash cannot be restored on day 800');
  throws(() => S.restoreStory(D, bogus([g('a3_signs', 1, 841)])), 'outside its window', 'the signs of the wash cannot be restored on day 841');
  throws(() => S.restoreStory(D, bogus([g('a3_signs', 1, 1081)])), 'outside its window', 'the signs of the wash cannot be restored after year three');
  throws(() => S.restoreStory(D, bogus([g('a3_signs', 1, 850), g('a3_wash', 2, 851), g('a3_wash', 3, 900)])), 'once only', 'the Great Wash cannot be restored twice');
  throws(() => S.restoreStory(D, bogus([g('a1_rep', 1, 5), g('a1_rep', 2, 5)])), 'already fired today', 'a repeatable event cannot fire twice in a day');
  throws(() => S.restoreStory(D, bogus([g('a1_rep', 1, 5), g('a1_rep', 2, 7)])), 'cooling down', 'a repeatable event cannot ignore its cooldown');
  throws(() => S.restoreStory(D, bogus([g('a1_L4', 1, 100)])), 'out of season', 'a winter event cannot be restored in summer');
  const W = load([ev('a1_first', { force: true }), ev('a1_next', { force: true, trigger: { after: ['a1_first'], wait_days: 2, day_min: 1, day_max: 360 } })]);
  throws(() => S.restoreStory(W, { version: 1, seed: 1, deckSig: W.sig, log: [g('a1_first', 1, 5), g('a1_next', 2, 6)], summary: {} }), 'before its wait', 'a restore cannot skip the wait after an earlier event');
  check(S.restoreStory(W, { version: 1, seed: 1, deckSig: W.sig, log: [g('a1_first', 1, 5), g('a1_next', 2, 7)], summary: { flags: [], attitude: { trust: 0, distrust: 0, investigate: 0, share: 0 }, fired: { a1_first: 1, a1_next: 1 }, applied: [], chosen: [], greatWash: { signs: 0, done: 0 } } }).log().length === 2, 'a restore allows the event on exactly the day its wait ends');
  const C = load([ev('a1_rep', { force: true, repeat: 'repeatable', cooldown_days: 4, trigger: { day_min: 1, day_max: 360 } })]);
  check(S.restoreStory(C, { version: 1, seed: 1, deckSig: C.sig, log: [g('a1_rep', 1, 5), g('a1_rep', 2, 9)], summary: { flags: [], attitude: { trust: 0, distrust: 0, investigate: 0, share: 0 }, fired: { a1_rep: 2 }, applied: [], chosen: [], greatWash: { signs: 0, done: 0 } } }).log().length === 2, 'a restore allows a repeatable event on the first day after its cooldown');
  const drawn3 = load([ev('a1_a', { trigger: { day_min: 1, day_max: 360 } }), ev('a1_b', { trigger: { day_min: 1, day_max: 360 } }), ev('a1_c', { trigger: { day_min: 1, day_max: 360 } })]);
  throws(() => S.restoreStory(drawn3, { version: 1, seed: 1, deckSig: drawn3.sig, log: [g('a1_a', 1, 9), g('a1_b', 2, 9), g('a1_c', 3, 9)], summary: {} }), 'drawn events', 'three drawn events on one day cannot be restored');
  pass('snapshot and restore');
}

// ---------- the Great Wash cannot be saved into the wrong year
{
  const D = load([ev('a3_wash', { kind: 'storm', force: true, trigger: { day_min: 721, day_max: 1080 }, effects: { flags_set: ['great_wash_done'] } })]);
  const x = { version: 1, seed: 1, deckSig: D.sig, log: [{ n: 1, type: 'fire', id: 'a3_wash', day: 800, cause: 'the sea lets go' }], summary: {} };
  throws(() => S.restoreStory(D, x), 'outside its window', 'a wash on day 800 is refused even if the deck window allows it');
  const D2 = load([ev('a3_w1', { kind: 'storm', force: true, trigger: { day_min: 842, day_max: 900 }, effects: { flags_set: ['great_wash_done'] } }), ev('a3_w2', { kind: 'storm', force: true, trigger: { day_min: 842, day_max: 900 }, effects: { flags_set: ['great_wash_done'] } })]);
  throws(() => S.restoreStory(D2, { version: 1, seed: 1, deckSig: D2.sig, log: [{ n: 1, type: 'fire', id: 'a3_w1', day: 850, cause: 'the sea lets go' }, { n: 2, type: 'fire', id: 'a3_w2', day: 851, cause: 'the sea lets go again' }], summary: {} }), 'Great Wash gate', 'a second Great Wash event cannot be restored after the first');
  const s = S.createStory(D, { seed: 1 });
  throws(() => s.fire('a3_wash', 'the sea lets go', st({ day: 800 })), 'Great Wash gate', 'the live engine refuses a wash on day 800');
  check(s.fire('a3_wash', 'the sea lets go', st({ day: 842 })).entry.day === 842, 'and allows it on day 842');
  pass('the wash is gated live and on restore');
}

// ---------- more calendar, clearing flags, panels and variants, explain
{
  check(S.actOf(1440) === 4 && S.actOf(1500) === 4 && S.actOf(2000) === 4, 'the act never goes past four');
  const s = fresh([ev('a1_set', { force: true, effects: { flags_set: ['note', 'picked'] } }), ev('a1_clear', { force: true, trigger: { day_min: 2, day_max: 9 }, effects: { flags_clear: ['note'] } }), ev('a1_needs_note', { force: true, trigger: { day_min: 1, day_max: 9, flags_all: ['note'] } })]);
  s.fire('a1_set', 'a note is pinned up', st({ day: 1 }));
  check(J(s.flags()) === '["note","picked"]' && ids(s, st({ day: 2 })).indexOf('a1_needs_note') >= 0, 'flags set by an event are kept, sorted');
  s.fire('a1_clear', 'the note is taken down', st({ day: 2 }));
  check(J(s.flags()) === '["picked"]' && ids(s, st({ day: 2 })).indexOf('a1_needs_note') < 0, 'an event can clear a flag, and the engine then treats it as unset');
  const back = S.restoreStory(load([ev('a1_set', { force: true, effects: { flags_set: ['note', 'picked'] } }), ev('a1_clear', { force: true, trigger: { day_min: 2, day_max: 9 }, effects: { flags_clear: ['note'] } }), ev('a1_needs_note', { force: true, trigger: { day_min: 1, day_max: 9, flags_all: ['note'] } })]), s.snapshot());
  check(J(back.flags()) === '["picked"]', 'cleared flags stay cleared after a restore');
  // panels and variants
  const L6 = [ev('a2_L6_thin', { kind: 'letter', voice: 'helper', force: true, text: 'The slot on the shelf is empty now.\nA used mould hangs by the yard door.', variants: { trust: 'The ledger shows what was spent. The shelf shows what is gone.', distrust: 'The ledger shows little spent. The shelf is empty all the same.' } }), ev('a2_lead', { force: true, effects: { attitude: { trust: 3 } } }), ev('a2_lead2', { force: true, effects: { attitude: { distrust: 3 } } })];
  const p = fresh(L6);
  const plain = p.panel('a2_L6_thin');
  check(plain.title === 'Letter six' && J(plain.lines) === '["The slot on the shelf is empty now.","A used mould hangs by the yard door."]' && plain.plain === true, 'a panel splits the letter into plain lines and names it');
  check(p.panel('a2_L6_thin', st({ day: 400 })).lines[0] === 'The slot on the shelf is empty now.', 'with no lean the plain words are shown');
  p.fire('a2_lead', 'the player trusts again', st({ day: 400 }));
  check(p.panel('a2_L6_thin', st({ day: 400 })).lines[0] === 'The ledger shows what was spent. The shelf shows what is gone.', 'a trusting player gets the trust variant');
  check(p.panel('a2_L6_thin').lines[0] === 'The slot on the shelf is empty now.', 'a panel asked without a state shows the plain words');
  p.fire('a2_lead2', 'the player doubts', st({ day: 400 }));
  check(p.panel('a2_L6_thin', st({ day: 400 })).lines[0] === 'The ledger shows what was spent. The shelf shows what is gone.', 'when both lean, the first in the fixed order (trust) wins');
  throws(() => p.panel('a2_ghost'), 'unknown event', 'a panel for an unknown event is refused');
  check(fresh([ev('p0_P1', { voice: 'office', kind: 'uncle', force: true })]).panel('p0_P1').title === 'From the office' && fresh([ev('a1_q', { kind: 'letter', voice: 'helper', force: true })]).panel('a1_q').title === 'A letter' && fresh([ev('a1_n')]).panel('a1_n').title === '', 'untitled things have no title; an office page says so; an unnumbered letter is a letter');
  // explain
  const x = fresh([ev('a1_win', { force: true, trigger: { day_min: 5, day_max: 9, location: 'hut', flags_all: ['has_boat'] } })]);
  const ex = x.explain('a1_win', st({ day: 2, location: 'home_yard' }));
  check(ex.due === false && ex.reasons.length === 3 && ex.reasons.some((r) => r.indexOf('outside 5 to 9') >= 0) && ex.reasons.some((r) => r.indexOf('location is home_yard, needs hut') >= 0) && ex.reasons.some((r) => r.indexOf('has_boat') >= 0), 'explain lists every reason an event is not due, in plain words');
  const ok = x.explain('a1_win', st({ day: 6, location: 'hut', flags: ['has_boat'] }));
  check(ok.due === true && ok.reasons.length === 1 && ok.reasons[0].indexOf('forced') === 0, 'explain says why a due event is due');
  throws(() => x.explain('a1_none', st()), 'unknown event', 'explain refuses an unknown event');
  const dr = fresh([ev('a1_dd', { trigger: { day_min: 1, day_max: 360 } })], 1);
  let nd = null; for (let d = 1; d <= 100 && nd === null; d++) if (!dr.due(st({ day: d })).items.length) nd = d;
  check(nd !== null && dr.explain('a1_dd', st({ day: nd })).reasons[0] === 'eligible, but not drawn today', 'a drawn event that is eligible but not drawn is explained');
  pass('flags cleared, panels, variants, explain');
}

// ---------- refused calls leave the story exactly as it was
{
  const D = load([ev('a1_c', { force: true, choices: [{ id: 'yes', label: 'Yes', effects: { stock: { rope: 1 } } }, { id: 'no', label: 'No', effects: {} }], effects: { stock: { planks: 1 } } })]);
  const s = S.createStory(D, { seed: 3 });
  const f = s.fire('a1_c', 'a crate is opened', st({ day: 5 }));
  const same = (fn, label) => { const b = J(s.snapshot()), b2 = J(s.pending()), b3 = J(s.flags()), b4 = J(s.attitude()); let t = false; try { fn(); } catch (e) { t = true; } check(t, label + ' must throw'); check(J(s.snapshot()) === b && J(s.pending()) === b2 && J(s.flags()) === b3 && J(s.attitude()) === b4, label + ' must change nothing'); };
  same(() => s.choose(f.entry.n, 'yes', 'the player says yes', 3), 'a choice made in the past');
  same(() => s.choose(f.entry.n, 'maybe', 'the player is unsure', 5), 'a choice that is not offered');
  same(() => s.markApplied(f.entry.n, 'choice', 'ledger entry 1', 5), 'applying a choice effect before the choice');
  same(() => s.markApplied(f.entry.n, 'event', 'ledger entry 1', 2), 'applying in the past');
  same(() => s.markApplied(f.entry.n, 'event', '', 5), 'applying without a cause');
  same(() => s.fire('a1_c', '', st({ day: 6 })), 'firing without a cause');
  s.choose(f.entry.n, 'yes', 'the player says yes', 5);
  same(() => s.choose(f.entry.n, 'no', 'the player changes their mind', 5), 'a second choice');
  same(() => S.restoreStory(D, Object.assign(s.snapshot(), { deckSig: 'x' })), 'restoring with the wrong deck');
  pass('refused calls change nothing');
}

// ---------- the audit looks at the whole log by itself
{
  const D = load([ev('a1_one', { force: true, effects: { stock: { planks: 1 } } }), ev('a1_rep', { force: true, repeat: 'repeatable', cooldown_days: 2, trigger: { day_min: 1, day_max: 360 } }),
    ev('a3_w1', { kind: 'storm', force: true, trigger: { day_min: 842, day_max: 900 }, effects: { flags_set: ['great_wash_done'] } }), ev('a3_w2', { kind: 'storm', force: true, trigger: { day_min: 842, day_max: 900 }, effects: { flags_set: ['great_wash_done'] } })]);
  const s = S.createStory(D, { seed: 2 });
  s.fire('a1_one', 'a crate is opened', st({ day: 1 })); s.markApplied(1, 'event', 'ledger entry 1', 1);
  const snap = s.snapshot();
  check(S.audit(s, D) === true && S.audit({ snapshot: () => snap }, D) === true, 'a good snapshot audits clean');
  const bad = (label, mut, part) => { const x = cp(snap); mut(x); throws(() => S.audit({ snapshot: () => x }, D), part, 'audit must catch ' + label); };
  bad('a gap', (x) => { x.log[1].n = 7; }, 'audit: the log is not gapless');
  bad('time running backwards', (x) => { x.log[0].day = 9; }, 'audit: the log runs backwards');
  bad('a letter fired twice', (x) => { x.log.push({ n: 3, type: 'fire', id: 'a1_one', day: 2, cause: 'again' }); }, 'fired twice');
  bad('an unknown event', (x) => { x.log[0].id = 'a1_ghost'; }, 'unknown event');
  bad('an effect applied twice', (x) => { x.log.push({ n: 3, type: 'apply', fire: 1, what: 'event', day: 1, cause: 'again' }); }, 'applied twice');
  bad('an apply without a fire', (x) => { x.log.push({ n: 3, type: 'apply', fire: 8, what: 'event', day: 1, cause: 'never' }); }, 'never happened');
  bad('a wash outside the gate', (x) => { x.log.push({ n: 3, type: 'fire', id: 'a3_w1', day: 700, cause: 'early' }); }, 'outside the gate');
  bad('two washes', (x) => { x.log.push({ n: 3, type: 'fire', id: 'a3_w1', day: 850, cause: 'one' }, { n: 4, type: 'fire', id: 'a3_w2', day: 851, cause: 'two' }); }, 'more than once');
  throws(() => S.audit({ snapshot: () => Object.assign(cp(snap), { summary: { flags: ['x'] } }) }, D), 'does not match', 'audit also runs the round trip');
  throws(() => S.audit({ snapshot: () => Object.assign(cp(snap), { extra: 'unsaved data' }) }, D), 'does not survive save and restore', 'audit catches data a restore would drop');
  pass('the audit');
}

console.log('OK: ' + passes + ' test groups passed, ' + checks + ' checks');

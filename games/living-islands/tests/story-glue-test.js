/* STORY GLUE, pure node test (story_glue.js PART A): which deck events the page may show, the game facts as the engine's state, one deterministic step,
   the Great Wash gate and the first-storm rule, the save shape, the flag-off guarantees, the twin of the deck.
   Plain FAIL lines for the mutant runner (tests/story-glue-mutants.py). Run: node games/living-islands/tests/story-glue-test.js
   The engine and the deck are read, never edited. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..');
const GLUE_FILE = process.env.GLUE_FILE || path.join(ROOT, 'story_glue.js');   /* the mutant runner points these three at a broken copy */
const GIFT_FILE = process.env.GIFT_FILE || path.join(ROOT, 'gift_day.js'), HTML_FILE = process.env.HTML_FILE || path.join(ROOT, 'islands_look.html');
let n = 0, fails = 0;
process.on('uncaughtException', e => { console.log('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
const ok = (c, m) => { n++; if (c) console.log('PASS ' + m); else { fails++; console.log('FAIL: ' + m); } };
const eq = (a, b, m) => { const x = JSON.stringify(a), y = JSON.stringify(b); ok(x === y, m + (x === y ? '' : '  got ' + x + ' want ' + y)); };
const cp = o => JSON.parse(JSON.stringify(o));
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'gift', 'events.json'), 'utf8'));

/* ---- flag off first: the page core and the save, with the glue NOT loaded ---- */
await import(pathToFileURL(GIFT_FILE).href);
const GK = globalThis.LI_GIFT.core;
{
  const s0 = GK.newState(7), j0 = JSON.parse(GK.serialize(s0));
  ok(!('story' in j0), 'flag off: a new state has no story key');
  const forged = Object.assign({}, j0, { story: { version: 1, seed: 7, deckSig: 'x', log: [], summary: {} } });
  const back = GK.deserialize(JSON.stringify(forged));
  ok(back && !('story' in back), 'flag off: a story key in a save is dropped (the glue is not on the page)');
  eq(Object.keys(JSON.parse(GK.serialize(GK.deserialize(GK.serialize(s0))))).sort(), Object.keys(j0).sort(), 'flag off: the save round trip has exactly the keys it had');
}
/* the page loader line: nothing loads without BOTH &game=gift and &story=1 */
{
  const html = fs.readFileSync(HTML_FILE, 'utf8');
  const line = html.split('\n').find(l => l.indexOf('story_glue.js') >= 0 && l.indexOf('document.write') >= 0);
  ok(!!line && html.split('story_glue.js').length === 2, 'islands_look.html names story_glue.js on exactly one loader line');
  const code = /<script>([\s\S]*?)<\/script>/.exec(line)[1];
  const written = search => { const w = []; vm.runInNewContext(code, { location: { search }, document: { write: s => w.push(s) } }); return w.join(''); };
  for (const q of ['', '?ui=0&q=high&seed=1122', '?game=gift', '?story=1', '?game=gift&story=0', '?game=gift&story=10x', '?game=lab&story=1']) ok(written(q) === '', 'no story file loads for "' + q + '"');
  const w = written('?game=gift&story=1&q=low');
  ok(/story\/story\.js/.test(w) && /story\/deck_twin\.js/.test(w) && /story_glue\.js/.test(w), 'with &game=gift&story=1 the engine, the deck twin and the glue load');
  ok(w.indexOf('story/story.js') < w.indexOf('story/deck_twin.js') && w.indexOf('story/deck_twin.js') < w.indexOf('story_glue.js'), 'the loader order is engine, deck twin, glue');
  ok(!/camp_start|custody_bridge|polish|physical/.test(line), 'the loader line touches none of the files other builders own');
}

/* ---- now the glue ---- */
const S = (await import('../story/story.js')).default;
await import(pathToFileURL(GLUE_FILE).href);
const C = globalThis.LI_STORY_GLUE.core;
ok(C && typeof C.step === 'function' && typeof globalThis.LI_STORY_GLUE.sanitize === 'function', 'the glue core loads in node without a page');
ok(globalThis.LI_STORY_GLUE.attach === undefined && globalThis.__story === undefined, 'without a page the glue attaches nothing (part B is skipped)');
{
  const s0 = GK.newState(7), j = JSON.parse(GK.serialize(s0)), sn = S.createStory(S.loadDeck(C.pickDeck(data).data), { seed: 7 }).snapshot();
  const back = GK.deserialize(JSON.stringify(Object.assign({}, j, { story: sn })));
  ok(back && back.story && back.story.deckSig === sn.deckSig, 'flag on: the story key survives the page save round trip');
  ok(!GK.deserialize(JSON.stringify(Object.assign({}, j, { story: { version: 9 } }))).story, 'flag on: a story key of the wrong shape is dropped');
}

/* ---- the twin of the deck equals the deck ---- */
{
  const w = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'story', 'deck_twin.js'), 'utf8'), { window: w });
  ok(JSON.stringify(w.LI_STORY_DECK) === JSON.stringify(data), 'story/deck_twin.js is exactly gift/events.json (' + data.events.length + ' events)');
}

/* ---- which events the page may show ---- */
const picked = C.pickDeck(data), PD = picked.data, byId = new Map(PD.events.map(e => [e.id, e]));
const all = new Map(data.events.map(e => [e.id, e]));
{
  const v = S.validateDeck(PD); eq(v.errors, [], 'the picked deck passes every story rule'); eq(v.warnings, [], 'the picked deck has no notes');
  ok(PD.events.length + Object.keys(picked.excluded).length === data.events.length, 'every deck event is either shown or excluded with a reason (' + PD.events.length + ' + ' + Object.keys(picked.excluded).length + ' = ' + data.events.length + ')');
  ok(Object.values(picked.excluded).every(r => typeof r === 'string' && r.length > 10), 'every exclusion has a plain reason');
  ok(PD.events.every(e => e.act <= 1), 'only act 0 and act 1 events are shown');
  ok(PD.events.every(e => !e.choices), 'no shown event offers a choice (there is no choice screen yet)');
  ok(PD.events.every(e => !C.CALLER_EFFECTS.some(k => k in e.effects)), 'no shown event names stock, money, counts, food or a delivery delay');
  ok(PD.events.every(e => e.kind !== 'storm' && e.kind !== 'bottle'), 'no shown event is a storm or a bottle');
  ok(PD.events.every(e => !(e.effects.flags_set || []).some(f => f === 'wash_signs' || f === 'great_wash_done')), 'no shown event is a Great Wash event');
  ok(PD.events.every(e => e.trigger.day_max <= 360), 'every shown event closes inside year one');
  for (const id of ['a1_L1_key', 'a1_L2_evening', 'a1_L3_storm', 'a1_first_storm']) ok(!byId.has(id) && /LETTER|storm\.js/.test(picked.excluded[id]), id + ' is left to the page code that already has it');
  for (const id of ['a1_oiled_tool', 'a1_puffins_return', 'a1_gull_thief', 'a1_fog_late_boat', 'a1_hoard_take', 'a1_first_guests']) ok(!byId.has(id) && /effect/.test(picked.excluded[id]), id + ' names a ledger effect and is left out');
  for (const id of ['p0_flat', 'p0_street', 'p0_office', 'p0_station', 'p0_quay', 'a1_offer_dry_boards', 'a1_beach_mark']) ok(!byId.has(id) && /choice/.test(picked.excluded[id]), id + ' offers a choice and is left out');
  ok(!byId.has('a1_refusal_tender_keeps') && /waits for/.test(picked.excluded.a1_refusal_tender_keeps), 'an event that waits for a left-out event is left out with that reason');
  ok(!byId.has('a1_cairns_noticed') && !byId.has('a1_lamp_oil_low'), 'two events that state a thing the page does not draw are left out');
  for (const id of ['p0_P1', 'p0_P2', 'a1_coat_hook', 'a1_chair_lamp', 'a1_L4_winter', 'a1_L5_guest', 'a1_robot_chassis_stamp', 'a1_first_wet_morning']) ok(byId.has(id), id + ' is shown');
  for (const [k, e] of byId) for (const a of e.trigger.after || []) ok(byId.has(a), k + ' waits only for events that are shown (' + a + ')');
  ok(Object.keys(picked.excluded).every(id => all.has(id)), 'no exclusion names an event the deck does not have');
}
const deck = S.loadDeck(PD);
/* the exclusion function itself, on forged events (so a wrong rule cannot hide behind the real deck) */
{
  const base = { id: 'a1_x', act: 1, kind: 'find', effects: {}, trigger: {} };
  eq(C.exclusion(base), '', 'a plain act 1 event is shown');
  ok(/act 2/.test(C.exclusion(Object.assign({}, base, { act: 2 }))), 'act 2 is refused');
  ok(C.exclusion(Object.assign({}, base, { act: 0 })) === '', 'act 0 is allowed');
  ok(/storm/.test(C.exclusion(Object.assign({}, base, { kind: 'storm' }))), 'a storm kind is refused');
  ok(/bottle/.test(C.exclusion(Object.assign({}, base, { kind: 'bottle' }))), 'a bottle kind is refused');
  ok(/Great Wash/.test(C.exclusion(Object.assign({}, base, { effects: { flags_set: ['wash_signs'] } }))), 'a wash_signs event is refused');
  ok(/Great Wash/.test(C.exclusion(Object.assign({}, base, { effects: { flags_set: ['great_wash_done'] } }))), 'a great_wash_done event is refused');
  for (const k of ['stock', 'credit_delta', 'cash_delta', 'counts', 'food_days', 'delivery_delay_days']) ok(/effect/.test(C.exclusion(Object.assign({}, base, { effects: { [k]: 1 } }))), 'an effect on ' + k + ' is refused');
  ok(C.exclusion(Object.assign({}, base, { effects: { flags_set: ['a'], attitude: { trust: 1 }, flags_clear: ['b'] } })) === '', 'soft flags and attitude points are allowed');
  ok(/choice/.test(C.exclusion(Object.assign({}, base, { choices: [{ id: 'a', label: 'b' }] }))), 'an event with choices is refused');
}

/* ---- the game's facts as the engine's state ---- */
{
  eq([C.dayOfGh(0), C.dayOfGh(5), C.dayOfGh(23.99), C.dayOfGh(24), C.dayOfGh(31.2), C.dayOfGh(24 * 210 + 7)], [1, 1, 1, 2, 2, 211], 'the day is the page dayNo(): floor(gh / 24) + 1');
  eq([4.99, 5, 7.99, 8, 16.99, 17, 20.99, 21, 23.99, 0, 24 + 5, 24 + 4.9].map(C.timeOf), ['night', 'dawn', 'dawn', 'day', 'day', 'dusk', 'dusk', 'night', 'night', 'night', 'dawn', 'night'], 'dawn 5-8, day 8-17, dusk 17-21, night 21-5, on every day');
  eq([-1, -0.74, -0.73, -0.3, -0.29, 0, 0.29, 0.3, 0.89, 0.9, 1].map(C.tideOf), ['spring_low', 'spring_low', 'low', 'low', undefined, undefined, undefined, 'high', 'high', 'spring_high', 'spring_high'], 'tide height words: spring low at -0.74 or under, spring high at +0.9 or over');
  ok(C.tideOf(NaN) === undefined && C.tideOf(undefined) === undefined && C.tideOf('-1') === undefined && C.tideOf(null) === undefined, 'an unknown tide height says nothing');
  const sp = { hut: { x: 0, z: 0 }, fire: { x: 14, z: 0 }, jetty: { x: 0, z: 40 }, shore: { x: 30, z: 0 }, lamp: { x: -50, z: 0 } };
  const at = (x, z, dist) => C.placeOf({ tx: x, tz: z, dist: dist === undefined ? 30 : dist }, sp);
  eq([at(0, 0), at(14, 0), at(0, 40), at(30, 0), at(-50, 0)], ['hut', 'home_yard', 'jetty', 'home_beach', 'lamp'], 'the camera on each named place gives that place');
  ok(at(8, 0) === 'home_yard' || at(8, 0) === 'hut', 'between the hut and the fire the nearer one wins (' + at(8, 0) + ')');
  ok(at(4, 0) === 'hut' && at(10, 0) === 'home_yard', 'near the hut is the hut, near the fire is the yard');
  eq([at(40, 0), at(-46, 0), at(2, 38)], ['home_beach', 'lamp', 'jetty'], 'a few metres from a place is still that place');
  eq([C.hourOf(-1), C.hourOf(25), C.hourOf(24), C.hourOf(0)], [23, 1, 0, 0], 'the hour of day wraps, below zero too');
  ok(at(200, 200) === undefined && at(0, 0, 91) === undefined && at(0, 0, 90) === 'hut', 'far from every place, or zoomed far out, there is no place; 90 is still near');
  ok(C.placeOf(null, sp) === undefined && C.placeOf({ tx: NaN, tz: 0, dist: 10 }, sp) === undefined && C.placeOf({ tx: 0, tz: 0, dist: 10 }, {}) === undefined, 'missing camera or places give no place');
  const f0 = { gh: 5, stage: 'arrive', letter1: false, robots: [], water: false, weather: 'fair', tideH: 0, place: 'hut', cash: 60000, stock: { planks: 3 }, storm: null };
  let st = C.stateOf(f0);
  eq([st.day, st.time, st.weather, st.location, st.robots, st.flags, st.cash, st.since_storm_days], [1, 'dawn', 'fair', 'hut', 0, [], 60000, null], 'a fresh game: day 1, dawn, no flags, no robots, no storm yet');
  eq(C.stateOf(Object.assign({}, f0, { letter1: true })).flags, ['has_key'], 'letter one read gives has_key');
  eq(C.stateOf(Object.assign({}, f0, { robots: [false, true, false] })).flags, ['robot_started'], 'a started carrier gives robot_started');
  eq(C.stateOf(Object.assign({}, f0, { robots: [false, false] })).flags, [], 'no started carrier gives no robot_started');
  eq(C.stateOf(Object.assign({}, f0, { water: true })).flags, ['barrel_up'], 'the rain barrel out gives barrel_up');
  eq(C.stateOf(Object.assign({}, f0, { letter1: true, robots: [true], water: true })).flags, ['has_key', 'robot_started', 'barrel_up'], 'the three page flags together');
  eq(C.stateOf(Object.assign({}, f0, { robots: [true, true, false] })).robots, 2, 'robots counts the started carriers');
  ok(!('weather' in C.stateOf(Object.assign({}, f0, { weather: 'hail' }))), 'an unknown weather word is left out, not guessed');
  for (const w of ['storm', 'fog', 'rain', 'showers', 'overcast', 'fair', 'clear', 'goldenhour']) eq(C.stateOf(Object.assign({}, f0, { weather: w })).weather, w, 'weather ' + w + ' passes through');
  ok(!('location' in C.stateOf(Object.assign({}, f0, { place: undefined }))), 'no place, no location');
  eq(C.stateOf(Object.assign({}, f0, { gh: 24 * 210 + 7 })).day, 211, 'the day follows the game hours');
  eq(C.stateOf(Object.assign({}, f0, { gh: 100, storm: { n: 1, phase: 'none', endGh: 76 } })).since_storm_days, 1, 'since the storm is counted from the end of the last storm');
  eq(C.stateOf(Object.assign({}, f0, { gh: 100, storm: { n: 1, phase: 'haul', endGh: 76 } })).since_storm_days, null, 'while a storm is open there is no since-storm count');
  eq(C.stateOf(Object.assign({}, f0, { gh: 100, storm: { n: 0, phase: 'none', endGh: 0 } })).since_storm_days, null, 'before the first storm there is no since-storm count');
  ok(C.stateOf(Object.assign({}, f0, { gh: -5 })).day === 1, 'a negative game hour is held at day 1');
  const sx = S.createStory(deck, { seed: 1 }); let thrown = ''; try { sx.due(C.stateOf(f0)); } catch (e) { thrown = e.message; }
  eq(thrown, '', 'the engine accepts the glue state');
  // the engine's calendar and the page's calendar agree on every day of four years
  let calBad = 0; for (let d = 1; d <= 1440; d++) { const a = S.calOf(d), b = GK.calOf(d); if (a.season !== b.season || a.year !== b.year || a.label !== b.label) calBad++; }
  eq(calBad, 0, 'the engine calendar and the page calendar (gift_day.js calOf) agree on days 1 to 1440');
  eq(C.holdReason({ stage: 'dock' }) === '' ? 'go' : 'hold', 'hold', 'the arrival stage holds the story');
  for (const ph of ['run', 'haul']) ok(/storm/.test(C.holdReason({ stage: 'done', storm: { phase: ph } })), 'a storm in phase ' + ph + ' holds the story');
  eq(C.holdReason({ stage: 'done', storm: { phase: 'none', n: 3 } }) + C.holdReason({ stage: 'jobs' }) + C.holdReason({ stage: 'yard', storm: null }), '', 'a quiet sea and any later stage let the story go');
}

/* ---- one step ---- */
const facts = (o) => Object.assign({ gh: 5, stage: 'jobs', letter1: true, robots: [], water: false, weather: 'fair', tideH: 0, place: undefined, cash: 60000, stock: { planks: 0, rope: 0, glass: 0, metal: 0 }, storm: null }, o);
const fresh = (seed) => S.createStory(deck, { seed: seed === undefined ? 11 : seed });
{
  const story = fresh();
  let r = C.step(story, deck, facts({ stage: 'dock' }));
  ok(r.held && r.fired.length === 0 && story.log().length === 0, 'during the arrival nothing fires and nothing is logged');
  r = C.step(story, deck, facts({ storm: { n: 0, phase: 'run', endGh: 0 } }));
  ok(r.held && r.fired.length === 0 && story.log().length === 0, 'during a storm nothing fires');
  r = C.step(story, deck, facts({ place: undefined }));
  eq(r.fired.map(x => x.id), ['p0_P1', 'p0_P2'], 'the first step fires the two prelude papers, the cover letter first');
  ok(r.fired.every(x => x.day === 0), 'the prelude papers are logged on day 0');
  eq(story.log().map(e => e.id + '@' + e.day), ['p0_P1@0', 'p0_P2@0'], 'the log has them once');
  ok(r.fired[0].lines[0] === 'Dear beneficiary,' && /With love, from a distance\./.test(r.fired[1].lines.join(' ')), 'the words are the deck words, line by line');
  ok(r.fired[0].title === 'From the office' && r.fired[1].title === 'A letter', 'the paper titles come from the engine panel: ' + r.fired.map(x => x.title).join(' / '));
  r = C.step(story, deck, facts({ place: undefined }));
  eq(r.fired, [], 'a second step the same day fires nothing');
  r = C.step(story, deck, facts({ place: 'hut' }));
  eq(r.fired.map(x => x.id).sort(), ['a1_chair_lamp', 'a1_coat_hook'].concat(r.fired.map(x => x.id).filter(i => !/chair_lamp|coat_hook/.test(i))).sort(), 'at the hut with the key the hut notes fire');
  ok(story.fired('a1_coat_hook') === 1 && story.fired('a1_chair_lamp') === 1, 'each hut note fired once');
  ok(r.fired.every(x => x.day === 1 && !x.letter), 'they are notes on day 1, not cards');
  r = C.step(story, deck, facts({ place: 'hut' })); eq(r.fired, [], 'standing at the hut again fires nothing');
  ok(r.held === '' && r.errors.length === 0, 'and the repeat step is neither held nor in error (' + r.held + ' ' + r.errors.join('|') + ')');
  const n0 = story.log().length;
  r = C.step(story, deck, facts({ gh: 5, place: 'hut' })); ok(story.log().length === n0, 'the log does not grow on a repeat');
  r = C.step(story, deck, facts({ gh: 24 * 210 + 7, place: 'home_yard', letter1: true }));
  ok(r.fired.some(x => x.id === 'a1_L4_winter' && x.letter && x.title === 'Letter four'), 'a skip to day 211 at the yard fires letter four as a card: ' + r.fired.map(x => x.id).join(','));
  r = C.step(story, deck, facts({ gh: 24 * 210 + 7, place: 'home_yard' })); ok(!r.fired.some(x => x.id === 'a1_L4_winter') && story.fired('a1_L4_winter') === 1, 'letter four fires once');
  r = C.step(story, deck, facts({ gh: 24 * 100, place: 'home_yard' }));
  ok(r.held && /skip back/.test(r.held) && r.fired.length === 0, 'a game day before the last story day holds: ' + r.held);
  ok(S.audit(story, deck) === true, 'the engine audit passes after the steps');
}
/* order and place sensitivity */
{
  const a = fresh(), b = fresh();
  C.step(a, deck, facts({ place: undefined })); C.step(b, deck, facts({ place: undefined }));
  const ra = C.step(a, deck, facts({ place: 'hut' })), rb = C.step(b, deck, facts({ place: 'home_beach' }));
  ok(ra.fired.length > 0 && rb.fired.every(x => !/coat_hook|chair_lamp/.test(x.id)), 'hut notes fire at the hut, not on the beach');
  const c = fresh(); C.step(c, deck, facts({ letter1: false, place: 'hut' }));
  ok(c.fired('a1_coat_hook') === 0, 'without the key (letter one unread) the hut notes wait');
  const d = fresh(); C.step(d, deck, facts({ place: 'home_yard', robots: [true] }));
  ok(d.fired('a1_robot_chassis_stamp') === 1, 'with a started carrier the yard stamp note fires');
  const e = fresh(); C.step(e, deck, facts({ place: 'home_yard', robots: [] }));
  ok(e.fired('a1_robot_chassis_stamp') === 0, 'with no carrier it does not');
  const f = fresh(), fa = fresh(); C.step(f, deck, facts({ gh: 24 * 3 + 6, place: 'hut' })); C.step(fa, deck, facts({ gh: 24 * 3 + 6, place: 'hut' }));
  eq(f.log(), fa.log(), 'the same story and the same facts give the same log');
}

/* ---- a long sweep: three years of days and places, never anything it must not show ---- */
{
  const places = [undefined, 'hut', 'home_yard', 'home_beach', 'jetty', 'lamp'], weathers = ['fair', 'clear', 'overcast', 'rain', 'showers', 'fog', 'goldenhour'];
  const seen = new Map(); let wrongOrder = 0, replays = 0, firesTotal = 0, pend = 0, bad = [];
  const story = fresh(5);
  for (let day = 1; day <= 1080; day++) for (const hr of [6, 12, 18, 22]) {
    const gh = (day - 1) * 24 + hr, i = day * 7 + hr;
    const fx = facts({ gh, stage: day === 1 && hr === 6 ? 'dock' : 'done', place: places[i % places.length], weather: weathers[(day + hr) % weathers.length], tideH: ((i % 9) - 4) / 4, letter1: true, robots: day > 6 ? [true] : [], water: day > 3,
      storm: day > 2 ? { n: 1, phase: 'none', endGh: 40 } : { n: 0, phase: day === 2 ? 'run' : 'none', endGh: 0 } });
    const r = C.step(story, deck, fx); if (r.errors.length) bad.push('errors on day ' + day + ': ' + r.errors[0]);
    for (const x of r.fired) {
      firesTotal++; const e = all.get(x.id);
      seen.set(x.id, (seen.get(x.id) || 0) + 1);
      if (e.repeat === 'once' && seen.get(x.id) > 1) replays++;
      if (e.kind === 'storm' || e.act > 1 || C.CALLER_EFFECTS.some(k => k in e.effects) || e.choices) bad.push(x.id);
      if (x.day > 0 && x.day < C.GW_FROM && /wash/i.test(x.id)) bad.push(x.id);
    }
    pend += story.pending().length;
  }
  eq(bad, [], 'in three years of steps nothing excluded ever fired');
  eq(replays, 0, 'no once-only event fired twice');
  eq(pend, 0, 'no effect was ever left waiting for the ledger (the glue names none)');
  ok(firesTotal > 20 && firesTotal === story.log().filter(e => e.type === 'fire').length, 'the log has one fire entry for every fired item (' + firesTotal + ')');
  ok(!story.log().some(e => /wash/.test(e.id)) && story.greatWash(1080).state === 'open' && story.greatWash(1080).doneDay === 0, 'the Great Wash never fired through the glue');
  ok(S.audit(story, deck) === true, 'the engine audit passes after three years');
  ok(story.log().every((e, i, a) => i === 0 || e.day >= a[i - 1].day), 'the log never runs backwards');
  const days = story.log().filter(e => e.type === 'fire' && e.day > 0).map(e => e.day); ok(days.length > 0 && Math.max(...days) <= 360, 'nothing fires after year one: the shown events close at day 360 (last ' + Math.max(...days) + ')');
}
/* the first-storm rule: before the first storm has finished, no event that speaks of a storm */
{
  const fakeStormy = Object.assign({}, deck.byId.get('a1_coat_hook'), { id: 'a1_coat_hook', text: 'A gale has been through the yard and left the hut shutters banging all night.' });
  const st0 = C.stateOf(facts({ place: 'hut' }));
  ok(/storm/.test(C.guard(fakeStormy, st0, facts({ storm: null }))), 'before the first storm a stormy text is refused by the glue guard');
  ok(/storm/.test(C.guard(fakeStormy, st0, facts({ storm: { n: 0, phase: 'none' } }))), 'with the first storm not yet come it is still refused');
  eq(C.guard(fakeStormy, st0, facts({ storm: { n: 1, phase: 'none' } })), '', 'after the first storm has finished the guard lets it be');
  ok(/storm/.test(C.guard(fakeStormy, st0, facts({ storm: { n: 1, phase: 'haul' } }))), 'while the first haul is still open it is refused');
  const wash = Object.assign({}, deck.byId.get('a1_coat_hook'), { effects: { flags_set: ['great_wash_done'] } });
  ok(/Great Wash gate/.test(C.guard(wash, { day: 841 }, facts({ storm: { n: 3, phase: 'none' } }))), 'a Great Wash event on day 841 is refused by the gate');
  ok(/Great Wash gate/.test(C.guard(wash, { day: 1081 }, facts({ storm: { n: 3, phase: 'none' } }))), 'and on day 1081');
  ok(/never shown/.test(C.guard(wash, { day: 900 }, facts({ storm: { n: 3, phase: 'none' } }))), 'inside the gate the glue still does not show it (storm.js owns it)');
  const causeStormy = Object.assign({}, deck.byId.get('a1_coat_hook'), { cause: 'the sea comes up in a storm and leaves the shutters banging' });
  ok(/storm/.test(C.guard(causeStormy, st0, facts({ storm: null }))), 'a storm in the cause line is refused before the first storm too');
  ok(C.guard(Object.assign({}, deck.byId.get('a1_coat_hook'), { kind: 'storm' }), st0, facts({ storm: { n: 2, phase: 'none' } })) !== '', 'the guard refuses an excluded kind even after the first storm');
  ok(C.guard(Object.assign({}, deck.byId.get('a1_coat_hook'), { effects: { stock: { planks: 1 } } }), st0, facts({ storm: { n: 2, phase: 'none' } })) !== '', 'and an event with a stock effect');
  eq(C.guard(deck.byId.get('a1_coat_hook'), st0, facts({ storm: { n: 2, phase: 'none' } })), '', 'a plain shown event passes the guard');
  // the engine's own gate, reached through the glue's story object: day 841 and day 842
  const full = S.loadDeck(data), g = S.createStory(full, { seed: 3 });
  ok(g.explain('a3_great_wash', { day: 841, flags: ['wash_signs'], weather: 'storm', location: 'home_beach' }).due === false, 'the engine refuses the Great Wash on day 841');
  ok(S.greatWashGate(842, false).eligible && !S.greatWashGate(841, false).eligible, 'the gate opens on day 842 and not before');
  ok(C.GW_FROM === 842 && C.GW_TO === 1080 && S.GW_FROM === C.GW_FROM && S.GW_TO === C.GW_TO, 'the glue and the engine agree on the gate (842 to 1080)');
}
/* what the first days show: the expected first letters and notes, for the page test to expect the same */
{
  const story = fresh(1);
  const out = [];
  out.push(...C.step(story, deck, facts({ place: undefined })).fired.map(x => x.id));
  out.push(...C.step(story, deck, facts({ place: 'hut', gh: 29 })).fired.map(x => x.id).filter(i => /coat|chair/.test(i)));
  out.push(...C.step(story, deck, facts({ place: 'home_yard', gh: 24 * 210 + 7 })).fired.map(x => x.id).filter(i => /L4/.test(i)));
  eq(out, ['p0_P1', 'p0_P2', 'a1_chair_lamp', 'a1_coat_hook', 'a1_L4_winter'], 'the expected first papers, notes and letter, in order');
}

/* forged decks: the closure of 'after', a chain inside one step, the glue guard in the step, an engine refusal */
{
  const tpl = data.events.find(e => e.id === 'a1_coat_hook'), mk = (id, o) => Object.assign(cp(tpl), { id, force: true, repeat: 'once', trigger: Object.assign(cp(tpl.trigger), { day_min: 1, day_max: 30 }), effects: {} }, o);
  const fx = cp(data); fx.events = [mk('a1_x1', { kind: 'storm' }), mk('a1_x2', { trigger: Object.assign(cp(tpl.trigger), { day_min: 1, day_max: 30, after: ['a1_x1'] }) }), mk('a1_x3', { trigger: Object.assign(cp(tpl.trigger), { day_min: 1, day_max: 30, after: ['a1_x2'] }) }), mk('a1_x4', {})];
  const pk = C.pickDeck(fx);
  eq(pk.data.events.map(e => e.id), ['a1_x4'], 'an event that waits for a left-out event is left out, and so is the one that waits for that one');
  ok(/a1_x1/.test(pk.excluded.a1_x2) && /a1_x2/.test(pk.excluded.a1_x3), 'each says which left-out event it waited for');
  // a chain inside one step: chair lamp waits for the flag the coat hook sets
  const ch = cp(PD); const chair = ch.events.find(e => e.id === 'a1_chair_lamp'); chair.trigger.flags_all = ['has_key', 'uncle_coat'];
  const chainDeck = S.loadDeck(ch), cs = S.createStory(chainDeck, { seed: 1 });
  C.step(cs, chainDeck, facts({ place: undefined }));
  const r1 = C.step(cs, chainDeck, facts({ place: 'hut' }));
  ok(r1.fired.map(x => x.id).join() === 'a1_coat_hook,a1_chair_lamp' || (r1.fired.some(x => x.id === 'a1_coat_hook') && r1.fired.some(x => x.id === 'a1_chair_lamp')), 'an event that unlocks another fires it in the same step: ' + r1.fired.map(x => x.id).join());
  // the glue guard inside the step: a stormy note is held back before the first storm and shown after it
  const st = cp(PD); st.events.find(e => e.id === 'a1_coat_hook').text = 'A coat hangs on the hook. It still smells of the last storm, and the pockets hold a worn pencil.';
  const stDeck = S.loadDeck(st), ss = S.createStory(stDeck, { seed: 1 });
  C.step(ss, stDeck, facts({ place: undefined }));
  const r2 = C.step(ss, stDeck, facts({ place: 'hut', storm: null }));
  ok(ss.fired('a1_coat_hook') === 0 && r2.errors.some(e => /coat_hook/.test(e) && /storm/.test(e)), 'a note that speaks of a storm is held back before the first storm and the step says so: ' + r2.errors.join('|').slice(0, 90));
  const r3 = C.step(ss, stDeck, facts({ gh: 24 + 6, place: 'hut', storm: { n: 1, phase: 'none', endGh: 20 } }));
  ok(ss.fired('a1_coat_hook') === 1 && r3.errors.length === 0, 'the same note is shown once the first storm is over');
  // an engine refusal inside the step is reported, never thrown
  const real = fresh(3); C.step(real, deck, facts({ place: undefined }));
  const boom = Object.assign(Object.create(real), { fire() { throw new Error('boom') } });
  let thrown = ''; let rb; try { rb = C.step(boom, deck, facts({ place: 'hut' })); } catch (e) { thrown = e.message; }
  ok(thrown === '' && rb.errors.some(e => /boom/.test(e)) && rb.fired.length === 0, 'an engine refusal inside a step is reported in errors and nothing is shown');
  ok(C.isLetterEv(deck.byId.get('a1_L4_winter')) && C.isLetterEv(deck.byId.get('a1_L5_guest')) && !C.isLetterEv(deck.byId.get('p0_P2')) && !C.isLetterEv(deck.byId.get('p0_P1')) && !C.isLetterEv(deck.byId.get('a1_coat_hook')), 'letters one to five open as cards; the prelude papers and notes do not');
  eq([C.titleOf({ kind: 'letter' }, ''), C.titleOf({ kind: 'find' }, ''), C.titleOf({ kind: 'letter' }, 'Letter four'), C.titleOf({ kind: 'find' }, 'From the office')], ['A letter', 'A note', 'Letter four', 'From the office'], 'a paper title: the engine title, else a letter or a note');
}

/* ---- the save ---- */
{
  const story = fresh(9); C.step(story, deck, facts({ place: undefined })); C.step(story, deck, facts({ place: 'hut' }));
  const snap = story.snapshot(), clean = C.sanitize(snap);
  ok(clean && JSON.stringify(clean) === JSON.stringify(snap), 'a real snapshot passes the save shape unchanged');
  ok(clean !== snap && clean.log !== snap.log, 'the sanitized copy is a copy');
  for (const [name, bad] of [['null', null], ['a list', []], ['a string', 'x'], ['no version', Object.assign({}, snap, { version: 2 })], ['no seed', Object.assign({}, snap, { seed: 'a' })], ['float seed', Object.assign({}, snap, { seed: 1.5 })], ['no sig', Object.assign({}, snap, { deckSig: 5 })],
    ['no log', Object.assign({}, snap, { log: 'x' })], ['no summary', Object.assign({}, snap, { summary: null })], ['log of strings', Object.assign({}, snap, { log: ['a'] })], ['huge log', Object.assign({}, snap, { log: new Array(4001).fill({}) })]]) ok(C.sanitize(bad) === null, 'the save shape refuses ' + name);
  const o = C.openStory(S, data, 9, snap);
  ok(o.restored && o.note === '' && JSON.stringify(o.story.snapshot()) === JSON.stringify(snap), 'a good save restores to the very same story');
  const n1 = C.step(o.story, o.deck, facts({ place: 'hut' })); ok(n1.fired.length === 0, 'after the restore nothing fires again');
  const n2 = C.openStory(S, data, 9, null); ok(!n2.restored && n2.note === '' && n2.story.log().length === 0, 'no save gives a new story without a note');
  const forged = cp(snap); forged.log[0].id = 'a1_coat_hook';
  const n3 = C.openStory(S, data, 9, forged); ok(!n3.restored && /refused/.test(n3.note) && n3.story.log().length === 0, 'a corrupt log is refused and a new story starts, saying why: ' + n3.note.slice(0, 80));
  const n4 = C.openStory(S, data, 9, Object.assign(cp(snap), { deckSig: 'other:1' })); ok(!n4.restored && /different deck/.test(n4.note), 'a save made with another deck is refused');
  const n5 = C.openStory(S, data, 9, { version: 1 }); ok(!n5.restored && /wrong shape/.test(n5.note), 'a save of the wrong shape starts a new story and says so');
  const n6 = C.openStory(S, data, 4294967295, null); ok(n6.story.seed() === 4294967295, 'the page seed (a uint32) is the story seed');
  // save and restore at every step of a year: the run reloaded is the run
  const places = [undefined, 'hut', 'home_yard', 'home_beach', 'jetty'];
  let live = fresh(21), logs = 0, same = true;
  for (let day = 1; day <= 360; day += 3) {
    const fx = facts({ gh: (day - 1) * 24 + 7, place: places[day % places.length], robots: day > 6 ? [true] : [], water: day > 3, stage: 'done', storm: day > 2 ? { n: 1, phase: 'none', endGh: 40 } : null });
    const rr = C.openStory(S, data, 21, live.snapshot()); if (!rr.restored) same = false;
    const A1 = C.step(live, deck, fx), B1 = C.step(rr.story, rr.deck, fx);
    if (JSON.stringify(A1.fired.map(x => x.id)) !== JSON.stringify(B1.fired.map(x => x.id))) same = false;
    live = rr.story; logs++;
  }
  ok(same && logs === 120, 'saving and reloading before every step gives the same run (' + logs + ' reloads)');
}
/* papers: the Notebook list */
{
  const story = fresh(2); C.step(story, deck, facts({ place: undefined })); C.step(story, deck, facts({ place: 'hut' }));
  const list = C.papers(story, deck);
  ok(list.length === story.log().length && list[0].n > list[list.length - 1].n, 'the papers list has every fired event, newest first');
  ok(list.every(p => p.title && p.lines.length && typeof p.day === 'number'), 'each paper has a title, lines and a day');
  ok(C.esc('<b>"x" & \'y\'</b>') === '&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/b&gt;', 'text is escaped before it reaches the card');
  ok(PD.events.every(e => !/[<>]/.test(e.text)), 'no shown deck text carries angle brackets');
}
/* wording rules: nothing in a shown text that the owner's rules forbid */
{
  const txt = PD.events.map(e => e.text + ' ' + (e.cause || '') + ' ' + JSON.stringify(e.variants || {}));
  ok(!txt.some(t => /roomba|hoover|dyson/i.test(t)), 'no vacuum brand in any shown text (the deck says vacuum)');
  ok(txt.join(' ').indexOf('vacuum') >= 0 && !PD.events.some(e => /vacuum/.test(e.text) && /brand/.test(e.text)), 'the word vacuum is the generic word, as the owner asked');
  ok(!PD.events.some(e => e.voice === 'helper' && /\b(AI|robot assistant|software)\b/.test(e.text)), 'the helper is never named as an AI in act one');
  ok(!PD.events.some(e => e.voice === 'helper' && /\b(office|uncle|inheritance)\b/i.test(e.text)), 'the helper never speaks of the office, an uncle or the inheritance');
  ok(!PD.events.some(e => /\b(uncle)\b/i.test(e.text)), 'the word uncle is in no shown text');
}
console.log(fails ? 'FAILED ' + fails + ' of ' + n : n + ' of ' + n + ' checks passed');
process.exit(fails ? 1 : 0);

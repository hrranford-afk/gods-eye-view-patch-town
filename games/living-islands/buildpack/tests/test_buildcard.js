// Test for buildcard.js. Run: node tests/test_buildcard.js
const fs = require('fs'), path = require('path');
const B = require('../buildcard.js');
let n = 0;
function check(ok, why) { n++; if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const dir = path.join(__dirname, '..', 'cards');
const cards = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'index.json').sort().map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
check(cards.length === 4, 'there must be four starter cards');
cards.forEach((c) => { const r = B.validateCard(c); check(r.ok, 'starter card ' + c.id + ' must pass: ' + r.errors.join(' | ')); });
const pk = B.validatePack(cards); check(pk.ok, 'the starter pack must pass: ' + pk.errors.join(' | '));
// each bad version must fail with a message containing the expected words
const clone = (o) => JSON.parse(JSON.stringify(o));
const plat = cards.find((c) => c.id === 'viewing_platform'), turb = cards.find((c) => c.id === 'turbine_shed'), crane = cards.find((c) => c.id === 'crane_quay'), hide = cards.find((c) => c.id === 'reed_hide');
const bad = [
  ['bad id', plat, (c) => { c.id = 'Viewing Platform'; }, 'id must be'],
  ['unknown outcome', plat, (c) => { c.outcome = 'magic'; }, 'outcome must be'],
  ['level 0', plat, (c) => { c.level = 0; }, 'level must be'],
  ['unknown part', plat, (c) => { c.parts[0].part = 'unobtainium'; }, 'unknown part'],
  ['old id rope_coil', plat, (c) => { c.parts[1].part = 'rope_coil'; }, 'the game calls it rope'],
  ['old id tin_lid in a recipe', turb, (c) => { c.recipes[0].inputs[0].part = 'tin_lid'; }, 'the game calls it tin'],
  ['count 0', plat, (c) => { c.parts[0].count = 0; }, 'count must be'],
  ['too many pieces', plat, (c) => { c.parts[0].count = 30; }, 'at most 24'],
  ['stages lose a part', plat, (c) => { c.stages[1].parts[0].count = 3; }, 'add up'],
  ['stages copy a part', plat, (c) => { c.stages[1].parts[0].count = 5; }, 'add up'],
  ['too few stages', plat, (c) => { c.stages.length = 2; }, '3 or 4 stages'],
  ['no tools', plat, (c) => { delete c.tools; }, 'tools must be'],
  ['invented fitting as a tool', plat, (c) => { c.tools.push('timber_sling'); }, 'tools must be'],
  ['old fittings key', plat, (c) => { c.fittings = ['timber_sling']; }, 'fittings is not used any more'],
  ['tow skid is gone', turb, (c) => { c.tools = ['tow_skid', 'jaw', 'fork']; }, 'tools must be'],
  ['planks with no grapple, saddle or fork', plat, (c) => { c.tools = ['jaw']; }, 'no listed tool can move planks'],
  ['rope with no jaw, hook or basket', plat, (c) => { c.tools = ['grapple']; }, 'no listed tool can move rope'],
  ['pane with no suction or cradle', hide, (c) => { c.tools = ['grapple', 'hook', 'basket']; }, 'no listed tool can move glass_pane'],
  ['recipe input not movable', crane, (c) => { c.tools = ['hook', 'jaw']; }, 'no listed tool can move plank'],
  ['unneeded tool', plat, (c) => { c.tools.push('gantry'); }, 'lists the tool gantry but nothing'],
  ['repeated tool', plat, (c) => { c.tools.push('jaw'); }, 'must not repeat'],
  ['unreachable made part', turb, (c) => { c.tender_order = ['metal_pipe']; }, 'turbine_wheel cannot be reached'],
  ['made part with no recipe or order', hide, (c) => { c.tender_order = ['glass_pane']; }, 'binoculars cannot be reached'],
  ['lucky_find is gone', hide, (c) => { c.lucky_find = ['binoculars']; c.tender_order = ['glass_pane']; }, 'lucky_find is not used any more'],
  ['refine is gone', crane, (c) => { c.refine = []; }, 'refine is not used any more'],
  ['ship_order is gone', hide, (c) => { c.ship_order = ['glass_pane']; }, 'ship_order is not used any more'],
  ['recipe input is itself unreachable', crane, (c) => { c.recipes[0].inputs = [{ part: 'metal_pipe', count: 2 }]; c.recipes[0].waste = 1; }, 'needs metal_pipe which cannot be reached'],
  ['recipe makes a find', crane, (c) => { c.recipes[0].output.part = 'plank'; }, 'only made parts'],
  ['recipe makes a part to itself', crane, (c) => { c.recipes[0].inputs = [{ part: 'sawn_timber', count: 2 }]; }, 'to make itself'],
  ['recipe output not used', crane, (c) => { c.recipes.push({ id: 'cut_glass', inputs: [{ part: 'glass', count: 2 }], output: { part: 'glass_pane', count: 1 }, time: 20, energy: 2, waste: 1, by: 'workshop_rack' }); }, 'makes glass_pane but the card does not use it'],
  ['recipe without a time', crane, (c) => { delete c.recipes[0].time; }, 'time must be'],
  ['recipe without energy', crane, (c) => { c.recipes[0].energy = 0; }, 'energy must be'],
  ['recipe without waste', crane, (c) => { delete c.recipes[0].waste; }, 'waste must be'],
  ['recipe without a doer', crane, (c) => { delete c.recipes[0].by; }, 'by must be'],
  ['recipe by a tool not listed', crane, (c) => { c.recipes[0].by = 'saddle'; }, 'does not list that tool'],
  ['recipe by an invented machine', crane, (c) => { c.recipes[0].by = 'magic_saw'; }, 'by must be'],
  ['recipe with no inputs', crane, (c) => { c.recipes[0].inputs = []; }, 'inputs must be'],
  ['recipe duplicate id', crane, (c) => { c.recipes[1].id = c.recipes[0].id; }, 'same id as another recipe'],
  ['recipe makes mass from nothing', crane, (c) => { c.recipes[0].output.count = 2; c.recipes[0].waste = 1; }, 'makes mass from nothing'],
  ['recipe with zero waste conjures a part', crane, (c) => { c.recipes[0].output.count = 3; c.recipes[0].waste = 0; }, 'makes mass from nothing'],
  ['recipe loses mass without saying', crane, (c) => { c.recipes[0].waste = 0; }, 'does not account for every unit'],
  ['part both ordered and made', crane, (c) => { c.tender_order.push('sawn_timber'); }, 'both a tender order and made by a recipe'],
  ['tender order unused', hide, (c) => { c.tender_order.push('metal_pipe'); }, 'tender_order lists metal_pipe'],
  ['tender order repeated', hide, (c) => { c.tender_order.push('glass_pane'); }, 'twice'],
  ['tender order unknown', hide, (c) => { c.tender_order.push('rope_coil'); }, 'the game calls it rope'],
  ['level_reason not a sentence', turb, (c) => { c.level_reason = 5; }, 'level_reason must be'],
  ['footprint too big', plat, (c) => { c.size.footprint_m = [40, 4]; }, 'footprint_m'],
  ['too many triangles', plat, (c) => { c.size.live_triangles = 9000; }, 'live_triangles'],
  ['image with spaces', plat, (c) => { c.image = 'my picture.jpg'; }, 'image must be'],
  ['image in a folder', plat, (c) => { c.image = 'x/y.jpg'; }, 'image must be'],
  ['clue missing', plat, (c) => { delete c.clue; }, 'clue needs'],
  ['lettering allowed', plat, (c) => { c.rails.lettering = true; }, 'rails must say'],
  ['danger shown', plat, (c) => { c.rails.danger_shown = true; }, 'rails must say'],
  ['story too long', plat, (c) => { c.story = 'x'.repeat(201); }, 'story'],
  ['gory story', plat, (c) => { c.story = 'A place where a robot was dead and there was blood.'; }, 'word we do not use'],
  ['story with a link', plat, (c) => { c.story = 'See https://example.com for more.'; }, 'addresses or links'],
  ['earns nothing', plat, (c) => { c.earns = {}; }, 'earns needs'],
  ['not an object', null, null, 'card must be an object']
];
bad.forEach(([name, base, mut, want]) => {
  const c = base ? clone(base) : null; if (mut) mut(c);
  const r = B.validateCard(c);
  check(!r.ok, 'the bad card "' + name + '" must fail but passed');
  check(r.errors.some((m) => m.includes(want)), 'the bad card "' + name + '" must fail with a message containing "' + want + '", got: ' + r.errors.join(' | '));
});
// pack level checks
// positive checks on the new rules
check(turb.level >= 3 && crane.level >= 3, 'the turbine shed and crane quay must be level 3 or higher');
cards.forEach((c) => { const g = [].concat(B.STOCKS, B.FINDS, B.MADE); c.parts.forEach((p) => check(g.includes(p.part), c.id + ' uses a part that is not a game id'));
  check(c.tools.every((t) => B.TOOLS[t] && /^(W[12]|F[12]|D[12]|H1)$/.test(B.TOOLS[t].mount)), c.id + ' tools must each have a mount'); check(B.mountsOf(c).length > 0, c.id + ' must list mounts'); });
check(JSON.stringify(B.STOCKS) === '["planks","rope","glass","metal"]' && JSON.stringify(B.FINDS) === '["float","rope","plank","buoy","tin","shell","crate","net"]', 'stocks and finds must be the game ids');
const dup = clone(cards); dup[1].id = dup[0].id;
check(B.validatePack(dup).errors.some((m) => m.includes('duplicate card id')), 'a pack with two cards of the same id must fail');
const dimg = clone(cards); dimg[1].image = dimg[0].image;
check(B.validatePack(dimg).errors.some((m) => m.includes('same picture')), 'a pack with two cards using one picture must fail');
check(!B.validatePack([]).ok, 'an empty pack must fail');
console.log('PASS: ' + n + ' checks, 4 starter cards pass, ' + bad.length + ' bad cards each fail for the right reason');
// card_ask
const A = require('../card_ask.js');
const t2 = (t, ask) => ask.includes(B.TOOLS[t].name.toLowerCase());
cards.forEach((c) => {
  const t = A.cardToAsk(c);
  check(t.includes(c.image) && t.includes(c.name) && t.includes(c.clue.mark) && /no text/.test(t), 'the picture ask for ' + c.id + ' must name the file, the structure, the clue and say no text');
  check(c.stages.every((s) => t.includes(s.name)), 'the picture ask for ' + c.id + ' must list every stage');
  check(c.parts.every((p) => t.includes(p.part.replace(/_/g, ' '))), 'the picture ask for ' + c.id + ' must list every part');
  check(c.tools.every((t) => t && t.length && t.length > 0) && c.tools.every((t) => t2(t, A.cardToAsk(c))), 'the picture ask for ' + c.id + ' must name every tool');
});
let threw = false; try { const b = clone(plat); b.stages.length = 1; A.cardToAsk(b); } catch (e) { threw = true; }
check(threw, 'cardToAsk must refuse a card that is not valid');
console.log('PASS: picture asks made for every starter card');

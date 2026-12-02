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
  ['count 0', plat, (c) => { c.parts[0].count = 0; }, 'count must be'],
  ['too many pieces', plat, (c) => { c.parts[0].count = 30; }, 'at most 24'],
  ['stages lose a part', plat, (c) => { c.stages[1].parts[0].count = 3; }, 'add up'],
  ['stages copy a part', plat, (c) => { c.stages[1].parts[0].count = 5; }, 'add up'],
  ['too few stages', plat, (c) => { c.stages.length = 2; }, '3 or 4 stages'],
  ['missing fitting', plat, (c) => { c.fittings = ['timber_sling', 'winding_drum']; }, 'needs the fitting glass_cradle'],
  ['unneeded fitting', plat, (c) => { c.fittings.push('tow_skid'); }, 'nothing in it needs it'],
  ['unreachable part', turb, (c) => { c.lucky_find = []; }, 'cannot be reached'],
  ['refine to unused part', turb, (c) => { c.refine.push({ from: 'net', to: 'buoy', count: 1, needs: 'bare_claw' }); }, 'does not use it'],
  ['refine bad needs', crane, (c) => { c.refine[0].needs = 'magic_hands'; }, 'needs must be'],
  ['refine to itself', crane, (c) => { c.refine[0].from = 'sawn_timber'; }, 'itself'],
  ['ship order unused', hide, (c) => { c.ship_order.push('metal_pipe'); }, 'ship_order lists metal_pipe'],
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
const dup = clone(cards); dup[1].id = dup[0].id;
check(B.validatePack(dup).errors.some((m) => m.includes('duplicate card id')), 'a pack with two cards of the same id must fail');
const dimg = clone(cards); dimg[1].image = dimg[0].image;
check(B.validatePack(dimg).errors.some((m) => m.includes('same picture')), 'a pack with two cards using one picture must fail');
check(!B.validatePack([]).ok, 'an empty pack must fail');
console.log('PASS: ' + n + ' checks, 4 starter cards pass, ' + bad.length + ' bad cards each fail for the right reason');
// card_ask
const A = require('../card_ask.js');
cards.forEach((c) => {
  const t = A.cardToAsk(c);
  check(t.includes(c.image) && t.includes(c.name) && t.includes(c.clue.mark) && /no text/.test(t), 'the picture ask for ' + c.id + ' must name the file, the structure, the clue and say no text');
  check(c.stages.every((s) => t.includes(s.name)), 'the picture ask for ' + c.id + ' must list every stage');
  check(c.parts.every((p) => t.includes(p.part.replace(/_/g, ' '))), 'the picture ask for ' + c.id + ' must list every part');
});
let threw = false; try { const b = clone(plat); b.stages.length = 1; A.cardToAsk(b); } catch (e) { threw = true; }
check(threw, 'cardToAsk must refuse a card that is not valid');
console.log('PASS: picture asks made for every starter card');

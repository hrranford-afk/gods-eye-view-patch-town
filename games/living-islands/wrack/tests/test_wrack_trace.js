// Trace test: the whole level 1 story "what the storm left", step by step, with a save and restore after every step.
// Day 2 storm, pickups, the jetty repair and its moment, a later storm washing leftovers away and back. Do not edit to make a broken version pass.
const H = require('../story_haul.js');
const L = require('../wrack_ledger.js');
const M = require('../jetty_moment.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
function throws(fn) { try { fn(); } catch (e) { return true; } return false; }
const J = (o) => JSON.stringify(o);
const TOTAL = 53, SEED = 11, EV = 'a1_jetty_bones';
const HAUL = H.planHaul(SEED, TOTAL);
const ALL = HAUL.map((i) => i.id).sort();

// a tiny hash for the later storm, so the test needs no built-in random
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; }

function audit(g, label) {
  const c = g.counts();
  check(c.total === TOTAL, label + ': the total must always be ' + TOTAL + ', got ' + J(c));
  check(c.beach + c.adrift + c.sunk + c.pockets + c.used === TOTAL, label + ': the five places must add up to the total');
  const ids = [].concat(g.onBeach(), g.adrift(), g.sunk(), g.pockets(), g.used()).map((i) => i.id).sort();
  check(J(ids) === J(ALL), label + ': every id of the haul must be in exactly one place, none lost, none copied');
  check(g.adrift().every((i) => i.weight < H.HEAVY_MIN), label + ': a heavy piece must never be adrift');
  check(g.log().every((e, i) => e.n === i + 1), label + ': the log must have no gaps');
  const bySrc = {};
  [].concat(g.onBeach(), g.adrift(), g.sunk(), g.pockets(), g.used()).forEach((i) => { bySrc[i.source] = (bySrc[i.source] || 0) + 1; check(HAUL.find((h) => h.id === i.id).source === i.source, label + ': a piece must keep its one source'); });
  check(J(bySrc) === J({ boathouse: 24, pier_line: 14, barge: 15 }) || J([bySrc.boathouse, bySrc.pier_line, bySrc.barge]) === '[24,14,15]', label + ': each source must keep its pieces');
}

function runStory(withSaves) {
  let g = L.createLedger();
  const marks = [];
  // a step: do something, audit, then (optionally) save, JSON, restore and prove the copy is identical
  function step(name, fn) {
    fn(g);
    audit(g, name);
    if (withSaves) {
      const text = J(g.snapshot());
      const r = L.restoreLedger(JSON.parse(text));
      check(J(r.snapshot()) === text, name + ': a restored ledger must be identical to the saved one');
      g = r;
    }
    marks.push(name);
  }
  const one = (f) => g.onBeach().filter(f);

  step('storm brings the haul', (l) => {
    HAUL.forEach((i) => l.add(i));
    const c = l.counts();
    check(J(c) === J({ beach: 47, adrift: 5, sunk: 1, pockets: 0, used: 0, total: 53 }), 'the first storm must leave 47 on the beach, 5 adrift, 1 sunk, got ' + J(c));
  });
  step('nothing is blocked', (l) => {
    const stock = H.stockOf(l.onBeach());
    check(H.canBuild(stock, 'jetty') && H.canBuild(stock, 'hide') && H.canBuild(stock, 'cistern'), 'every build must be possible from the beach');
    check(!H.canBuild(stock, ['hide', 'jetty']), 'rope must make the hide and the jetty a real choice');
  });
  step('cannot take what is out at sea', (l) => {
    const before = J(l.snapshot());
    l.adrift().forEach((i) => check(throws(() => l.pickUp(i.id)), 'an adrift piece must not be picked up'));
    l.sunk().forEach((i) => { check(throws(() => l.pickUp(i.id)), 'a sunk piece must not be picked up'); check(throws(() => l.recover(i.id, { tool: 'grapple', fitted: true })), 'a sunk piece must not be recovered today'); });
    check(J(l.snapshot()) === before, 'refused calls must change nothing');
  });
  // the choice: the jetty (4 planks, 2 rope). The pier plank goes first, so the moment must wait for the boathouse plank.
  const pierPlank = HAUL.find((i) => i.source === 'pier_line' && i.kind === 'plank' && i.place === 'beach').id;
  const bPlanks = HAUL.filter((i) => i.source === 'boathouse' && i.kind === 'plank' && i.place === 'beach').map((i) => i.id).sort();
  const ropes = HAUL.filter((i) => i.kind === 'rope' && i.place === 'beach').map((i) => i.id).sort();
  const sock = { build: 'jetty', nailPattern: HAUL.find((i) => i.nailPattern).nailPattern };
  const events = [];
  step('pick up the planks and rope', (l) => {
    [pierPlank, bPlanks[0], bPlanks[1], bPlanks[2]].concat(ropes).forEach((id) => l.pickUp(id));
    check(M.canRepair(l), 'four planks and two rope in the pockets must be enough for the jetty');
    check(l.counts().pockets === 6, 'six pieces must be in the pockets');
  });
  step('rope is spent: the hide is now out of reach', (l) => {
    check(!H.canBuild(H.stockOf(l.onBeach()), 'hide'), 'with the rope in the pockets the hide must not be possible from the beach');
  });
  step('fit the pier plank first', (l) => { l.use(pierPlank); events.push(M.onInstall(l, pierPlank, sock)); check(events[0] === null, 'a pier plank must not make the moment'); });
  step('fit a boathouse plank: the bones', (l) => { l.use(bPlanks[0]); events.push(M.onInstall(l, bPlanks[0], sock)); check(events[1] === EV, 'the first boathouse plank must make the moment a1_jetty_bones'); });
  step('fit the other two planks', (l) => { [bPlanks[1], bPlanks[2]].forEach((id) => { l.use(id); events.push(M.onInstall(l, id, sock)); }); check(events[2] === null && events[3] === null, 'the moment must not fire a second time'); });
  step('fit the rope', (l) => { ropes.forEach((id) => { l.use(id); events.push(M.onInstall(l, id, sock)); }); check(events.slice(4).every((e) => e === null), 'rope must never make the moment'); });
  step('the jetty is finished', (l) => {
    check(l.counts().pockets === 0 && l.counts().used === 6, 'six pieces must be used for the jetty');
    check(events.filter((e) => e === EV).length === 1, 'the story event must be named exactly once, got ' + J(events));
    check(M.hasFired(l) && J(l.getMeta().story.fired) === J([EV]), 'the ledger must remember that the moment fired');
  });
  step('the cistern as well', (l) => {
    const metals = l.onBeach().filter((i) => i.kind === 'tin' || i.kind === 'metal').slice(0, 2).map((i) => i.id);
    const plank = l.onBeach().filter((i) => i.kind === 'plank' && i.source === 'boathouse')[0].id;
    metals.concat([plank]).forEach((id) => { l.pickUp(id); l.use(id); });
    check(M.onInstall(l, plank, sock) === null, 'a later boathouse plank in the cistern must not name the event again');
    check(l.counts().used === 9, 'nine pieces must be used now');
  });

  // a later storm washes leftovers away: light pieces on the beach may go adrift, heavy ones never; one sinks
  let wornAway = [];
  step('a later storm washes light things out', (l) => {
    const beach = l.onBeach();
    const heavyBefore = beach.filter((i) => i.weight >= H.HEAVY_MIN).map((i) => i.id);
    beach.forEach((i) => {
      const d = hash('storm2|' + i.id);
      if (i.weight < H.HEAVY_MIN && d < 0.5) { l.setAdrift(i.id); wornAway.push(i.id); }
      else if (d > 0.5) l.moveOnBeach(i.id, Math.min(59.9, i.x + d * 5), i.z);
    });
    check(wornAway.length > 5, 'the storm must take some pieces to sea');
    check(heavyBefore.every((id) => l.where(id) === 'beach'), 'heavy pieces must stay on the beach');
    check(throws(() => l.setAdrift(heavyBefore[0])), 'a heavy piece must refuse to go adrift');
    check(l.used().length === 9 && l.pockets().length === 0, 'a storm must not touch what is used');
    check(l.sunk().length === 1 && l.sunk()[0].special, 'the sunk special piece must stay sunk');
  });
  step('one drifting piece is lost to the deep', (l) => { l.sink(wornAway[0]); check(l.where(wornAway[0]) === 'sunk' && l.sunk().length === 2, 'a drifting piece must be able to sink'); });
  step('the tide brings some back', (l) => {
    const adrift = l.adrift();
    let back = 0;
    adrift.forEach((i) => { if (hash('tide|' + i.id) < 0.6) { l.landAdrift(i.id, hash('x|' + i.id) * 59, hash('z|' + i.id) * 3); back++; } });
    check(back > 2, 'the tide must bring some pieces back');
    check(l.adrift().length === adrift.length - back, 'the pieces that stayed out must still be adrift');
  });
  step('a second storm', (l) => {
    l.onBeach().forEach((i) => { if (i.weight < H.HEAVY_MIN && hash('storm3|' + i.id) < 0.4) l.setAdrift(i.id); });
    check(l.used().length === 9, 'used pieces must never wash away');
    check(l.sunk().length === 2, 'sunk pieces stay sunk: nothing recovers them today');
  });
  step('the story still stands', (l) => {
    check(M.hasFired(l) && J(l.getMeta().story.fired) === J([EV]), 'the moment must still be remembered after the storms');
    check(H.stockOf(l.onBeach()).rope <= 1, 'at most the one drifting rope can be back ashore after the jetty took the other two');
    l.sunk().forEach((i) => check(throws(() => l.recover(i.id, { tool: 'grapple', fitted: true })), 'a sunk piece must still be refused recovery'));
  });
  return { snapshot: g.snapshot(), steps: marks.length, events };
}

const plain = runStory(false), saved = runStory(true);
check(plain.steps === saved.steps && plain.steps >= 14, 'both runs must go through the same steps');
check(J(plain.events) === J(saved.events), 'saving and restoring after every step must not change the story events');
check(J(plain.snapshot) === J(saved.snapshot), 'saving and restoring after every step must give exactly the same final ledger as never saving');
check(J(runStory(false).snapshot) === J(plain.snapshot), 'the same story must give the same ledger every time');
const fin = plain.snapshot;
check(fin.log.length > 60 && fin.log.every((e, i) => e.n === i + 1), 'the final log must be long and gapless');
check(fin.log.filter((e) => e.type === 'add').length === 53, 'exactly 53 add events must be logged, one per piece');
check(fin.beach.length + fin.adrift.length + fin.sunk.length + fin.pockets.length + fin.used.length === 53, 'the final total must be 53');
console.log('PASS: the whole level 1 story runs, saves and reloads at every step, and the total is always 53');

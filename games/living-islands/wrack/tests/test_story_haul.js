// Locked test for PART 1 (story_haul.js). Do not edit.
const H = require('../story_haul.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
function throws(fn) { try { fn(); } catch (e) { return true; } return false; }
const J = (o) => JSON.stringify(o);
const cp = (o) => JSON.parse(JSON.stringify(o));
const sameSet = (a, b) => J(a.slice().sort()) === J(b.slice().sort());

check(H && ['planHaul', 'splitTotal', 'placeSplit', 'checkSplit', 'checkHaul', 'stockOf', 'canBuild'].every((f) => typeof H[f] === 'function'), 'planHaul, splitTotal, placeSplit, checkSplit, checkHaul, stockOf and canBuild must be exported');
check(H.DEFAULT_TOTAL === 53 && H.MIN_TOTAL === 24 && H.HEAVY_MIN === 4 && H.ROPE_UNITS === 3, 'DEFAULT_TOTAL must be 53, MIN_TOTAL 24, HEAVY_MIN 4 and ROPE_UNITS 3');
check(J(H.SOURCES) === J(['boathouse', 'pier_line', 'barge']), 'SOURCES must be exactly boathouse, pier_line, barge');
check(J(H.PLACES) === J(['beach', 'adrift', 'sunk']), 'PLACES must be exactly beach, adrift, sunk');
check(J(H.KINDS) === J(['plank', 'rope', 'glass', 'metal', 'tin', 'net', 'float', 'shell']), 'KINDS must be exactly plank, rope, glass, metal, tin, net, float, shell');
check(J(H.STOCK) === J({ plank: 'planks', rope: 'rope', glass: 'glass', metal: 'metal', tin: 'metal', net: 'net', float: 'float', shell: 'shell' }), 'STOCK must map plank to planks, tin to metal, and every other kind to its own name');
check(J(H.RECIPES) === J({ cistern: { metal: 2, planks: 1 }, hide: { planks: 3, rope: 1 }, jetty: { planks: 4, rope: 2 } }), 'RECIPES must be cistern 2 metal 1 plank, hide 3 planks 1 rope, jetty 4 planks 2 rope');
check(H.JETTY_EVENT === 'a1_jetty_bones', 'JETTY_EVENT must be a1_jetty_bones');
check(H.PATTERN_RE.test('N7') && H.PATTERN_RE.test('N12') && !H.PATTERN_RE.test('n7') && !H.PATTERN_RE.test('N') && !H.PATTERN_RE.test('N7x') && !H.PATTERN_RE.test('xN7'), 'PATTERN_RE must accept N7 and N12 only in the form N then digits');

// ---- the total is fixed first and split by source
check(J(H.splitTotal(53)) === J({ boathouse: 24, pier_line: 14, barge: 15 }), 'a total of 53 must split boathouse 24, pier_line 14, barge 15 (keys in that order)');
check(J(H.splitTotal(100)) === J({ boathouse: 45, pier_line: 27, barge: 28 }), 'a total of 100 must split 45, 27, 28 (shares 24:14:15, largest remainder wins)');
check(J(H.splitTotal(24)) === J({ boathouse: 11, pier_line: 6, barge: 7 }), 'a total of 24 must split 11, 6, 7');
for (let t = 24; t <= 400; t += 7) {
  const s = H.splitTotal(t);
  check(s.boathouse + s.pier_line + s.barge === t, 'the three source counts must add up to the total ' + t);
}
check(throws(() => H.splitTotal(23)) && throws(() => H.splitTotal(53.5)) && throws(() => H.splitTotal('53')) && throws(() => H.splitTotal(2001)) && throws(() => H.splitTotal(NaN)) && throws(() => H.splitTotal(undefined)), 'splitTotal must throw for a total below 24, above 2000, not a whole number, or missing');
check(H.splitTotal(2000).boathouse + H.splitTotal(2000).pier_line + H.splitTotal(2000).barge === 2000, 'a total of 2000 must be allowed');

const ps = H.placeSplit(53);
check(J(ps) === J({ boathouse: { n: 24, beach: 23, adrift: 0, sunk: 1 }, pier_line: { n: 14, beach: 13, adrift: 1, sunk: 0 }, barge: { n: 15, beach: 11, adrift: 4, sunk: 0 } }), 'placeSplit(53) must be boathouse 24 (23 beach, 1 sunk), pier_line 14 (13 beach, 1 adrift), barge 15 (11 beach, 4 adrift)');
check(J(H.placeSplit(100)) === J({ boathouse: { n: 45, beach: 44, adrift: 0, sunk: 1 }, pier_line: { n: 27, beach: 26, adrift: 1, sunk: 0 }, barge: { n: 28, beach: 22, adrift: 6, sunk: 0 } }), 'placeSplit(100): the barge keeps 1 plus a fifth of its pieces adrift (rounded down)');
for (const t of [24, 30, 53, 77, 100, 333]) {
  const p = H.placeSplit(t);
  let sum = 0; for (const s of H.SOURCES) { check(p[s].beach + p[s].adrift + p[s].sunk === p[s].n, 'places must add up to the source count for ' + s + ' at total ' + t); sum += p[s].beach + p[s].adrift + p[s].sunk; }
  check(sum === t, 'beach + adrift + sunk must equal the total ' + t);
}
const okSplit = () => cp(ps);
check(H.checkSplit(okSplit(), 53) === true, 'checkSplit must accept a correct split');
let bs = okSplit(); bs.barge.beach += 1;
check(throws(() => H.checkSplit(bs, 53)), 'checkSplit must throw when a source places do not add up to its own count');
bs = okSplit(); bs.barge.n += 1; bs.barge.beach += 1;
check(throws(() => H.checkSplit(bs, 53)), 'checkSplit must throw when beach + adrift + sunk is not the total');
bs = okSplit(); bs.barge.beach += 1; bs.boathouse.beach -= 1;
check(throws(() => H.checkSplit(bs, 53)), 'checkSplit must throw when a source places do not add up to its own count, even if the overall sum is right');
check(throws(() => H.checkSplit(okSplit(), 54)) && throws(() => H.checkSplit(okSplit(), 52)), 'checkSplit must throw when the total is different from the sum');
bs = okSplit(); delete bs.pier_line;
check(throws(() => H.checkSplit(bs, 53)), 'checkSplit must throw when a source is missing');
bs = okSplit(); bs.boathouse.sunk = -1; bs.boathouse.beach = 25;
check(throws(() => H.checkSplit(bs, 53)), 'checkSplit must throw for a negative count');
bs = okSplit(); bs.boathouse.adrift = 0.5; bs.boathouse.beach = 22.5;
check(throws(() => H.checkSplit(bs, 53)), 'checkSplit must throw for counts that are not whole numbers');
check(throws(() => H.checkSplit(null, 53)) && throws(() => H.checkSplit(undefined, 53)), 'checkSplit must throw for a missing split');

// ---- the haul
const h = H.planHaul(7);
check(Array.isArray(h) && h.length === 53, 'planHaul(7) must give 53 pieces by default');
check(J(h) === J(H.planHaul(7, 53)), 'planHaul(7) must equal planHaul(7, 53)');
check(J(h) === J(H.planHaul(7)), 'the same seed must give the same haul');
H.planHaul(8); H.planHaul(9, 80);
check(J(h) === J(H.planHaul(7)), 'making other hauls must not change later hauls (no hidden shared state)');
check(J(h) !== J(H.planHaul(8)), 'different seeds must give different hauls');
const ids7 = h.map((i) => i.id), ids8 = H.planHaul(8).map((i) => i.id);
check(new Set(ids7).size === 53 && ids7.every((i) => !ids8.includes(i)), 'ids must be unique, and the ids of two seeds must not overlap');
check(h.every((i) => typeof i.id === 'string' && /^[A-Za-z0-9_-]+$/.test(i.id)), 'ids must be plain strings of letters, digits, dash and underscore');
check(h.every((i) => J(Object.keys(i).sort()) === J(['clue', 'id', 'kind', 'mark', 'nailPattern', 'place', 'source', 'special', 'weight', 'x', 'z'])), 'every piece must have exactly the fields id, kind, source, place, mark, nailPattern, weight, x, z, special, clue');
check(h.every((i) => H.KINDS.includes(i.kind) && H.SOURCES.includes(i.source) && H.PLACES.includes(i.place)), 'kind, source and place must each be from the lists');
check(h.every((i) => Number.isInteger(i.weight) && i.weight >= 1 && i.weight <= 5), 'weight must be a whole number from 1 to 5');
check(h.every((i) => typeof i.x === 'number' && i.x >= 0 && i.x < 60 && typeof i.z === 'number' && i.z >= 0 && i.z < 20), 'x must be 0 up to 60 and z 0 up to 20');
check(h.every((i) => typeof i.special === 'boolean' && typeof i.clue === 'boolean'), 'special and clue must be true or false');
const count = (arr, f) => arr.filter(f).length;
check(count(h, (i) => i.place === 'beach') === 47 && count(h, (i) => i.place === 'adrift') === 5 && count(h, (i) => i.place === 'sunk') === 1, 'a haul of 53 must have 47 on the beach, 5 adrift and 1 sunk');
check(J(['boathouse', 'pier_line', 'barge'].map((s) => count(h, (i) => i.source === s))) === J([24, 14, 15]), 'a haul of 53 must have 24 boathouse, 14 pier_line and 15 barge pieces');
for (const [seed, total] of [[1, 24], [2, 31], [3, 53], [-4, 53], [5, 100], [6, 257], [123456, 600]]) {
  const hh = H.planHaul(seed, total), p = H.placeSplit(total);
  check(hh.length === total, 'planHaul(' + seed + ', ' + total + ') must give exactly ' + total + ' pieces');
  for (const s of H.SOURCES) for (const pl of H.PLACES) check(count(hh, (i) => i.source === s && i.place === pl) === p[s][pl], 'source ' + s + ' at ' + pl + ' must match placeSplit for total ' + total);
  check(new Set(hh.map((i) => i.id)).size === total, 'ids must be unique for total ' + total);
}
check(throws(() => H.planHaul(1.5)) && throws(() => H.planHaul('7')) && throws(() => H.planHaul(NaN)) && throws(() => H.planHaul(undefined)) && throws(() => H.planHaul(null)), 'planHaul must throw when the seed is not a whole number');
check(throws(() => H.planHaul(7, 23)) && throws(() => H.planHaul(7, 53.5)) && throws(() => H.planHaul(7, null)) && throws(() => H.planHaul(7, '53')), 'planHaul must throw for a bad total');

// ---- what each source is
const sub = (hh, s) => hh.filter((i) => i.source === s);
const kindsOf = (a) => Array.from(new Set(a.map((i) => i.kind))).sort();
for (const seed of [7, 8, 9, 10]) {
  const hh = H.planHaul(seed);
  check(sameSet(kindsOf(sub(hh, 'boathouse')), ['metal', 'plank', 'tin']), 'the boathouse must hold planks, tin lids and metal only (seed ' + seed + ')');
  check(sameSet(kindsOf(sub(hh, 'pier_line')), ['float', 'net', 'plank', 'rope']), 'the pier line must hold rope, net, floats and a few planks (seed ' + seed + ')');
  check(sameSet(kindsOf(sub(hh, 'barge')), ['float', 'glass', 'shell']), 'the barge must hold glass floats, floats and shells only (seed ' + seed + ')');
}
const rope = h.filter((i) => i.kind === 'rope');
check(rope.length === 3 && rope.every((i) => i.source === 'pier_line'), 'there must be exactly 3 rope units in the whole haul, all from the pier line');
check(count(rope, (i) => i.place === 'beach') === 2 && count(rope, (i) => i.place === 'adrift') === 1, 'of the 3 rope, 2 must be ashore and 1 adrift');
for (const t of [24, 40, 100, 400]) check(H.planHaul(2, t).filter((i) => i.kind === 'rope').length === 3, 'rope must stay at 3 units for a total of ' + t);
check(sub(h, 'pier_line').filter((i) => i.kind === 'plank').length >= 1 && sub(h, 'barge').filter((i) => i.kind === 'plank').length === 0, 'the pier line must hold a plank or two of its own; the barge none');

// one special piece per source, out at sea or sunk; one clue piece per source, ashore
for (const seed of [7, 8, 9, -1]) for (const total of [24, 53, 140]) {
  const hh = H.planHaul(seed, total);
  for (const s of H.SOURCES) {
    const sp = sub(hh, s).filter((i) => i.special), cl = sub(hh, s).filter((i) => i.clue);
    check(sp.length === 1 && sp[0].place !== 'beach', 'source ' + s + ' must have exactly one special piece, adrift or sunk (seed ' + seed + ', total ' + total + ')');
    check(cl.length === 1 && cl[0].place === 'beach' && !cl[0].special, 'source ' + s + ' must have exactly one clue piece, ashore and not the special one (seed ' + seed + ', total ' + total + ')');
  }
  check(sub(hh, 'boathouse').filter((i) => i.special)[0].place === 'sunk', 'the boathouse special piece must be sunk');
  check(sub(hh, 'pier_line').filter((i) => i.special)[0].place === 'adrift' && sub(hh, 'barge').filter((i) => i.special)[0].place === 'adrift', 'the pier line and barge special pieces must be adrift');
  check(sub(hh, 'boathouse').every((i) => i.place === 'beach' || i.special) && sub(hh, 'pier_line').every((i) => i.place === 'beach' || i.special), 'only the special piece of the boathouse or the pier line may be off the beach');
  check(hh.filter((i) => i.place === 'adrift').every((i) => i.weight < 4), 'a heavy piece (weight 4 or 5) must never be adrift');
  check(hh.filter((i) => i.place === 'adrift' && !i.special).every((i) => i.source === 'barge'), 'the barge sheds its extra pieces offshore, nothing else is adrift');
}
check(h.filter((i) => i.place === 'beach' && i.weight >= 4).length >= 1, 'some heavy pieces must lie on the beach (they can never be washed out to sea)');

// nail pattern: all boathouse planks share ONE pattern, nothing else has one
const pats = (hh) => hh.filter((i) => i.nailPattern !== null);
check(pats(h).length > 5 && pats(h).every((i) => i.source === 'boathouse' && i.kind === 'plank' && H.PATTERN_RE.test(i.nailPattern)), 'only boathouse planks carry a nail pattern, in the form N then digits');
check(new Set(pats(h).map((i) => i.nailPattern)).size === 1, 'all boathouse planks must share ONE nail pattern');
check(sub(h, 'boathouse').filter((i) => i.kind === 'plank').every((i) => i.nailPattern !== null), 'every boathouse plank must have the pattern');
check(sub(h, 'pier_line').filter((i) => i.kind === 'plank').every((i) => i.nailPattern === null), 'a plank from the pier line must have no nail pattern');
const seen = new Set(); for (let s = 1; s <= 40; s++) seen.add(pats(H.planHaul(s))[0].nailPattern);
check(seen.size >= 3, 'the nail pattern must depend on the seed');
check(sub(h, 'boathouse').filter((i) => i.clue)[0].kind === 'plank', 'the boathouse clue piece must be a plank with the pattern');

// no readable lettering, a colour and a mark only
const BAD = /[0-9]|\b(letter|letters|word|words|name|names|text|written|writing|number|numbers|sign|label|brand|logo|inscription|inscribed|stamp|stamped|initial|initials|printed|print|reads|says|carved)\b/i;
for (const seed of [7, 8, 9, 10, 11]) {
  const hh = H.planHaul(seed);
  check(hh.every((i) => typeof i.mark === 'string' && i.mark.length > 0 && !BAD.test(i.mark)), 'every mark must be a plain colour or mark, with no digit and no word about lettering (seed ' + seed + ')');
  const clueMarks = hh.filter((i) => i.clue).map((i) => i.mark);
  check(new Set(clueMarks).size === 3 && hh.filter((i) => !i.clue).every((i) => !clueMarks.includes(i.mark)), 'the three clue marks must differ from each other and appear on no other piece (seed ' + seed + ')');
}
check(h.filter((i) => i.clue).some((i) => /blue/.test(i.mark) && i.source === 'boathouse'), 'the boathouse clue mark must be a plain colour such as faded blue paint');
check(H.noLettering('faded blue paint') === true && H.noLettering('a ring of rust') === true, 'noLettering must accept plain marks');
check(H.noLettering('painted 7') === false && H.noLettering('') === false && H.noLettering(5) === false && H.noLettering('the letters AB') === false && H.noLettering('a stamped crest') === false && H.noLettering('it reads home') === false && H.noLettering('a name') === false, 'noLettering must refuse digits, empty marks, non-strings and lettering words');
check(H.noLettering('a signal red band') === true && H.noLettering('carved') === false && H.noLettering('Printed') === false, 'noLettering must test whole words, ignoring case');

// ---- what the player can build from the beach: rope is scarce, planks plentiful
for (const seed of [7, 8, 9, 10, 11, 12]) for (const total of [24, 53, 90]) {
  const ashore = H.stockOf(H.planHaul(seed, total).filter((i) => i.place === 'beach'));
  check(ashore.rope === 2, 'exactly 2 rope must be ashore (seed ' + seed + ', total ' + total + ')');
  check(ashore.planks >= 8 && ashore.metal >= 2, 'at least 8 planks and 2 metal must be ashore (seed ' + seed + ', total ' + total + ')');
  check(H.canBuild(ashore, 'cistern') && H.canBuild(ashore, 'hide') && H.canBuild(ashore, 'jetty'), 'each of the three builds must be possible from the beach alone');
  check(H.canBuild(ashore, ['cistern', 'jetty']) && H.canBuild(ashore, ['cistern', 'hide']), 'the cistern must be possible together with the jetty or with the hide');
  check(!H.canBuild(ashore, ['hide', 'jetty']), 'the hide and the jetty together must NOT be possible from the beach: a real choice');
  const all = H.stockOf(H.planHaul(seed, total));
  check(all.rope === 3 && H.canBuild(all, ['hide', 'jetty']), 'with the adrift rope the hide and the jetty together must be possible');
}
check(H.stockOf(h.filter((i) => i.place === 'beach')).planks >= 12, 'in a haul of 53 at least 12 planks must lie ashore (plenty left over)');
const st = H.stockOf([{ kind: 'tin' }, { kind: 'metal' }, { kind: 'net' }, { kind: 'plank' }, { kind: 'shell' }, { kind: 'float' }, { kind: 'glass' }, { kind: 'rope' }, { kind: 'rope' }]);
check(J(st) === J({ planks: 1, rope: 2, glass: 1, metal: 2, net: 1, float: 1, shell: 1 }), 'stockOf must count tin as metal, and give keys planks, rope, glass, metal, net, float, shell in that order, got ' + J(st));
check(J(H.stockOf([])) === J({ planks: 0, rope: 0, glass: 0, metal: 0, net: 0, float: 0, shell: 0 }), 'stockOf of nothing must be all zero');
check(H.canBuild({ planks: 4, rope: 2 }, 'jetty') === true && H.canBuild({ planks: 3, rope: 2 }, 'jetty') === false && H.canBuild({ planks: 4, rope: 1 }, 'jetty') === false, 'the jetty needs exactly 4 planks and 2 rope');
check(H.canBuild({ planks: 3, rope: 1 }, 'hide') === true && H.canBuild({ planks: 2, rope: 1 }, 'hide') === false && H.canBuild({ planks: 3, rope: 0 }, 'hide') === false, 'the hide needs exactly 3 planks and 1 rope');
check(H.canBuild({ planks: 1, metal: 2 }, 'cistern') === true && H.canBuild({ planks: 1, metal: 1 }, 'cistern') === false && H.canBuild({ planks: 0, metal: 2 }, 'cistern') === false, 'the cistern needs exactly 1 plank and 2 metal');
check(H.canBuild({ planks: 7, rope: 3 }, ['hide', 'jetty']) === true && H.canBuild({ planks: 6, rope: 3 }, ['hide', 'jetty']) === false && H.canBuild({ planks: 7, rope: 2 }, ['hide', 'jetty']) === false, 'two builds together need the sum of what each needs');
check(H.canBuild({}, []) === true, 'building nothing needs nothing');
check(throws(() => H.canBuild({ planks: 9 }, 'palace')) && throws(() => H.canBuild({ planks: 9 }, ['jetty', 'palace'])), 'canBuild must throw for an unknown build');

// ---- checkHaul refuses every broken haul
const edit = (fn) => { const c = cp(h); fn(c); return c; };
const first = (c, f) => c.find(f);
check(H.checkHaul(cp(h), 53) === true, 'checkHaul must accept a good haul');
check(throws(() => H.checkHaul(cp(h), 54)) && throws(() => H.checkHaul(cp(h).slice(1), 53)) && throws(() => H.checkHaul(null, 53)) && throws(() => H.checkHaul({}, 53)), 'checkHaul must throw when the count is not the total or the haul is not a list');
check(throws(() => H.checkHaul(edit((c) => { c[3].id = c[4].id; }), 53)), 'checkHaul must throw for a duplicate id');
check(throws(() => H.checkHaul(edit((c) => { c[3].id = 'a b'; }), 53)) && throws(() => H.checkHaul(edit((c) => { c[3].id = 5; }), 53)), 'checkHaul must throw for an id that is not plain letters and digits');
check(throws(() => H.checkHaul(edit((c) => { c[3] = null; }), 53)), 'checkHaul must throw for a missing piece');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.kind === 'tin').kind = 'brick'; }), 53)), 'checkHaul must throw for an unknown kind');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.kind === 'tin').source = 'wreck'; }), 53)), 'checkHaul must throw for an unknown source');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.kind === 'tin').place = 'attic'; }), 53)), 'checkHaul must throw for an unknown place');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.kind === 'tin').place = 'pockets'; }), 53)), 'checkHaul must throw for a piece that starts in the pockets');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.kind === 'tin').weight = 6; }), 53)) && throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.kind === 'tin').weight = 0; }), 53)) && throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.kind === 'tin').weight = 2.5; }), 53)), 'checkHaul must throw for a weight that is not a whole number 1 to 5');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.kind === 'tin').mark = 'painted 7'; }), 53)) && throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.kind === 'tin').mark = 'a stamped crest'; }), 53)) && throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.kind === 'tin').mark = ''; }), 53)), 'checkHaul must throw for a mark with lettering, a digit, or nothing');
check(throws(() => H.checkHaul(edit((c) => { c.forEach((i) => { if (i.nailPattern) i.nailPattern = 'n7'; }); }), 53)), 'checkHaul must throw when every boathouse plank carries a malformed pattern');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.kind === 'tin').nailPattern = 'n7'; }), 53)) && throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.kind === 'tin').nailPattern = 7; }), 53)), 'checkHaul must throw for a malformed nail pattern');
check(throws(() => H.checkHaul(edit((c) => { const f = first(c, (i) => i.kind === 'float' && i.place === 'adrift'); f.weight = 4; }), 53)), 'checkHaul must throw for a heavy piece adrift');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.source === 'barge' && i.special).special = false; }), 53)), 'checkHaul must throw when a source has no special piece');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.source === 'barge' && i.place === 'adrift' && !i.special).special = true; }), 53)), 'checkHaul must throw when a source has two special pieces');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.source === 'barge' && i.special).place = 'beach'; }), 53)), 'checkHaul must throw when the special piece lies on the beach');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.source === 'barge' && i.clue).clue = false; }), 53)), 'checkHaul must throw when a source has no clue piece');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.source === 'barge' && i.kind === 'shell').clue = true; }), 53)), 'checkHaul must throw when a source has two clue pieces');
check(throws(() => H.checkHaul(edit((c) => { const k = first(c, (i) => i.source === 'barge' && i.clue); k.clue = false; const o = first(c, (i) => i.source === 'barge' && i.place === 'adrift' && !i.special); o.clue = true; }), 53)), 'checkHaul must throw when the clue piece is not ashore');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.source === 'boathouse' && i.kind === 'tin').nailPattern = 'N3'; }), 53)), 'checkHaul must throw for a nail pattern on a piece that is not a boathouse plank');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.source === 'pier_line' && i.kind === 'plank').nailPattern = h.find((x) => x.nailPattern).nailPattern; }), 53)), 'checkHaul must throw for a nail pattern on a plank from the pier line');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.source === 'boathouse' && i.kind === 'plank' && !i.clue).nailPattern = null; }), 53)), 'checkHaul must throw for a boathouse plank without the pattern');
check(throws(() => H.checkHaul(edit((c) => { const p = c.filter((i) => i.nailPattern); p[2].nailPattern = p[2].nailPattern === 'N1' ? 'N2' : 'N1'; }), 53)), 'checkHaul must throw when boathouse planks do not share one pattern');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.source === 'barge' && i.place === 'adrift' && !i.special).kind = 'rope'; }), 53)), 'checkHaul must throw for 4 rope units');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.kind === 'rope' && i.place === 'adrift').kind = 'net'; }), 53)), 'checkHaul must throw for 2 rope units');
check(throws(() => H.checkHaul(edit((c) => { const r = first(c, (i) => i.kind === 'rope' && i.place === 'adrift'); r.special = false; r.place = 'beach'; const f = first(c, (i) => i.source === 'pier_line' && i.kind === 'float'); f.place = 'adrift'; f.special = true; f.weight = 1; }), 53)), 'checkHaul must throw when the rope ashore could pay for both the hide and the jetty');
check(throws(() => H.checkHaul(edit((c) => { first(c, (i) => i.kind === 'rope' && i.place === 'beach' && !i.clue).place = 'adrift'; }), 53)), 'checkHaul must throw when the rope ashore cannot pay for the jetty');
check(throws(() => H.checkHaul(edit((c) => { c.forEach((i) => { if (i.kind === 'plank' && i.source === 'boathouse' && !i.clue) { i.kind = 'tin'; i.nailPattern = null; } }); }), 53)), 'checkHaul must throw when planks ashore are scarce');
check(throws(() => H.checkHaul(edit((c) => { let n = 0; c.forEach((i) => { if (i.kind === 'plank' && i.source === 'boathouse' && !i.clue && n++ < 10) { i.kind = 'tin'; i.nailPattern = null; } }); }), 53)), 'checkHaul must throw when fewer planks are ashore than all three builds together need, even if two builds are possible');
check(throws(() => H.checkHaul(edit((c) => { c.forEach((i) => { if (i.kind === 'plank' && i.source === 'boathouse' && !i.clue) { i.kind = 'plank'; i.place = 'sunk'; } }); }), 53)), 'checkHaul must throw when planks are sunk instead of ashore');
check(throws(() => H.checkHaul(edit((c) => { c.forEach((i) => { if (i.kind === 'tin' || (i.kind === 'metal' && !i.special)) i.kind = 'float'; }); }), 53)), 'checkHaul must throw when not enough metal is ashore for the cistern');
console.log('PASS: story_haul plans a repeatable haul of 53 with every rule held');

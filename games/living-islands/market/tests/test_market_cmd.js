// Locked test: the command-layer review of the market (g-fix-cmd). Pure node. Do not edit to make a broken version pass.
const M = require('../market.js');
let passes = 0, fails = 0;
function group(name, f) { try { f(); passes++; console.log('PASS: ' + name); } catch (e) { fails++; console.error('FAIL: ' + name + ': ' + (e && e.message || e)); } }
const check = (ok, why) => { if (!ok) throw new Error(why); };
const PART = { planks: 'sawn_timber', rope: 'coiled_rope', glass: 'glass_pane', metal: 'tin_sheet' };

// ---- finding 7: the more you do with a unit, the more it is worth, for every legal weight and every kind
group('F7 price climbs the ladder for every kind and every legal weight: raw < sorted < poor < good < part', () => {
  for (const kind of M.STOCK_KINDS) for (let kg = 1; kg <= 40; kg++) {
    const raw = M.price({ level: 0, kind, kg, grade: 'raw', status: 'stock' }), sorted = M.price({ level: 1, kind, kg, grade: 'sorted', status: 'stock' });
    const poor = M.price({ level: 2, kind, kg, grade: 'poor', status: 'stock' }), good = M.price({ level: 2, kind, kg, grade: 'good', status: 'stock' }), part = M.price({ level: 3, kind: PART[kind], kg, grade: 'part', status: 'stock' });
    check(raw >= 1, kind + ' ' + kg + ' kg raw pays something');
    check(raw < sorted, kind + ' ' + kg + ' kg: sorting must not lower the price (raw ' + raw + ', sorted ' + sorted + ')');
    check(sorted < poor && poor < good && good < part, kind + ': each step pays more (' + [sorted, poor, good, part].join(', ') + ')');
  }
});
group('F7 raw junk is still paid by weight while that stays under the sorted price', () => {
  check(M.price({ level: 0, kind: 'planks', kg: 4, grade: 'raw', status: 'stock' }) === 4 && M.price({ level: 0, kind: 'planks', kg: 8, grade: 'raw', status: 'stock' }) === 8, 'light raw units pay one pound a kg');
});

// ---- finding 8: a docked boat that nobody sends away must not block the next boat for ever
const WS = { receive: { shoreCleared: true, unitsOnDock: true }, sort: { robotHoldsUnit: true, sortingSpaceClear: true }, arrive: { boatAtDock: true }, load: { loadedOntoBoat: true } };
let n = 0; const C = (x) => Object.assign({ op: 'c' + (++n), cause: 'test' }, x);
group('F8 a boat left at the dock lapses when the next boat day comes: units go back to stock, nothing is sold, the books balance', () => {
  const m = M.createMarket({ cause: 'test market' });
  m.receive(C({ units: [{ id: 'a', kind: 'planks', kg: 4 }, { id: 'b', kind: 'rope', kg: 3 }], witness: WS.receive }));
  m.arrive(C({ sale: 's1', day: 2, weather: 'fair', witness: WS.arrive }));
  m.offer(C({ sale: 's1', units: ['a', 'b'] })); m.load(C({ sale: 's1', units: ['a'], witness: WS.load }));
  const r = m.arrive(C({ sale: 's2', day: 5, weather: 'fair', witness: WS.arrive }));
  check(r.state === 'docked' && r.lapsed.join() === 's1', 'the next boat can dock and the old one lapses: ' + JSON.stringify(r));
  check(m.unit('a').status === 'stock' && m.unit('b').status === 'stock', 'both units are back in stock');
  check(m.sale('s1').state === 'aborted' && m.sale('s1').cash === 0, 'nothing was sold');
  check(m.audit().ok !== false, 'the books balance');
  check(m.snapshot().cashPaid === 0, 'no cash was paid');
});
group('F8 a storm boat also clears a boat left at the dock', () => {
  const m = M.createMarket({ cause: 'test market' });
  m.arrive(C({ sale: 's1', day: 2, weather: 'fair', witness: WS.arrive }));
  const r = m.arrive(C({ sale: 's2', day: 5, weather: 'storm' }));
  check(r.state === 'cancelled' && r.lapsed.join() === 's1', 'the old boat lapses even when the new boat is stormed off');
});

console.log((fails ? 'FAILED ' + fails + ' OF ' : 'ALL ') + (passes + fails) + ' GROUPS' + (fails ? '' : ' PASSED'));
process.exit(fails ? 1 : 0);

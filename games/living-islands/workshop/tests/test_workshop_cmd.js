// Locked test: the workshop page driver, command-layer review (g-fix-cmd). Pure node. Do not edit to make a broken version pass.
const W = require('../workshop.js').create();
let passes = 0, fails = 0;
function group(name, f) { try { f(); passes++; console.log('PASS: ' + name); } catch (e) { fails++; console.error('FAIL: ' + name + ': ' + (e && e.message || e)); } }
const check = (ok, why) => { if (!ok) throw new Error(why); };
const press = (S, id) => { const r = S.press(id); check(!r.refused, id + ' was refused: ' + r.refused); return r; };

// ---- finding 8: a storm after the boat has docked must leave a working button, and the next boat must be able to come
group('F8 workshop: storm after docking leaves a Send the boat away button; units return to stock; the next boat docks', () => {
  const S = W.market; S.reset(); press(S, 'receive');
  for (let i = 0; i < 4; i++) press(S, 'sort');
  press(S, 'day'); press(S, 'arrive'); press(S, 'offer'); press(S, 'load');
  S.toggles.find((t) => t.id === 'storm').set(true);
  const dep = S.press('depart'); check(dep.refused && /will not sail/.test(dep.refused), 'in a storm the boat will not sail: ' + dep.refused);
  check(S.suggest() === 'away', 'the one clear next step is to send the boat away (got ' + S.suggest() + ')');
  check(S.buttons().some((b) => b.id === 'away'), 'there is a button for it');
  check(S.counts().aboard > 0, 'units are aboard');
  const r = press(S, 'away'); check(r.claim.ok && S.counts().aboard === 0 && S.counts().offered === 0 && S.counts().cash === 0, 'everything came back, nothing sold: ' + JSON.stringify(S.counts()));
  S.toggles.find((t) => t.id === 'storm').set(false);
  for (let i = 0; i < 3; i++) press(S, 'day');
  const a = S.press('arrive'); check(!a.refused, 'the next boat can dock: ' + a.refused);
  check(S.view().sale && S.view().sale.state === 'docked', 'a new boat is docked');
});

console.log((fails ? 'FAILED ' + fails + ' OF ' : 'ALL ') + (passes + fails) + ' GROUPS' + (fails ? '' : ' PASSED'));
process.exit(fails ? 1 : 0);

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

// ---- finding 11: text is 18 px or more, buttons 48 px or more, and no outside font or service
group('F11 workshop page: every font size is at least 18 px, buttons at least 48 px, no outside font, no outside link', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  const small = (html.match(/font-size:\s*\d+(\.\d+)?px/g) || []).filter((m) => parseFloat(m.split(':')[1]) < 18);
  check(small.length === 0, 'font sizes under 18 px: ' + small.join(', '));
  check(!/googleapis|gstatic|https?:\/\/(?!www\.w3\.org)/.test(html), 'the page loads nothing from outside');
  const mh = (html.match(/min-height:\s*(\d+)px/g) || []).map((m) => parseInt(m.split(':')[1], 10));
  check(/button\{[^}]*min-height:56px/.test(html) && mh.every((v) => v >= 48 || v === 84), 'buttons are at least 48 px tall');
  check(/font-family:[^;]*system-ui/.test(html) && !/Lexend/.test(html), 'a system font stack is used');
});
// ---- finding 9: the drone stage must not blame a battery abort that does not exist
group('F9 workshop drone stage: no text blames a battery abort', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'workshop.js'), 'utf8');
  check(!/weather or the battery said turn back/.test(src), 'the stage says why a drone turns back truthfully (weather only)');
});

console.log((fails ? 'FAILED ' + fails + ' OF ' : 'ALL ') + (passes + fails) + ' GROUPS' + (fails ? '' : ' PASSED'));
process.exit(fails ? 1 : 0);

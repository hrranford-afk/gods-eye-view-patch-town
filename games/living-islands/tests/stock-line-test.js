/* STOCK LINE TEST (pure node): stock_line.js, "where it went". Every cause gives one plain line built from the event; an unknown cause gives a visible "unaccounted" line and a warning.
   Run: node games/living-islands/tests/stock-line-test.js */
await import('../stock_line.js');
const SL = globalThis.LI_STOCKLINE;
let fails = 0, n = 0; const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const URGENT = /\b(no |not |cannot|can't|too dark|full|storm|rain|wind|fog|slow|already|nothing|short|need|stuck|aground|scrapes)/i;   /* the page's LEVEL_URGENT (gift_day.js): a ledger line must never look like a refusal */
const warns = [], warn = m => warns.push(m);
const L = (ev) => SL.lineFor(ev, { warn });
let l = L({ kind: 'planks', delta: 1, cause: 'robot_heap', who: 'robot r2' });
ok(l.text === '+1 plank: robot r2 stacked it on the plank heap' && l.known, 'the example line: ' + l.text);
l = L({ kind: 'planks', delta: -4, cause: 'build', where: 'the jetty deck' });
ok(l.text === '-4 planks: used on the jetty deck', 'the spend example: ' + l.text);
ok(L({ kind: 'planks', delta: 3, cause: 'robot_heap' }).text === '+3 planks: a robot stacked it on the plank heap', 'no robot named: "a robot", never empty');
ok(warns.length === 0, 'known causes raise no warning');
const per = { robot_heap: { who: 'robot r1' }, robot_trip: { who: 'robot r0' }, robot_lift: { who: 'robot r1', where: 'the jetty' }, robot_return: { who: 'robot r3' }, build: { where: 'the cistern' } };
const lines = {};
for (const c of SL.KNOWN) for (const k of SL.KINDS) for (const d of [1, -2, 5]) {
  const r = L(Object.assign({ kind: k, delta: d, cause: c }, per[c] || {})), sign = d > 0 ? '+' : '-';
  if (!(r.known && r.text.indexOf(sign + Math.abs(d) + ' ') === 0 && r.text.indexOf(': ') > 0 && !/unaccounted|undefined|null|NaN|\[object/.test(r.text) && r.text.length < 90 && r.delta === d && r.kind === k)) { ok(false, 'cause ' + c + ' ' + k + ' ' + d + ': ' + r.text); }
  lines[c] = r.text;
}
SL.KNOWN.forEach(c => ok(lines[c] && !/unaccounted/.test(lines[c]), 'cause ' + c + ': ' + lines[c]));
ok(SL.KNOWN.length >= 18, SL.KNOWN.length + ' causes, each gives a signed, plain, short line for all four kinds and for gains and spends');
ok(SL.KNOWN.every(c => !URGENT.test(lines[c])), 'no line looks like a refusal to the level-one toast (it is queued, never urgent)');
ok(warns.length === 0, 'still no warning from the known causes');
ok(L({ kind: 'rope', delta: 1, cause: 'hand_pile' }).text === '+1 rope: you gathered it by hand from the shore pile' && L({ kind: 'glass', delta: 2, cause: 'spares' }).text === '+2 glass: from the spares crate', 'rope and glass are not pluralised, the wording stays plain');
/* the unknown cause: visible, and loud in the console */
const w0 = warns.length; l = L({ kind: 'metal', delta: 2, cause: 'magic_fairy' });
ok(!l.known && l.text === '+2 metal: unaccounted (cause "magic_fairy")' && warns.length === w0 + 1 && /unaccounted/.test(warns[w0]), 'unknown cause: "' + l.text + '" and one warning');
l = L({ kind: 'metal', delta: -1 }); ok(!l.known && /^-1 metal: unaccounted \(cause not given\)$/.test(l.text) && warns.length === w0 + 2, 'no cause at all: "' + l.text + '" and a warning');
l = L({ kind: 'steel', delta: 1, cause: 'robot_heap' }); ok(!l.known && /unaccounted/.test(l.text) && warns.length === w0 + 3, 'an unknown kind is unaccounted, not dropped: "' + l.text + '"');
l = L({ kind: 'planks', delta: 0, cause: 'build' }); ok(!l.known && /unaccounted/.test(l.text) && warns.length === w0 + 4, 'a zero change is unaccounted (a note with no change is a bug), not silence');
l = L(null); ok(!l.known && /unaccounted/.test(l.text) && warns.length === w0 + 5, 'no event at all still gives a line');
{ const old = console.warn; let c = 0; console.warn = () => { c++; }; SL.lineFor({ kind: 'planks', delta: 1, cause: 'zzz' }); console.warn = old; ok(c === 1, 'by default the warning goes to console.warn'); }
/* collapse repeats within 2 s into one line */
let q = []; const ev = { kind: 'planks', delta: 1, cause: 'robot_heap', who: 'robot r2' };
q = SL.add(q, ev, 0); q = SL.add(q, ev, 500); q = SL.add(q, ev, 1900);
ok(q.length === 1 && q[0].ev.delta === 3 && SL.lineFor(q[0].ev, { warn }).text === '+3 planks: robot r2 stacked it on the plank heap', 'three stacks inside 2 s: one line "+3 planks: ..."');
q = SL.add(q, ev, 2500); ok(q.length === 2, 'a repeat after the window opens a new group');
q = SL.add(q, { kind: 'planks', delta: 1, cause: 'robot_heap', who: 'robot r1' }, 2600); ok(q.length === 3, 'another robot is another line');
q = SL.add(q, { kind: 'planks', delta: -1, cause: 'robot_heap', who: 'robot r2' }, 2600); ok(q.length === 4, 'a gain and a spend never merge');
const d1 = SL.due(q, 2100); ok(d1.ready.length === 1 && d1.ready[0].delta === 3 && d1.rest.length === 3, 'due(): only a group whose window has ended is told');
const before = JSON.stringify(q); SL.add(q, ev, 5000); SL.due(q, 9000); ok(JSON.stringify(q) === before, 'pure: the queue passed in is never changed');
const sum = SL.due(q, 99999).ready.reduce((a, e) => a + e.delta, 0); ok(sum === 3 + 1 + 1 - 1, 'the deltas of the lines add up to the deltas of the events (' + sum + ')');
/* one line for every kind from the same cause and place */
{ const sp = k => ({ kind: k, delta: { planks: 3, rope: 2, glass: 1, metal: 3 }[k], cause: 'spares' });
  ok(SL.KINDS.every(k => SL.groupKey(sp(k)) === SL.groupKey(sp('planks'))), 'the four spares events share one group key');
  const g = SL.groupLine({ deltas: { metal: 3, planks: 3, rope: 2, glass: 1 }, cause: 'spares' }, { warn });
  ok(g.known && g.text === '+3 planks, +2 rope, +1 glass, +3 metal: from the spares crate', 'one line lists every kind: ' + g.text);
  ok(SL.groupKey({ kind: 'planks', delta: 1, cause: 'robot_heap', who: 'robot r1' }) !== SL.groupKey({ kind: 'rope', delta: 1, cause: 'robot_heap', who: 'robot r1' }), 'a heap line names its heap, so each kind keeps its own line');
  ok(SL.groupKey({ kind: 'planks', delta: 1, cause: 'robot_trip', who: 'robot r1' }) !== SL.groupKey({ kind: 'planks', delta: 1, cause: 'robot_trip', who: 'robot r2' }) && SL.groupKey({ kind: 'planks', delta: 1, cause: 'build', where: 'a' }) !== SL.groupKey({ kind: 'planks', delta: 1, cause: 'build', where: 'b' }) && SL.groupKey({ kind: 'planks', delta: 1, cause: 'build' }) !== SL.groupKey({ kind: 'planks', delta: -1, cause: 'build' }), 'another robot, another place, or a gain against a spend is another line');
  const one = SL.groupLine({ deltas: { planks: 1 }, cause: 'robot_heap', who: 'robot r2' }, { warn }); ok(one.text === SL.lineFor({ kind: 'planks', delta: 1, cause: 'robot_heap', who: 'robot r2' }, { warn }).text, 'a one-kind group reads exactly as the single line');
  const w1 = warns.length, u = SL.groupLine({ deltas: { metal: 1, rope: 2 }, cause: 'mystery' }, { warn }); ok(!u.known && /^\+2 rope, \+1 metal: unaccounted/.test(u.text) && warns.length === w1 + 1, 'an unknown cause in a group is still unaccounted and warns once: ' + u.text);
  const e0 = SL.groupLine({ deltas: {}, cause: 'spares' }, { warn }); ok(!e0.known && /unaccounted/.test(e0.text), 'an empty group is unaccounted, not silence');
  const parsed = {}; g.text.split(': ')[0].split(', ').forEach(t => { const m = /^([+-]\d+) (\w+)$/.exec(t); parsed[m[2] === 'plank' ? 'planks' : m[2]] = +m[1]; }); ok(SL.KINDS.every(k => parsed[k] === g.deltas[k]), 'the numbers in the text are the deltas, kind by kind'); }
console.log('\n' + (n - fails) + '/' + n + ' passed'); process.exit(fails ? 1 : 0);

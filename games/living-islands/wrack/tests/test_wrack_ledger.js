// Locked test for PART 2 (wrack_ledger.js). Do not edit.
const L = require('../wrack_ledger.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
function throws(fn) { try { fn(); } catch (e) { return true; } return false; }
const J = (o) => JSON.stringify(o);
const cp = (o) => JSON.parse(JSON.stringify(o));
const ids = (a) => a.map((i) => i.id).join(',');
const mk = (id, o) => Object.assign({ id, kind: 'plank', source: 'boathouse', mark: 'faded blue paint', nailPattern: 'N7', weight: 2, x: 10, z: 5, special: false, clue: false }, o || {});
const PL = ['beach', 'adrift', 'sunk', 'pockets', 'used'];
const allIds = (g) => [].concat(g.onBeach(), g.adrift(), g.sunk(), g.pockets(), g.used()).map((i) => i.id).sort();
function same(a, b) { return J(a) === J(b); }
// state of a ledger as plain data, used to prove a failed call changed nothing
const state = (g) => J(g.snapshot());

check(L && typeof L.createLedger === 'function' && typeof L.restoreLedger === 'function', 'createLedger and restoreLedger must be exported');
check(same(L.PLACES, ['beach', 'adrift', 'sunk', 'pockets', 'used']), 'PLACES must be beach, adrift, sunk, pockets, used');
check(L.HEAVY_MIN === 4, 'HEAVY_MIN must be 4');
check(same(L.RECOVERY_TOOLS_TODAY, []), 'RECOVERY_TOOLS_TODAY must be empty: nothing recovers a sunk piece today');
check(same(L.LOG_TYPES, ['add', 'pickUp', 'use', 'adrift', 'land', 'sink', 'move', 'recover']), 'LOG_TYPES must be add, pickUp, use, adrift, land, sink, move, recover');

const g = L.createLedger();
check(same(g.counts(), { beach: 0, adrift: 0, sunk: 0, pockets: 0, used: 0, total: 0 }) && J(Object.keys(g.counts())) === J(['beach', 'adrift', 'sunk', 'pockets', 'used', 'total']), 'a new ledger must have counts beach, adrift, sunk, pockets, used, total, all 0, in that key order');
g.add(mk('b')); g.add(mk('a')); g.add(mk('c')); g.add(mk('d', { kind: 'float', source: 'barge', nailPattern: null, weight: 1 }));
check(ids(g.onBeach()) === 'a,b,c,d', 'onBeach must be sorted by id, not by the order added');
check(g.onBeach().every((i) => i.place === 'beach') && g.where('a') === 'beach' && g.where('zz') === null, 'every piece must say which place it is in, and where() must say so (null for an unknown id)');
check(J(Object.keys(g.onBeach()[0])) === J(['id', 'kind', 'source', 'place', 'mark', 'nailPattern', 'weight', 'x', 'z', 'special', 'clue']), 'a piece must hold its fields in the order id, kind, source, place, mark, nailPattern, weight, x, z, special, clue');
check(throws(() => g.add(mk('a'))), 'adding an id that already exists must throw');
// every field is required and checked
const noKey = (k) => { const m = mk('n1'); delete m[k]; return m; };
for (const k of ['id', 'kind', 'source', 'mark', 'nailPattern', 'weight', 'x', 'z', 'special', 'clue']) check(throws(() => g.add(noKey(k))), 'adding a piece with the field ' + k + ' missing must throw');
check(throws(() => g.add(null)) && throws(() => g.add('a')) && throws(() => g.add([])), 'adding something that is not an object must throw');
check(throws(() => g.add(mk('n2', { colour: 'red' }))), 'adding a piece with an unknown extra field must throw');
check(throws(() => g.add(mk('n3', { kind: 'brick' }))) && throws(() => g.add(mk('n3', { source: 'wreck' }))), 'adding a piece with an unknown kind or source must throw');
check(throws(() => g.add(mk('n3', { source: undefined }))), 'adding a piece with no source must throw');
check(throws(() => g.add(mk('bad id'))) && throws(() => g.add(mk(''))) && throws(() => g.add(mk(7))), 'adding a piece with a bad id must throw');
check(throws(() => g.add(mk('n4', { weight: 0 }))) && throws(() => g.add(mk('n4', { weight: 6 }))) && throws(() => g.add(mk('n4', { weight: 2.5 }))) && throws(() => g.add(mk('n4', { weight: '2' }))), 'weight must be a whole number 1 to 5');
check(g.add(mk('w1', { weight: 1 })) === undefined && g.add(mk('w5', { weight: 5 })) === undefined, 'weights 1 and 5 must be allowed');
check(throws(() => g.add(mk('n5', { x: 60 }))) && throws(() => g.add(mk('n5', { x: -0.1 }))) && throws(() => g.add(mk('n5', { z: 20 }))) && throws(() => g.add(mk('n5', { z: -1 }))) && throws(() => g.add(mk('n5', { x: NaN }))) && throws(() => g.add(mk('n5', { z: Infinity }))) && throws(() => g.add(mk('n5', { x: '3' }))), 'x must be 0 up to 60 and z 0 up to 20, real numbers');
check(g.add(mk('x0', { x: 0, z: 0 })) === undefined && g.add(mk('x1', { x: 59.999, z: 19.999 })) === undefined, 'x 0 and z 0, and just below the edges, must be allowed');
check(throws(() => g.add(mk('n6', { nailPattern: 'n7' }))) && throws(() => g.add(mk('n6', { nailPattern: 7 }))) && throws(() => g.add(mk('n6', { nailPattern: 'N' }))) && throws(() => g.add(mk('n6', { nailPattern: undefined }))), 'nailPattern must be null or N then digits');
check(g.add(mk('np', { nailPattern: 'N12' })) === undefined, 'nailPattern N12 must be allowed');
for (const bad of ['', 'painted 7', 'a stamped crest', 'it reads home', 'the letters', 'a name', 'a word', 'a sign', 'a label', 'a brand', 'written', 'text', 'inscription', 'a logo', 'printed', 'carved', 'initials', 'a number']) check(throws(() => g.add(mk('lt', { mark: bad }))), 'a mark with lettering or digits must be refused: "' + bad + '"');
check(throws(() => g.add(mk('lt', { mark: 5 }))) && throws(() => g.add(mk('lt', { mark: null }))), 'a mark must be a string');
check(g.add(mk('mk', { mark: 'a signal red band' })) === undefined, 'a plain mark that merely contains letters of a banned word must be allowed');
check(throws(() => g.add(mk('s1', { special: 'yes' }))) && throws(() => g.add(mk('s1', { clue: 1 }))), 'special and clue must be true or false');
const before0 = state(g);
check(throws(() => g.add(mk('pk', { place: 'pockets' }))) && throws(() => g.add(mk('pk', { place: 'used' }))) && throws(() => g.add(mk('pk', { place: 'attic' }))), 'a new piece may start only on the beach, adrift or sunk');
check(state(g) === before0, 'failed adds must change nothing');
const adm = mk('ad', { kind: 'float', source: 'barge', nailPattern: null, weight: 3, place: 'adrift' });
g.add(adm); g.add(mk('sk', { kind: 'metal', weight: 5, nailPattern: null, place: 'sunk' }));
check(g.where('ad') === 'adrift' && g.where('sk') === 'sunk' && g.item('ad').place === 'adrift', 'a piece added with place adrift or sunk must start there');
check(throws(() => g.add(mk('hv', { weight: 4, place: 'adrift' }))) && throws(() => g.add(mk('hv', { weight: 5, place: 'adrift' }))), 'a heavy piece (weight 4 or 5) must never be added adrift');
check(g.add(mk('hs', { weight: 5, place: 'sunk' })) === undefined && g.add(mk('hb', { weight: 4 })) === undefined, 'a heavy piece may be sunk or lie on the beach');
check(g.item('hv') === null && g.item('ad').id === 'ad', 'item() must give a copy of one piece, or null');

// no aliasing
const listed = g.onBeach(); listed[0].x = 33;
check(g.onBeach()[0].x === 10, 'changing a returned piece must not change the ledger');
const orig = mk('e'); g.add(orig); orig.x = 44; orig.mark = 'changed';
check(g.item('e').x === 10 && g.item('e').mark === 'faded blue paint', 'changing the piece you added must not change the ledger');
const itc = g.item('e'); itc.weight = 5;
check(g.item('e').weight === 2, 'changing an item() result must not change the ledger');

// moves
const got = g.pickUp('a');
check(got.id === 'a' && got.kind === 'plank' && got.place === 'pockets', 'pickUp must return the piece, now in the pockets');
got.mark = 'changed'; got.x = 1;
check(g.item('a').mark === 'faded blue paint' && g.item('a').x === 10, 'changing the piece pickUp returned must not change the ledger');
check(ids(g.pockets()) === 'a' && g.where('a') === 'pockets' && g.onBeach().every((i) => i.id !== 'a'), 'pickUp must move the id from the beach to the pockets');
check(throws(() => g.pickUp('a')) && throws(() => g.pickUp('nope')) && throws(() => g.pickUp(5)) && throws(() => g.pickUp('ad')) && throws(() => g.pickUp('sk')), 'pickUp must throw for an id in the pockets, unknown, not a string, adrift or sunk');
g.use('a');
check(ids(g.used()) === 'a' && g.pockets().length === 0 && g.where('a') === 'used', 'use must move the id from the pockets to used');
check(throws(() => g.use('a')) && throws(() => g.use('b')) && throws(() => g.use('ad')) && throws(() => g.use('sk')) && throws(() => g.use('nope')), 'use must throw for an id that is not in the pockets');
check(throws(() => g.add(mk('a'))), 'a used id can never be added again');
g.setAdrift('d');
check(g.where('d') === 'adrift' && g.adrift().map((i) => i.id).join() === 'ad,d' && g.onBeach().every((i) => i.id !== 'd'), 'setAdrift must move the id from the beach to adrift');
check(throws(() => g.setAdrift('a')) && throws(() => g.setAdrift('d')) && throws(() => g.setAdrift('sk')) && throws(() => g.setAdrift('nope')), 'setAdrift must throw for an id that is not on the beach');
check(throws(() => g.setAdrift('hb')) && g.where('hb') === 'beach', 'setAdrift must throw for a heavy piece (weight 4 or 5) and leave it on the beach');
g.add(mk('w3', { weight: 3 }));
check(g.setAdrift('w3') === undefined && g.where('w3') === 'adrift', 'a piece of weight 3 may go adrift');
g.landAdrift('d', 11, 2);
const dd = g.item('d');
check(dd.place === 'beach' && dd.x === 11 && dd.z === 2 && g.where('d') === 'beach', 'landAdrift must put the piece back on the beach at the new x and z');
check(throws(() => g.landAdrift('d', 1, 1)) && throws(() => g.landAdrift('b', 1, 1)) && throws(() => g.landAdrift('sk', 1, 1)), 'landAdrift must throw for an id that is not adrift');
const b1 = state(g);
check(throws(() => g.landAdrift('ad', 60, 1)) && throws(() => g.landAdrift('ad', 1, 20)) && throws(() => g.landAdrift('ad', -1, 1)) && throws(() => g.landAdrift('ad', NaN, 1)) && throws(() => g.landAdrift('ad', 1, undefined)), 'landAdrift must throw for a position outside x 0 to 60 and z 0 to 20');
check(state(g) === b1 && g.where('ad') === 'adrift', 'a refused landAdrift must leave the piece adrift and change nothing');
g.moveOnBeach('b', 7, 8);
check(g.item('b').x === 7 && g.item('b').z === 8 && g.where('b') === 'beach', 'moveOnBeach must change the position');
check(throws(() => g.moveOnBeach('a', 1, 1)) && throws(() => g.moveOnBeach('ad', 1, 1)) && throws(() => g.moveOnBeach('sk', 1, 1)) && throws(() => g.moveOnBeach('nope', 1, 1)), 'moveOnBeach must throw for a piece that is not on the beach');
check(throws(() => g.moveOnBeach('b', 60, 1)) && throws(() => g.moveOnBeach('b', 1, 20)) && throws(() => g.moveOnBeach('b', 'x', 1)) && g.item('b').x === 7, 'moveOnBeach must throw for a position outside the beach and change nothing');
g.moveOnBeach('b', 0, 0); check(g.item('b').x === 0, 'moveOnBeach to 0, 0 must be allowed');

// sinking
g.sink('c');
check(g.where('c') === 'sunk' && ids(g.sunk()) === 'c,hs,sk', 'sink must move a piece from the beach to sunk');
g.sink('ad');
check(g.where('ad') === 'sunk', 'sink must also work for a piece that is adrift');
check(throws(() => g.sink('c')) && throws(() => g.sink('a')) && throws(() => g.sink('nope')) && throws(() => g.sink(1)), 'sink must throw for a piece that is sunk, used or unknown');
g.pickUp('e'); check(throws(() => g.sink('e')), 'sink must throw for a piece in the pockets');
check(throws(() => g.pickUp('c')) && throws(() => g.setAdrift('c')) && throws(() => g.moveOnBeach('c', 1, 1)) && throws(() => g.landAdrift('c', 1, 1)), 'a sunk piece must not be picked up, set adrift, moved or landed');

// recover: refused unless a witness says a suitable tool is fitted; nothing recovers today
const st = state(g);
for (const w of [undefined, null, {}, { fitted: true }, { tool: 'grapple' }, { tool: 'grapple', fitted: false }, { tool: 'grapple', fitted: 'yes' }, { tool: 'grapple', fitted: true }, { tool: 'magnet', fitted: true }, { tool: 5, fitted: true }, 'grapple', [], true]) {
  check(throws(() => g.recover('c', w)), 'recover must be refused today for the witness ' + J(w));
}
check(throws(() => g.recover('b', { tool: 'grapple', fitted: true })) && throws(() => g.recover('nope', { tool: 'grapple', fitted: true })), 'recover must throw for a piece that is not sunk');
check(state(g) === st && g.where('c') === 'sunk', 'a refused recover must change nothing and write nothing in the log');
// a future ledger told about a recovery tool lets a fitted tool recover a sunk piece (the path is ready, nothing uses it today)
const fut = L.createLedger({ recoveryTools: ['grapple'] });
fut.add(mk('s9', { place: 'sunk', weight: 5, nailPattern: null }));
check(throws(() => fut.recover('s9', { tool: 'grapple', fitted: false })) && throws(() => fut.recover('s9', { tool: 'magnet', fitted: true })) && throws(() => fut.recover('s9')) && fut.where('s9') === 'sunk', 'even a ledger that knows a tool must refuse a witness that does not say it is fitted, or names another tool');
fut.recover('s9', { tool: 'grapple', fitted: true });
check(fut.where('s9') === 'beach' && fut.log()[fut.log().length - 1].type === 'recover', 'a fitted, suitable tool must bring a sunk piece back to the beach and log recover');
fut.add(mk('s7', { weight: 3 })); fut.add(mk('s6', { weight: 3, place: 'adrift' }));
check(throws(() => fut.recover('s7', { tool: 'grapple', fitted: true })) && throws(() => fut.recover('s6', { tool: 'grapple', fitted: true })) && fut.where('s7') === 'beach' && fut.where('s6') === 'adrift', 'recover must throw for a piece that is not sunk, even with a fitted tool')
check(fut.log().filter((e) => e.type === 'recover').length === 1 && fut.item('s9').place === 'beach', 'recover must be logged once');
check(L.createLedger({}).counts().total === 0 && throws(() => { const q = L.createLedger(); q.add(mk('s8', { place: 'sunk' })); q.recover('s8', { tool: 'grapple', fitted: true }); }), 'the default ledger must know no recovery tool');

// counts
const c = g.counts();
check(J(c) === J({ beach: g.onBeach().length, adrift: g.adrift().length, sunk: g.sunk().length, pockets: g.pockets().length, used: g.used().length, total: g.onBeach().length + g.adrift().length + g.sunk().length + g.pockets().length + g.used().length }), 'counts must add up, got ' + J(c));
check(c.sunk === 4 && c.used === 1 && c.pockets === 1 && c.adrift === 1 && c.beach === 9 && c.total === 16, 'counts are beach 9, adrift 1, sunk 4, pockets 1, used 1, total 16, got ' + J(c));
const idl = allIds(g);
check(new Set(idl).size === idl.length && idl.length === c.total, 'every id must be in exactly one place');

// meta
g.setMeta({ storms: [3, 4] });
const m = g.getMeta(); m.storms.push(99);
check(J(g.getMeta()) === '{"storms":[3,4]}', 'getMeta must give a copy');
const mi = { k: [1] }; g.setMeta(mi); mi.k.push(2);
check(J(g.getMeta()) === '{"k":[1]}', 'setMeta must keep its own copy');
check(throws(() => g.setMeta(null)) && throws(() => g.setMeta([1])) && throws(() => g.setMeta('x')) && J(g.getMeta()) === '{"k":[1]}', 'setMeta must throw for something that is not an object, and change nothing');
g.setMeta({ storms: [3, 4] });

// snapshot and restore
const snap = g.snapshot();
check(snap.version === 2 && J(Object.keys(snap)) === J(['version', 'beach', 'adrift', 'sunk', 'pockets', 'used', 'meta', 'log']), 'a snapshot must have version 2 and the keys version, beach, adrift, sunk, pockets, used, meta, log in that order');
check(J(snap) === J(JSON.parse(J(snap))), 'a snapshot must be plain data that survives JSON');
check(snap.beach.every((i) => i.place === 'beach') && snap.sunk.every((i) => i.place === 'sunk') && snap.used.every((i) => i.place === 'used'), 'pieces in a snapshot must say the place they are listed in');
check(J(snap.meta) === '{"storms":[3,4]}', 'a snapshot must include the meta data');
const before = J(snap);
snap.beach.length = 0; snap.meta.storms = []; snap.log.length = 0;
check(J(g.snapshot()) === before, 'changing a snapshot must not change the ledger');
const g2 = L.restoreLedger(JSON.parse(before));
check(J(g2.snapshot()) === before, 'restoring a snapshot must give an identical ledger');
check(g2.where('a') === 'used' && g2.where('c') === 'sunk' && g2.where('e') === 'pockets' && g2.where('ad') === 'sunk', 'every piece must be in the same place after a reload');
check(throws(() => g2.pickUp('a')) && throws(() => g2.pickUp('c')), 'a used or sunk piece must stay gone after reloading');
check(J(g2.getMeta()) === '{"storms":[3,4]}', 'meta must survive save and reload');
check(J(g2.counts()) === J(g.counts()), 'counts must survive save and reload');
g2.add(mk('after'));
check(g.where('after') === null, 'a restored ledger must not share data with the one it came from');

// the log: every change is written down, in order, with no gaps
const lg = L.createLedger();
check(Array.isArray(lg.log()) && lg.log().length === 0, 'a new ledger must have an empty log');
lg.add(mk('x')); lg.add(mk('y', { kind: 'float', weight: 1 })); lg.add(mk('z', { place: 'sunk', weight: 5 })); lg.pickUp('x'); lg.use('x'); lg.setAdrift('y'); lg.landAdrift('y', 3, 3); lg.moveOnBeach('y', 4, 4); lg.setAdrift('y'); lg.sink('y');
check(J(lg.log()) === J([{ n: 1, type: 'add', id: 'x' }, { n: 2, type: 'add', id: 'y' }, { n: 3, type: 'add', id: 'z' }, { n: 4, type: 'pickUp', id: 'x' }, { n: 5, type: 'use', id: 'x' }, { n: 6, type: 'adrift', id: 'y' }, { n: 7, type: 'land', id: 'y' }, { n: 8, type: 'move', id: 'y' }, { n: 9, type: 'adrift', id: 'y' }, { n: 10, type: 'sink', id: 'y' }]), 'the log must list add, pickUp, use, adrift, land, move and sink events numbered from 1 with the id, in key order n, type, id, got ' + J(lg.log()));
const failures = [() => lg.pickUp('nope'), () => lg.add(mk('y')), () => lg.add({ id: 'q' }), () => lg.sink('y'), () => lg.setAdrift('x'), () => lg.recover('y', { tool: 'grapple', fitted: true }), () => lg.recover('z', {}), () => lg.moveOnBeach('x', 1, 1), () => lg.landAdrift('x', 1, 1), () => lg.use('y'), () => lg.setMeta(5)];
const lsnapBefore = J(lg.snapshot());
failures.forEach((f, i) => { check(throws(f), 'failing call number ' + i + ' must throw'); });
check(lg.log().length === 10 && J(lg.snapshot()) === lsnapBefore, 'a call that throws must not write anything in the log or change anything');
const lcopy = lg.log(); lcopy[0].id = 'zzz'; lcopy.length = 0;
check(lg.log().length === 10 && lg.log()[0].id === 'x', 'changing a returned log must not change the ledger');
const lsnap = JSON.parse(J(lg.snapshot()));
check(Array.isArray(lsnap.log) && lsnap.log.length === 10, 'a snapshot must include the log');
const lg2 = L.restoreLedger(lsnap);
check(J(lg2.log()) === J(lg.log()), 'a restored ledger must have the same log');
lg2.add(mk('zz1'));
check(lg2.log().length === 11 && lg2.log()[10].n === 11 && lg2.log()[10].type === 'add' && lg2.log()[10].id === 'zz1', 'after a restore the log must carry on numbering where it stopped');
check(lg.log().length === 10, 'the restored ledger must not write into the one it came from');

// insertion order must not matter
const x1 = L.createLedger(), x2 = L.createLedger();
['q', 'w', 'e'].forEach((i) => x1.add(mk(i)));
['e', 'q', 'w'].forEach((i) => x2.add(mk(i)));
const noLog = (sn) => J({ beach: sn.beach, adrift: sn.adrift, sunk: sn.sunk, pockets: sn.pockets, used: sn.used, meta: sn.meta });
check(noLog(x1.snapshot()) === noLog(x2.snapshot()), 'the item lists in a snapshot must be identical whatever order pieces were added in (only the log may differ)');
check(J(x1.onBeach().map((i) => i.id)) === J(['e', 'q', 'w']), 'lists must be sorted by id with the plain < comparison');
const sx = L.createLedger(); ['b', 'B', 'a', 'A', 'a1', 'a-1', 'a_1', 'a10', 'a2'].forEach((i) => sx.add(mk(i)));
check(ids(sx.onBeach()) === 'A,B,a,a-1,a1,a10,a2,a_1,b', 'lists must be sorted by id with the plain < comparison (capitals first), got ' + ids(sx.onBeach()));

// corrupt snapshots are refused
const good = JSON.parse(before);
const mut = (fn) => { const s = JSON.parse(before); fn(s); return s; };
check(throws(() => L.restoreLedger(mut((s) => { s.pockets.push(Object.assign(cp(s.beach[0]), { place: 'pockets' })); }))), 'restoreLedger must throw when one id is in two places');
check(throws(() => L.restoreLedger(mut((s) => { s.beach.push(cp(s.beach[0])); }))), 'restoreLedger must throw when one id is listed twice in one place');
check(throws(() => L.restoreLedger(mut((s) => { delete s.sunk; }))) && throws(() => L.restoreLedger(mut((s) => { s.used = {}; }))), 'restoreLedger must throw when a place is missing or not a list');
check(throws(() => L.restoreLedger(mut((s) => { s.attic = []; }))), 'restoreLedger must throw for an unknown place');
check(throws(() => L.restoreLedger(mut((s) => { s.beach[0].place = 'attic'; }))) && throws(() => L.restoreLedger(mut((s) => { s.beach[0].place = 'sunk'; }))) && throws(() => L.restoreLedger(mut((s) => { delete s.beach[0].place; }))), 'restoreLedger must throw when a piece names an unknown place, a different place, or none');
check(throws(() => L.restoreLedger(mut((s) => { delete s.beach[0].source; }))) && throws(() => L.restoreLedger(mut((s) => { s.beach[0].source = 'wreck'; }))), 'restoreLedger must throw when a piece has no source or an unknown one');
check(throws(() => L.restoreLedger(mut((s) => { s.beach[0].mark = 'painted 7'; }))) && throws(() => L.restoreLedger(mut((s) => { s.beach[0].weight = 9; }))) && throws(() => L.restoreLedger(mut((s) => { s.beach[0].x = 80; }))) && throws(() => L.restoreLedger(mut((s) => { s.beach[0].extra = 1; }))), 'restoreLedger must throw for a piece with lettering, a bad weight, a bad position or an extra field');
check(throws(() => L.restoreLedger(mut((s) => { s.adrift[0].weight = 5; }))), 'restoreLedger must throw for a heavy piece listed as adrift');
check(throws(() => L.restoreLedger(mut((s) => { s.version = 1; }))) && throws(() => L.restoreLedger(mut((s) => { delete s.version; }))), 'restoreLedger must throw for a wrong or missing version');
check(throws(() => L.restoreLedger(mut((s) => { delete s.meta; }))) && throws(() => L.restoreLedger(mut((s) => { s.meta = [1]; }))) && throws(() => L.restoreLedger(mut((s) => { s.meta = null; }))), 'restoreLedger must throw when meta is missing or not an object');
check(throws(() => L.restoreLedger(mut((s) => { delete s.log; }))) && throws(() => L.restoreLedger(mut((s) => { s.log = {}; }))), 'restoreLedger must throw when the log is missing or not a list');
check(throws(() => L.restoreLedger(mut((s) => { s.log[3].n = 9; }))) && throws(() => L.restoreLedger(mut((s) => { s.log[0].n = 0; }))) && throws(() => L.restoreLedger(mut((s) => { s.log.splice(2, 1); }))), 'restoreLedger must throw when the log numbers are not 1, 2, 3 with no gaps');
const nonAdd = (s) => s.log.findIndex((e) => e.type !== 'add');
check(throws(() => L.restoreLedger(mut((s) => { s.log[nonAdd(s)].type = 'teleport'; }))) && throws(() => L.restoreLedger(mut((s) => { s.log[nonAdd(s)].id = 5; }))) && throws(() => L.restoreLedger(mut((s) => { s.log[3] = null; }))), 'restoreLedger must throw for a log event with an unknown type, a bad id, or nothing');
check(throws(() => L.restoreLedger(mut((s) => { s.log[nonAdd(s)].id = 'ghost'; }))), 'restoreLedger must throw for a log event that names a piece never added');
check(throws(() => L.restoreLedger(mut((s) => { s.log.find((e) => e.type === 'add' && e.id === 'x0').id = 'phantom'; }))), 'restoreLedger must throw when a piece has no add event, even if the log has as many adds as there are pieces');
check(throws(() => L.restoreLedger(mut((s) => { s.log.push({ n: s.log.length + 1, type: 'add', id: s.log[0].id }); }))), 'restoreLedger must throw when a piece is added twice in the log');
check(throws(() => L.restoreLedger(mut((s) => { s.log = s.log.filter((e) => e.type !== 'add' || e.id !== 'b').map((e, i) => Object.assign(e, { n: i + 1 })).filter((e) => e.id !== 'b'); }))), 'restoreLedger must throw when a piece has no add event in the log');
check(throws(() => L.restoreLedger(mut((s) => { s.log.push({ n: s.log.length + 1, type: 'add', id: 'phantom' }); }))), 'restoreLedger must throw when the log adds a piece the lists do not hold');
check(throws(() => L.restoreLedger(null)) && throws(() => L.restoreLedger(undefined)) && throws(() => L.restoreLedger([])) && throws(() => L.restoreLedger('x')) && throws(() => L.restoreLedger({ beach: [] })), 'restoreLedger must throw for null, a list, a string or a snapshot with places missing');
const fresh = J(L.createLedger().snapshot());
check(J(L.restoreLedger(JSON.parse(fresh)).snapshot()) === fresh, 'an empty ledger must save and reload');
check(good.version === 2, 'good snapshot sanity');
console.log('PASS: wrack ledger keeps every piece in exactly one place, and survives save and reload');

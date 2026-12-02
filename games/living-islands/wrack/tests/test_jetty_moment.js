// Locked test for PART 3 (jetty_moment.js). Do not edit.
const H = require('../story_haul.js');
const L = require('../wrack_ledger.js');
const M = require('../jetty_moment.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
function throws(fn) { try { fn(); } catch (e) { return true; } return false; }
const J = (o) => JSON.stringify(o);
const EV = 'a1_jetty_bones';

check(M && typeof M.onInstall === 'function' && typeof M.hasFired === 'function' && typeof M.canRepair === 'function', 'onInstall, hasFired and canRepair must be exported');
check(M.EVENT_ID === EV, 'EVENT_ID must be a1_jetty_bones');

// a ledger holding the real haul of seed 7
function world(seed) { const g = L.createLedger(); H.planHaul(seed || 7).forEach((i) => g.add(i)); return g; }
const planks = (g) => g.onBeach().filter((i) => i.kind === 'plank' && i.source === 'boathouse');
const socketFor = (g) => ({ build: 'jetty', nailPattern: planks(g)[0].nailPattern });
// carry a piece to the jetty: pick it up, use it, then tell the moment
function fit(g, id, socket) { g.pickUp(id); g.use(id); return M.onInstall(g, id, socket); }

const g = world(7);
const sock = socketFor(g);
check(/^N[0-9]+$/.test(sock.nailPattern), 'the haul must give the boathouse planks a pattern the socket can carry');
const pierPlank = g.onBeach().find((i) => i.source === 'pier_line' && i.kind === 'plank');
const tin = g.onBeach().find((i) => i.kind === 'tin');
const rope = g.onBeach().find((i) => i.kind === 'rope');
check(pierPlank && pierPlank.nailPattern === null && tin && rope, 'the haul must hold a pier plank, a tin lid and rope ashore');

// never fires for the wrong piece
check(!M.hasFired(g), 'nothing has fired at the start');
check(fit(g, pierPlank.id, sock) === null && fit(g, tin.id, sock) === null && fit(g, rope.id, sock) === null, 'a plank from the pier line, a tin lid and rope must never fire the moment');
check(!M.hasFired(g) && J(g.getMeta()) === '{}', 'a piece that does not match must leave the meta untouched');
// forged pieces with a matching pattern but the wrong source or kind
const f = L.createLedger();
const forge = (id, o) => f.add(Object.assign({ id, kind: 'plank', source: 'boathouse', place: 'beach', mark: 'faded blue paint', nailPattern: 'N3', weight: 2, x: 5, z: 5, special: false, clue: false }, o));
forge('pier3', { source: 'pier_line' }); forge('barge3', { source: 'barge', kind: 'float', weight: 1 }); forge('tin3', { kind: 'tin', weight: 1 }); forge('other', { nailPattern: 'N4' }); forge('nopat', { nailPattern: null }); forge('good', {}); forge('good2', {});
const s3 = { build: 'jetty', nailPattern: 'N3' };
check(fit(f, 'pier3', s3) === null, 'a plank from the pier line must never fire, even with a matching pattern');
check(fit(f, 'barge3', s3) === null && fit(f, 'tin3', s3) === null, 'a piece that is not a plank must never fire, even with a matching pattern');
check(fit(f, 'other', s3) === null, 'a boathouse plank with a different pattern must not fire');
check(fit(f, 'nopat', s3) === null, 'a boathouse plank with no pattern must not fire');
forge('nopat2', { nailPattern: null }); f.pickUp('nopat2'); f.use('nopat2');
check(M.onInstall(f, 'nopat2', { build: 'jetty', nailPattern: null }) === null && !M.hasFired(f), 'a plank with no pattern must not fire for a socket with no pattern either');
check(!M.hasFired(f), 'none of those may count as fired');
check(fit(f, 'good', { build: 'cistern', nailPattern: 'N3' }) === null && !M.hasFired(f), 'a matching plank fitted to another build must not fire');
forge('hidep', {}); check(fit(f, 'hidep', { build: 'hide', nailPattern: 'N3' }) === null && !M.hasFired(f), 'a matching plank fitted to the hide must not fire');
f.setMeta({ story: { fired: [], keep: 'x' } });
f.pickUp('good2'); f.use('good2');
check(M.onInstall(f, 'good2', { build: 'jetty', nailPattern: null }) === null && !M.hasFired(f), 'a socket with no nail pattern must not fire');
// the moment
check(M.onInstall(f, 'good2', s3) === EV, 'the first matching boathouse plank in the jetty must name the story event a1_jetty_bones');
check(M.hasFired(f) && M.hasFired(f) === true, 'hasFired must say so afterwards');
check(f.getMeta().story.keep === 'x', 'other things already in the story meta must survive the moment');
check(M.onInstall(f, 'good2', s3) === null, 'asking again for the same piece must return null (exactly once)');
check(M.onInstall(f, 'good', s3) === null, 'a second matching plank must not fire again');

// real haul, the full jetty repair: four boathouse planks, the first one makes the moment, once
const rp = planks(g).slice(0, 4).map((i) => i.id);
g.pickUp(rp[0]); g.use(rp[0]);
check(M.onInstall(g, rp[0], sock) === EV, 'the real jetty repair must fire the moment on the first boathouse plank');
const logLen = g.log().length;
for (const id of rp.slice(1)) { g.pickUp(id); g.use(id); check(M.onInstall(g, id, sock) === null, 'later boathouse planks must not fire again'); }
check(g.log().length === logLen + 6, 'onInstall itself must write nothing in the ledger log (only pickUp and use do)');
check(M.hasFired(g), 'hasFired must stay true');

// survives save and restore, through the ledger meta
const g1 = world(7);
const idsB = planks(g1).slice(0, 3).map((i) => i.id);
g1.pickUp(idsB[0]); g1.use(idsB[0]);
let r = L.restoreLedger(JSON.parse(J(g1.snapshot())));
check(!M.hasFired(r), 'a save before the moment must not say it fired');
check(M.onInstall(r, idsB[0], socketFor(r)) === EV, 'the moment must fire after a save and restore that came before it');
const saved = J(r.snapshot());
const r2 = L.restoreLedger(JSON.parse(saved));
check(M.hasFired(r2), 'a save after the moment must remember that it fired');
r2.pickUp(idsB[1]); r2.use(idsB[1]);
check(M.onInstall(r2, idsB[1], socketFor(r2)) === null, 'after save and restore the moment must not fire a second time');
check(M.onInstall(r2, idsB[0], socketFor(r2)) === null, 'after save and restore the same piece must not fire a second time');
check(J(r2.getMeta().story.fired) === J([EV]), 'the meta must list the event exactly once');
const r3 = L.restoreLedger(JSON.parse(J(r2.snapshot())));
r3.pickUp(idsB[2]); r3.use(idsB[2]);
check(M.onInstall(r3, idsB[2], socketFor(r3)) === null && J(r3.getMeta().story.fired) === J([EV]), 'two saves later the moment must still be spent');

// other meta survives, and a non-matching call keeps meta as it was
const km = world(9); km.setMeta({ storms: [2], note: { a: 1 } });
const kp = planks(km); km.pickUp(kp[0].id); km.use(kp[0].id);
check(M.onInstall(km, kp[0].id, { build: 'jetty', nailPattern: kp[0].nailPattern }) === EV, 'the moment must fire in another seed too');
const kmeta = km.getMeta();
check(J(kmeta.storms) === '[2]' && J(kmeta.note) === '{"a":1}' && kmeta.story && J(kmeta.story.fired) === J([EV]), 'other meta must survive the moment');
check(kmeta.story.jettyBones && kmeta.story.jettyBones.item === kp[0].id && kmeta.story.jettyBones.pattern === kp[0].nailPattern, 'the meta must record which piece made the moment and which pattern');
const kn = world(9); kn.setMeta({ storms: [2] });
const pp = kn.onBeach().find((i) => i.source === 'pier_line' && i.kind === 'plank'); kn.pickUp(pp.id); kn.use(pp.id);
M.onInstall(kn, pp.id, { build: 'jetty', nailPattern: 'N1' });
check(J(kn.getMeta()) === '{"storms":[2]}', 'a call that does not fire must leave the meta exactly as it was');

// failed calls change nothing and throw
const t = world(7); const tp = planks(t)[0];
check(throws(() => M.onInstall(t, tp.id, sock)), 'a piece still on the beach (not used yet) must throw');
t.pickUp(tp.id);
check(throws(() => M.onInstall(t, tp.id, { build: 'jetty', nailPattern: tp.nailPattern })), 'a piece still in the pockets (not used yet) must throw');
t.use(tp.id);
check(throws(() => M.onInstall(t, 'nope', sock)) && throws(() => M.onInstall(t, 5, sock)) && throws(() => M.onInstall(t, undefined, sock)), 'an unknown id or an id that is not a string must throw');
const sk = t.sunk()[0];
check(throws(() => M.onInstall(t, sk.id, sock)), 'a sunk piece can not be installed');
for (const bad of [null, undefined, 'jetty', [], {}, { build: 'jetty' }, { nailPattern: 'N7' }, { build: 'palace', nailPattern: 'N7' }, { build: 7, nailPattern: 'N7' }, { build: 'jetty', nailPattern: 'n7' }, { build: 'jetty', nailPattern: 7 }, { build: 'jetty', nailPattern: 'N' }, { build: 'jetty', nailPattern: undefined }]) {
  check(throws(() => M.onInstall(t, tp.id, bad)), 'a bad socket must throw: ' + J(bad));
}
check(throws(() => M.onInstall(null, tp.id, sock)) && throws(() => M.onInstall({}, tp.id, sock)) && throws(() => M.onInstall(undefined, tp.id, sock)), 'a missing or wrong ledger must throw');
check(throws(() => M.hasFired(null)) && throws(() => M.canRepair({})), 'hasFired and canRepair must throw for a wrong ledger');
t.setMeta({ story: 5 });
check(throws(() => M.onInstall(t, tp.id, { build: 'jetty', nailPattern: tp.nailPattern })) && throws(() => M.hasFired(t)), 'damaged story meta must throw');
t.setMeta({ story: { fired: 'a1_jetty_bones' } });
check(throws(() => M.onInstall(t, tp.id, { build: 'jetty', nailPattern: tp.nailPattern })), 'damaged story meta (fired not a list) must throw');
t.setMeta({ story: { fired: [3] } });
check(throws(() => M.hasFired(t)), 'damaged story meta (fired holds a non-string) must throw');
t.setMeta({});
check(J(t.getMeta()) === '{}' && !M.hasFired(t), 'failed calls must have changed nothing');
check(M.onInstall(t, tp.id, { build: 'jetty', nailPattern: tp.nailPattern }) === EV, 'after all those refused calls the real moment must still fire');

// a clue plank is a boathouse plank like any other; a matching pattern from another seed does not fire here
const pat7 = planks(world(7))[0].nailPattern;
let other = null; for (let s = 8; s < 60 && !other; s++) { const w = world(s); if (planks(w)[0].nailPattern !== pat7) other = w; }
check(other, 'sanity: another seed gives another pattern');
const op = planks(other)[0]; other.pickUp(op.id); other.use(op.id);
check(M.onInstall(other, op.id, { build: 'jetty', nailPattern: pat7 }) === null && !M.hasFired(other), 'a boathouse plank whose pattern differs from the socket must not fire');
check(M.onInstall(other, op.id, { build: 'jetty', nailPattern: op.nailPattern }) === EV, 'the same plank must fire when the socket carries its pattern');
const clue = world(7).onBeach().find((i) => i.clue && i.source === 'boathouse');
check(clue.kind === 'plank' && clue.nailPattern === pat7, 'the boathouse clue piece must be a plank with the shared pattern');
const wc = world(7); wc.pickUp(clue.id); wc.use(clue.id);
check(M.onInstall(wc, clue.id, { build: 'jetty', nailPattern: pat7 }) === EV, 'the clue plank must make the moment');

// canRepair: what is in the pockets must pay for the jetty (4 planks and 2 rope)
const cr = world(7);
check(M.canRepair(cr) === false, 'with empty pockets the jetty cannot be repaired');
const cp4 = cr.onBeach().filter((i) => i.kind === 'plank').slice(0, 4).map((i) => i.id);
const cr2 = cr.onBeach().filter((i) => i.kind === 'rope').map((i) => i.id);
cp4.slice(0, 3).forEach((id) => cr.pickUp(id)); cr2.forEach((id) => cr.pickUp(id));
check(M.canRepair(cr) === false, 'three planks and two rope cannot repair the jetty');
cr.pickUp(cp4[3]);
check(M.canRepair(cr) === true, 'four planks and two rope must be enough for the jetty');
cr.use(cr2[1]);
check(M.canRepair(cr) === false, 'rope that was already used no longer counts');
console.log('PASS: the jetty moment fires once, for the right plank, and survives save and restore');

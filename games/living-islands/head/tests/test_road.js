// Tests for the road work parts, the tow hitch and the trailer, the pure model (head/road_model.js).
// Run: node head/tests/test_road.js     Prints PASS: / FAIL: lines; ends "ALL PASS" (exit 0) or exits 1.
const M = require('../road_model.js'), MD = require('../mounts_model.js');
process.on('uncaughtException', e => { console.log('FAIL: the test crashed: ' + (e && e.stack)); process.exit(1); });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS: ' : 'FAIL: ') + m); if (!c) fails++; };
const words = t => t.trim().split(/\s+/).length, snap = W => JSON.stringify(W);
const world = (...kinds) => { const W = M.create(); kinds.forEach(k => M.addRobot(W, k, k)); return W; };
const refused = (r, why) => r && r.ok === false && r.why === why && typeof r.text === 'string' && r.text.length > 5;

/* ---- 1 frames and mounts ---- */
{ ok(M.ROBOT_KINDS.join() === 'roller,family,crab,barge', '1 four robot kinds have mounts: roller, collector (family), crab, screw barge');
  ok(M.FRAMES.roller.carry === 250 && M.FRAMES.crab.carry === 25 && M.FRAMES.family.carry === 230, '1 the atlas numbers: the roller hauler carries 250 kg, the small frame 25 kg safe');
  ok(M.FRAMES.family.name === 'collector' && M.kindOf('collector') === 'family' && M.kindOf('roller') === 'roller' && M.kindOf('nobody') === null, '1 the collector is the family robot by its plain name');
  for (const k of M.ROBOT_KINDS) { const ms = M.mountsOf(k); ok(ms.some(m => m.id === 'tow' && m.size === 'small' && m.at === 'rear') && ms.some(m => m.at === 'front' && m.size === 'small') && ms.some(m => m.id === 'tail' && m.at === 'rear') && ms.some(m => m.size === 'large'), '1 the ' + k + ' has a tow point, a front and a rear small mount and a large mount (' + ms.map(m => m.id).join(', ') + ')'); }
  const all = M.ROBOT_KINDS.concat(['trailer']).reduce((a, k) => a.concat(M.mountsOf(k)), []);
  ok(all.every(m => M.SIZES.indexOf(m.size) >= 0 && ['top', 'front', 'rear'].indexOf(m.at) >= 0 && m.h > 0 && m.h < 2 && m.name), '1 every mount is small or large, is on top, at the front or at the rear, and has a height');
  ok(M.mountsOf('roller').filter(m => MD.mountOf('roller', m.id)).length === MD.mountsOf('roller').length && M.mountOf('roller', 'head').source === MD.mountOf('roller', 'head').source, '1 the head and deck mounts are the ones of mounts_model.js, not a second table');
  ok(M.mountOf('roller', 'deck').standard === 'tool boom' && M.mountOf('roller', 'back').size === 'large' && !M.mountOf('roller', 'back').standard, '1 the roller\'s deck holds the tool boom as standard; it has a second large mount behind it');
  const t = M.mountsOf('trailer'); ok(t.length === 1 && t[0].size === 'large' && t[0].id === 'bed', '1 the trailer has exactly one mount of its own, a large one');
  ok(M.mountsOf('nobody').length === 0 && M.mountOf('roller', 'nope') === null, '1 an unknown robot or mount has nothing'); }

/* ---- 2 the parts (catalogue entries) ---- */
{ const L = M.partsList(), by = id => L.find(p => p.id === id);
  ok(L.map(p => p.id).join() === 'hopper,spreader,front_blade,edging_rake,tow_hitch,scoop,trailer', '2 seven entries: hopper, spreader, front blade, edging rake, tow hitch, scoop, trailer');
  ok(L.every(p => p.name && p.mass > 0 && p.price > 0 && p.proposal === true), '2 each has a name, a mass in kg and a PROPOSAL price (' + L.map(p => p.name + ' ' + p.mass + ' kg ' + p.price).join(', ') + ')');
  ok(L.every(p => words(p.text) <= 12 && words(p.text) >= 3), '2 each catalogue line is at most 12 words (' + L.map(p => words(p.text)).join(', ') + ')');
  ok(by('hopper').size === 'large' && by('spreader').size === 'small' && by('front_blade').size === 'small' && by('edging_rake').size === 'small' && by('tow_hitch').size === 'small', '2 the hopper is large; spreader, blade, rake and hitch are small');
  ok(by('trailer').towed === true && by('trailer').size === null && by('trailer').mounts.length === 1 && by('trailer').mounts[0].size === 'large', '2 the trailer is towed, not fitted, and lists its one large mount');
  ok(by('front_blade').joints.map(j => j.id).join() === 'lift,tilt' && by('edging_rake').joints.map(j => j.id).join() === 'lift' && by('hopper').joints.map(j => j.id).join() === 'gate', '2 the blade raises, lowers and tilts; the rake raises and lowers; the hopper has a gate');
  ok(L.every(p => p.joints.every(j => j.min < j.max)) && Math.abs(M.PARTS.front_blade.joints.tilt[1] - .26) < .005 && M.PARTS.front_blade.joints.tilt[0] === -M.PARTS.front_blade.joints.tilt[1], '2 every joint has limits; the blade tilts 15 degrees each way');
  ok(by('hopper').capacity === 120 && M.HOPPER_KG === 120 && M.RATE === 10 && M.fullOf(M.PARTS.hopper) === 150, '2 the hopper holds 120 kg (PROPOSAL) and counts as 150 kg full; the spreader meters 10 kg a metre');
  ok(M.PARTS.hopper.price === 140 && M.PARTS.spreader.price === 110 && M.PARTS.front_blade.price === 90 && M.PARTS.edging_rake.price === 40 && M.PARTS.tow_hitch.price === 30 && M.FRAMES.trailer.price === 120, '2 the proposal prices are 140, 110, 90, 40, 30 and 120'); }

/* ---- 3 the fit rule and its plain reasons ---- */
{ const W = world('roller', 'family', 'crab', 'barge');
  ok(M.fit(W, 'roller', 'back', 'hopper').ok && M.fittedOf(W, 'roller')[0].part === 'hopper', '3 the hopper fits the roller\'s back deck');
  let r, b; { const W3 = world('roller'); M.FRAMES.roller.carry = 400; M.fit(W3, 'roller', 'back', 'hopper'); b = snap(W3); r = M.fit(W3, 'roller', 'back', 'hopper'); M.FRAMES.roller.carry = 250; ok(refused(r, 'mount_taken') && /taken by the hopper/.test(r.text) && snap(W3) === b, '3 a second hopper there is refused: "' + r.text + '", nothing changes'); }
  r = M.fit(W, 'roller', 'back', 'hopper'); ok(refused(r, 'too_heavy'), '3 (and two hoppers are too heavy for the roller anyway)');
  { const W3 = world('roller'); r = M.canFit(W3, 'roller', 'deck', 'hopper'); ok(refused(r, 'mount_taken') && /tool boom/.test(r.text), '3 the deck is refused: "' + r.text + '"');
    r = M.canFit(W3, 'roller', 'nose', 'hopper'); ok(refused(r, 'wrong_size') && /large mount/.test(r.text), '3 a hopper on a small mount: "' + r.text + '"'); }
  r = M.canFit(W, 'roller', 'back', 'spreader'); ok(refused(r, 'wrong_size'), '3 a spreader on a large mount: "' + r.text + '"');
  r = M.canFit(W, 'roller', 'nose', 'spreader'); ok(refused(r, 'wrong_place') && /works at the rear/.test(r.text) && /front/.test(r.text), '3 a spreader at the front: "' + r.text + '"');
  r = M.canFit(W, 'roller', 'tail', 'front_blade'); ok(refused(r, 'wrong_place') && /works at the front/.test(r.text), '3 a blade at the rear: "' + r.text + '"');
  r = M.canFit(W, 'roller', 'head', 'edging_rake'); ok(refused(r, 'wrong_place') && /heads and eyes/.test(r.text), '3 a road part on the head socket: "' + r.text + '"');
  r = M.canFit(W, 'crab', 'shell_l', 'tow_hitch'); ok(refused(r, 'wrong_place'), '3 nor on a crab\'s shell socket');
  ok(M.canFit(W, 'roller', 'nose', 'edging_rake').ok && M.canFit(W, 'roller', 'tail', 'edging_rake').ok, '3 the rake works at either end');
  r = M.fit(W, 'family', 'wrist', 'hopper'); ok(refused(r, 'wrong_size') && r.text === 'the hopper needs a large mount: Wrist tool socket is small' && M.fittedOf(W, 'family').length === 0, '3 a hopper on the collector\'s wrist socket is refused: "' + r.text + '"');
  { const W3 = world('family'); ok(M.place(W3, 'family', 'hopper').mount === 'back' && M.place(W3, 'family', 'spreader').mount === 'tail' && M.place(W3, 'family', 'front_blade').mount === 'nose' && M.place(W3, 'family', 'tow_hitch').ok && M.audit(W3).length === 0, '3 the collector carries hopper (chassis socket), spreader and blade, as the owner drew it');
    const W4 = world('family'), tip = M.FRAMES.family.tip; M.FRAMES.family.tip = tip - 59; M.place(W4, 'family', 'hopper'); const r4 = M.place(W4, 'family', 'spreader'); M.FRAMES.family.tip = tip; ok(refused(r4, 'would_tip') && /tip the collector over/.test(r4.text), '3 with a lower tip limit the same spreader would tip it: "' + r4.text + '"'); }
  r = M.place(W, 'crab', 'front_blade'); ok(refused(r, 'too_heavy') && r.text === 'too heavy for the crab', '3 the blade is too heavy for the crab, and no trailer can carry it: "' + r.text + '"');

  r = M.place(W, 'crab', 'hopper'); ok(refused(r, 'too_heavy') && /crab: tow it on a trailer/.test(r.text), '3 the crab is refused the hopper: "' + r.text + '"');
  ok(M.place(W, 'crab', 'spreader').ok && M.place(W, 'crab', 'tow_hitch').ok, '3 the crab takes a spreader (18 kg) and a hitch (4 kg)');
  r = M.place(W, 'crab', 'edging_rake'); ok(refused(r, 'too_heavy') && M.loadOf(W.units.crab) === 22, '3 then a rake (9 kg) would pass its 25 kg: refused (it carries ' + M.loadOf(W.units.crab) + ' kg)');
  ok(refused(M.canFit(W, 'nobody', 'tail', 'spreader'), 'unknown_robot') && refused(M.canFit(W, 'roller', 'wing', 'spreader'), 'unknown_mount') && refused(M.canFit(W, 'roller', 'tail', 'laser'), 'unknown_part'), '3 an unknown robot, mount or part is refused');
  ok(M.place(W, 'roller', 'spreader').mount === 'tail' && M.place(W, 'roller', 'tow_hitch').mount === 'tow' && M.place(W, 'roller', 'front_blade').mount === 'nose', '3 by itself the spreader goes on the tail, the hitch on the tow point, the blade on the nose');
  ok(M.loadOf(W.units.roller) === 150 + 18 + 4 + 45 && M.loadOf(W.units.roller) <= 250, '3 the roller carries all four: ' + M.loadOf(W.units.roller) + ' kg of its 250');
  { const W2 = world('roller'); M.FRAMES.roller.carry = 160; const a = M.place(W2, 'roller', 'hopper'), c = M.place(W2, 'roller', 'spreader'); M.FRAMES.roller.carry = 250; ok(a.ok && refused(c, 'too_heavy'), '3 the payload rule counts what is already fitted (a 160 kg roller: hopper yes, then spreader no)'); }
  { const W2 = world('barge'); ok(M.place(W2, 'barge', 'hopper').ok && refused(M.place(W2, 'barge', 'front_blade'), 'would_tip') && M.place(W2, 'barge', 'edging_rake').ok, '3 the tip rule counts what is already fitted (barge: hopper yes, then the blade would tip it, a rake is fine)'); }
  ok(M.unfit(W, 'roller', 'nose').part === 'front_blade' && M.canFit(W, 'roller', 'nose', 'front_blade').ok && refused(M.unfit(W, 'roller', 'nose'), 'nothing_fitted'), '3 a part taken off frees its mount; taking off nothing is refused');
  ok(M.audit(W).length === 0, '3 the world is sound ' + M.audit(W).join('; ')); }

/* ---- 4 the compatibility table ---- */
{ const C = M.compat(), cell = (p, k) => C.find(r => r.part === p).cells[k];
  ok(C.map(r => r.part).join() === 'hopper,spreader,front_blade,edging_rake,tow_hitch,scoop,trailer' && C.every(r => Object.keys(r.cells).join() === M.ROBOT_KINDS.join()), '4 one row per part and the trailer, one cell per robot');
  ok(cell('hopper', 'roller').ok && cell('hopper', 'barge').ok && cell('hopper', 'family').ok && cell('hopper', 'family').mount === 'back' && !cell('hopper', 'crab').ok, '4 hopper: roller, collector (chassis socket) and barge yes, crab no');
  ok(cell('hopper', 'crab').trailer === true && cell('hopper', 'crab').text === 'too heavy for the crab: tow it on a trailer', '4 but the crab can tow it on a trailer, and the table says so');
  ok(M.ROBOT_KINDS.every(k => cell('tow_hitch', k).ok && cell('tow_hitch', k).mount === 'tow' && cell('trailer', k).ok), '4 every robot takes the tow hitch and the trailer');
  ok(cell('front_blade', 'roller').ok && cell('front_blade', 'barge').ok && cell('front_blade', 'family').ok && cell('front_blade', 'crab').why === 'too_heavy' && !cell('front_blade', 'crab').trailer, '4 blade: roller, collector and barge yes; too heavy for the crab; no trailer helps');
  ok(M.ROBOT_KINDS.every(k => cell('spreader', k).ok && cell('edging_rake', k).ok), '4 every robot takes the spreader and the rake');
  ok(C.some(r => M.ROBOT_KINDS.some(k => !r.cells[k].ok)) && C.every(r => M.ROBOT_KINDS.every(k => r.cells[k].ok || r.cells[k].text)), '4 not every robot fits every part, and every refusal has its words');
  const t = M.compatText().split('\n'); ok(t.length === 8 && /collector/.test(t[0]) && /Hopper\s+yes\s+yes\s+on a trailer\s+yes/.test(t[1]), '4 the table prints as text'); console.log(M.compatText()); }

/* ---- 5 hitch and trailer ---- */
{ const W = world('family', 'roller'); M.addTrailer(W, 't1'); M.addTrailer(W, 't2');
  let r = M.hitchTrailer(W, 'family', 't1'); ok(refused(r, 'no_hitch') && /no tow hitch/.test(r.text) && !W.units.family.tows, '5 no hitch, no trailer: "' + r.text + '"');
  M.place(W, 'family', 'tow_hitch'); ok(M.hitchTrailer(W, 'family', 't1').ok && W.units.family.tows === 't1' && W.units.t1.towedBy === 'family', '5 with the hitch fitted the collector takes the trailer');
  ok(refused(M.hitchTrailer(W, 'family', 't2'), 'already_towing') && refused(M.hitchTrailer(W, 'roller', 't1'), 'no_hitch'), '5 one trailer at a time');
  M.place(W, 'roller', 'tow_hitch'); ok(refused(M.hitchTrailer(W, 'roller', 't1'), 'trailer_taken') && refused(M.hitchTrailer(W, 'roller', 'nope'), 'unknown_trailer') && refused(M.hitchTrailer(W, 'roller', 'family'), 'unknown_trailer'), '5 a hitched trailer cannot be hitched again; a robot is not a trailer');
  r = M.place(W, 't1', 'hopper'); ok(r.ok && r.mount === 'bed' && M.instOf(W, 't1', 'hopper').kg === 0, '5 a hopper rides on its trailer\'s bed');
  ok(refused(M.place(W, 't1', 'hopper'), 'mount_taken') && refused(M.canFit(W, 't1', 'bed', 'spreader'), 'wrong_size'), '5 the trailer has room for one large part only');
  ok(refused(M.unfit(W, 'family', 'tow'), 'still_towing') && M.unhitch(W, 'family').trailer === 't1' && !W.units.t1.towedBy && M.unfit(W, 'family', 'tow').ok && refused(M.unhitch(W, 'family'), 'not_towing'), '5 the hitch cannot come off while it tows; unhitched, it can');
  { const W2 = world('crab'); M.addTrailer(W2, 't'); M.place(W2, 'crab', 'tow_hitch'); M.FRAMES.crab.tow = 150; const a = M.hitchTrailer(W2, 'crab', 't'), c = M.place(W2, 't', 'hopper'); M.FRAMES.crab.tow = 200; ok(a.ok && refused(c, 'too_heavy_to_tow') && /crab to tow/.test(c.text), '5 what goes on a hitched trailer counts against the tow limit: "' + c.text + '"'); }
  { const W2 = world('crab'); M.addTrailer(W2, 't'); M.place(W2, 'crab', 'tow_hitch'); M.place(W2, 't', 'hopper'); M.FRAMES.crab.tow = 150; const a = M.hitchTrailer(W2, 'crab', 't'); M.FRAMES.crab.tow = 200; ok(refused(a, 'too_heavy_to_tow') && M.hitchTrailer(W2, 'crab', 't').ok, '5 and a loaded trailer is weighed when it is hitched'); }
  ok(M.audit(W).length === 0, '5 the world is sound'); }

/* ---- 6 stone: counted, whole, conserved ---- */
{ const W = world('roller'); M.place(W, 'roller', 'hopper');
  ok(M.addPile(W, 'beach', 200).ok && M.totals(W).origin === 200 && refused(M.addPile(W, 'beach', 5), 'bad_pile') && refused(M.addPile(W, 'x', 1.5), 'bad_pile') && M.totals(W).origin === 200, '6 a pile is counted once, in whole kg');
  let b = snap(W), r = M.load(W, 'roller', 'beach', 2.5); ok(refused(r, 'bad_amount') && refused(M.load(W, 'roller', 'beach', 0), 'bad_amount') && refused(M.load(W, 'roller', 'beach', -3), 'bad_amount') && snap(W) === b, '6 a part of a kg, nothing, or less than nothing is refused');
  r = M.load(W, 'roller', 'beach', 32); ok(r.ok && r.hopper === 32 && r.pile === 168 && M.totals(W).all === 200, '6 load 32 kg: the hopper has 32, the pile 168');
  b = snap(W); ok(refused(M.load(W, 'roller', 'beach', 89), 'hopper_full') && refused(M.load(W, 'roller', 'sea', 5), 'unknown_pile') && refused(M.load(W, 'nobody', 'beach', 5), 'unknown_robot') && snap(W) === b, '6 more than the hopper holds, an unknown pile or robot: refused, nothing changes');
  ok(M.load(W, 'roller', 'beach', 88).ok && M.instOf(W, 'roller', 'hopper').kg === 120 && refused(M.load(W, 'roller', 'beach', 1), 'hopper_full'), '6 it fills to exactly 120 kg and no more');
  ok(M.unload(W, 'roller', 'beach', 100).ok && M.instOf(W, 'roller', 'hopper').kg === 20 && refused(M.unload(W, 'roller', 'beach', 21), 'hopper_short') && W.piles.beach === 180, '6 unload puts it back on the pile; not more than is in it');
  { const W2 = world('roller'); M.addPile(W2, 'p', 9); ok(refused(M.load(W2, 'roller', 'p', 3), 'no_hopper') && refused(M.unload(W2, 'roller', 'p', 3), 'no_hopper'), '6 no hopper, no loading'); M.place(W2, 'roller', 'hopper'); ok(refused(M.load(W2, 'roller', 'p', 10), 'pile_short') && W2.piles.p === 9, '6 a pile cannot give more than it has'); }
  ok(refused(M.unfit(W, 'roller', 'back'), 'hopper_not_empty') && M.unload(W, 'roller', 'beach', 20).ok && M.unfit(W, 'roller', 'back').ok && M.totals(W).all === 200, '6 a hopper with stone in it cannot be taken off: "empty the hopper first"'); }

/* ---- 7 the spreader ---- */
{ const W = world('roller'); M.addPile(W, 'p', 60);
  let r = M.spread(W, 'roller', 1); ok(refused(r, 'no_spreader'), '7 no spreader: "' + r.text + '"');
  M.place(W, 'roller', 'spreader'); let b = snap(W); r = M.spread(W, 'roller', 1); ok(refused(r, 'no_hopper') && /nothing to drop/.test(r.text) && snap(W) === b, '7 a spreader with no hopper refuses: "' + r.text + '"');
  M.place(W, 'roller', 'hopper'); b = snap(W); r = M.spread(W, 'roller', 1); ok(refused(r, 'hopper_empty') && r.text === 'the hopper is empty' && snap(W) === b && W.ground.length === 0, '7 with an empty hopper it refuses: "' + r.text + '"');
  M.load(W, 'roller', 'p', 32); b = snap(W); ok(refused(M.spread(W, 'roller', NaN), 'bad_distance') && refused(M.spread(W, 'roller', -1), 'bad_distance') && refused(M.spread(W, 'nobody', 1), 'unknown_robot') && snap(W) === b, '7 a distance that is not a number, or backwards, is refused');
  r = M.spread(W, 'roller', .05); ok(r.ok && r.kg === 0 && W.ground.length === 0 && M.instOf(W, 'roller', 'hopper').kg === 32, '7 five centimetres: nothing yet (the meter counts whole kg)');
  r = M.spread(W, 'roller', .05); ok(r.ok && r.kg === 1 && r.hopper === 31 && W.ground.length === 1, '7 at ten centimetres: one kg leaves the hopper and lies on the ground');
  let dropped = 1; for (let i = 0; i < 190; i++) { const q = M.spread(W, 'roller', .01); if (q.ok) dropped += q.kg; if (M.totals(W).all !== 60) { dropped = -1; break; } }
  ok(dropped === 20 && M.instOf(W, 'roller', 'hopper').kg === 12 && M.totals(W).ground === 20, '7 two metres in small steps: 20 kg on the ground, 12 in the hopper, the total the same after every step');
  r = M.spread(W, 'roller', 3); ok(r.ok && r.kg === 12 && r.hopper === 0 && M.totals(W).ground === 32, '7 three metres more with 12 kg left: it drops the 12 and no more');
  ok(refused(M.spread(W, 'roller', 1), 'hopper_empty') && M.totals(W).ground === 32, '7 then it is empty and says so');
  M.load(W, 'roller', 'p', 10); r = M.spread(W, 'roller', .1); ok(r.ok && r.kg === 1, '7 refilled, the meter starts from where the stone ran out, not from the metres driven empty (' + r.kg + ' kg for 10 cm)');
  const t = M.totals(W); ok(t.piles === 18 && t.hoppers === 9 && t.ground === 33 && t.all === 60 && t.origin === 60 && M.audit(W).length === 0, '7 pile 18 + hopper 9 + ground 33 = 60, as at the start');
  ok(W.ground.every(g => Number.isInteger(g.kg) && g.kg > 0 && g.packed === false && g.by === 'roller'), '7 every drop is a whole number of kg, loose, and knows who dropped it'); }

/* ---- 8 a spreader fed from the trailer ---- */
{ const W = world('family'); M.addTrailer(W, 't'); M.addPile(W, 'p', 40); M.place(W, 'family', 'tow_hitch'); M.place(W, 'family', 'spreader'); M.place(W, 't', 'hopper');
  ok(refused(M.spread(W, 'family', 1), 'no_hopper'), '8 a hopper on a trailer that is not hitched does not feed the spreader');
  M.hitchTrailer(W, 'family', 't'); ok(M.hopperFor(W, 'family').on === 't' && M.load(W, 't', 'p', 25).ok, '8 hitched, the collector\'s spreader is fed from the trailer\'s hopper');
  const r = M.spread(W, 'family', 1.5); ok(r.ok && r.kg === 15 && M.instOf(W, 't', 'hopper').kg === 10 && M.totals(W).all === 40 && M.audit(W).length === 0, '8 1.5 m: 15 kg from the trailer\'s hopper to the ground; nothing lost');
  const W2 = world('roller'); M.addTrailer(W2, 't'); M.place(W2, 'roller', 'tow_hitch'); M.place(W2, 'roller', 'hopper'); M.place(W2, 't', 'hopper'); M.hitchTrailer(W2, 'roller', 't'); ok(M.hopperFor(W2, 'roller').on === 'roller', '8 a robot with its own hopper uses its own first'); }

/* ---- 9 compacting ---- */
{ const W = world('roller'); M.addPile(W, 'p', 30); M.place(W, 'roller', 'hopper'); M.place(W, 'roller', 'spreader'); M.load(W, 'roller', 'p', 30); M.spread(W, 'roller', 1); M.spread(W, 'roller', 1);
  const b = M.totals(W); let r = M.compact(W, 0); const a = M.totals(W);
  ok(r.ok && r.kg === 10 && W.ground[0].packed && !W.ground[1].packed && a.ground === b.ground && a.all === b.all && a.packed === 10, '9 rolling over a drop packs it; no count changes');
  W.ground[1].kg += 1; const lie = M.audit(W).some(x => /not conserved/.test(x)); W.ground[1].kg -= 1; ok(lie && M.audit(W).length === 0, '9 the audit sees a kg that came from nowhere');
  ok(refused(M.compact(W, 0), 'already_packed') && refused(M.compact(W, 7), 'unknown_drop') && M.audit(W).length === 0, '9 a packed length is not packed twice; nothing there, nothing packed'); }

/* ---- 10 joints ---- */
{ const W = world('roller'); M.place(W, 'roller', 'front_blade'); M.place(W, 'roller', 'edging_rake'); const BJ = M.PARTS.front_blade.joints;
  ok(M.jointOf(W, 'roller', 'front_blade', 'lift') === BJ.lift[3] && M.jointOf(W, 'roller', 'edging_rake', 'lift') === M.PARTS.edging_rake.joints.lift[3] && BJ.lift[3] > 0, '10 fitted, the blade and the rake are raised (their rest)');
  ok(M.setJoint(W, 'roller', 'front_blade', 'lift', -5).goal === 0 && M.setJoint(W, 'roller', 'front_blade', 'tilt', 9).goal === BJ.tilt[1], '10 a goal past a stop is held at the stop');
  M.stepJoints(W, .1); const x1 = M.jointOf(W, 'roller', 'front_blade', 'lift'); ok(Math.abs((BJ.lift[3] - x1) - BJ.lift[2] * .1) < 1e-9, '10 it moves at its own speed, not at once (' + x1.toFixed(3) + ' after 0.1 s)');
  for (let i = 0; i < 100; i++) M.stepJoints(W, .1); ok(M.jointOf(W, 'roller', 'front_blade', 'lift') === 0 && M.jointOf(W, 'roller', 'front_blade', 'tilt') === BJ.tilt[1] && M.audit(W).length === 0, '10 lowered: the edge is down; tilted to its stop and no further');
  M.setJoint(W, 'roller', 'edging_rake', 'lift', 0); M.stepJoints(W, 5); ok(M.jointOf(W, 'roller', 'edging_rake', 'lift') === 0, '10 the rake lowers');
  ok(refused(M.setJoint(W, 'roller', 'front_blade', 'spin', 1), 'no_joint') && refused(M.setJoint(W, 'roller', 'hopper', 'gate', 1), 'no_joint') && refused(M.setJoint(W, 'roller', 'front_blade', 'lift', NaN), 'no_joint'), '10 no such joint, no such part, not a number: refused');
  W.units.roller.fitted.nose.j.lift.x = 2; ok(M.audit(W).some(s => /past its stop/.test(s)), '10 the audit sees a joint past its stop'); }

/* ---- 11 the flag ---- */
{ ok(M.fromFlag('').length === 0 && M.fromFlag(null).length === 0 && M.fromFlag('neck,stalks,camera').length === 0, '11 no flag, or only head words: nothing');
  ok(M.fromFlag('nobody:rake').length === 0 && M.fromFlag('trailer:hopper').length === 0 && M.fromFlag('roller:laser').length === 0, '11 an unknown robot, a trailer as the robot, an unknown word: nothing');
  const a = M.fromFlag('hopper,spreader'); ok(a.length === 2 && a.every(f => f.kind === 'roller') && a[0].part === 'hopper' && a[1].part === 'spreader', '11 fit=hopper,spreader: both on the roller');
  const w = M.fromFlag('blade,rake,hitch,trailer').map(f => f.part).join(); ok(w === 'front_blade,edging_rake,tow_hitch,trailer', '11 blade, rake, hitch, trailer are the other words');
  const c = M.fromFlag('roller:hopper,roller:spreader,collector:hitch,collector:trailer, Collector:Hopper ,nobody:hopper,roller:laser,trailer:hopper,hopper');
  ok(c.length === 5 && c.filter(f => f.kind === 'family').map(f => f.part).join() === 'tow_hitch,trailer,hopper' && c.filter(f => f.kind === 'roller').length === 2, '11 a robot prefix names the robot; unknown robots and words are ignored; a repeat counts once');
  const W = M.create(), res = M.applyFlag(W, M.fromFlag('crab:hopper,crab:trailer,crab:hitch,roller:hopper,roller:spreader')), by = (k, p) => res.find(r => r.kind === k && r.part === p);
  ok(res.every(r => r.ok) && by('crab', 'tow_hitch').mount === 'tow' && by('crab', 'trailer').on === 'crab_trailer' && by('roller', 'hopper').mount === 'back' && by('roller', 'spreader').mount === 'tail', '11 applied by the rules: hitch first, then the trailer, then the rest');
  ok(by('crab', 'hopper').on === 'crab_trailer' && by('crab', 'hopper').mount === 'bed' && by('crab', 'hopper').refusedOnRobot === 'too heavy for the crab: tow it on a trailer', '11 the crab\'s hopper goes on its trailer, and the refusal on the robot is kept');
  const W2 = M.create(), r2 = M.applyFlag(W2, M.fromFlag('crab:hopper,crab:trailer')); ok(r2.every(r => !r.ok) && r2.find(r => r.part === 'trailer').why === 'no_hitch' && r2.find(r => r.part === 'hopper').why === 'too_heavy' && !W2.units.crab_trailer && M.fittedOf(W2, 'crab').length === 0, '11 a trailer without a hitch is refused, and then so is the hopper');
  ok(M.audit(W).length === 0 && M.audit(W2).length === 0, '11 both worlds are sound'); }

/* ---- 12 a long mixed run: the stone is conserved whatever is asked ---- */
{ const W = world('roller', 'family'); M.addTrailer(W, 't'); M.addPile(W, 'a', 300); M.addPile(W, 'b', 77); M.applyFlag(W, M.fromFlag('hopper,spreader,hitch,collector:hitch,collector:spreader')); M.place(W, 't', 'hopper'); M.hitchTrailer(W, 'family', 't');
  let s = 12345, bad = 0, acts = 0; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, pick = a => a[Math.floor(rnd() * a.length)];
  for (let i = 0; i < 4000; i++) { const u = pick(['roller', 'family', 't', 'nobody']), p = pick(['a', 'b', 'c']), k = pick([1, 3, 7, 40, 200, 0, -2, 1.5]); const q = pick([() => M.load(W, u, p, k), () => M.unload(W, u, p, k), () => M.spread(W, u, rnd() * 2), () => M.compact(W, Math.floor(rnd() * (W.ground.length + 2))), () => M.unfit(W, u, pick(['back', 'bed', 'tail'])), () => M.place(W, u, pick(['hopper', 'spreader']))])(); if (q.ok) acts++; const t = M.totals(W); if (t.all !== 377 || M.audit(W).length) bad++; }
  const t = M.totals(W); ok(bad === 0 && acts > 300 && t.ground > 0 && t.packed > 0, '12 4000 mixed calls (' + acts + ' accepted): pile + hopper + ground = 377 kg after every one (now ' + t.piles + ' + ' + t.hoppers + ' + ' + t.ground + ')'); }

/* 13 the scoop: a bucket on the wrist socket; stone is dug, carried in the scoop (counted there) and tipped into the hopper */
{ const W = world('roller'); M.addPile(W, 'p', 24); const S = M.SCOOP_KG;
  ok(S === 10 && M.PARTS.scoop.size === 'small' && M.PARTS.scoop.capacity === S && M.PARTS.scoop.proposal === true, '13 the scoop is a small part that holds ' + S + ' kg (PROPOSAL)');
  ok(refused(M.dig(W, 'roller', 'p'), 'no_scoop') && refused(M.tip(W, 'roller'), 'no_scoop'), '13 no scoop, no digging');
  let r = M.place(W, 'roller', 'scoop'); ok(r.ok && r.mount === 'wrist', '13 it fits the roller\'s wrist socket'); ok(refused(M.canFit(W, 'roller', 'tail', 'scoop'), 'wrong_place') && refused(M.canFit(W, 'roller', 'back', 'scoop'), 'wrong_size'), '13 and not a tail bracket or a large deck');
  r = M.dig(W, 'roller', 'p'); let t = M.totals(W); ok(r.ok && r.kg === S && t.piles === 14 && t.scoops === S && t.hoppers === 0 && t.all === 24 && M.audit(W).length === 0, '13 a dig takes ' + S + ' kg from the pile; it is counted in the scoop while carried');
  ok(refused(M.dig(W, 'roller', 'p'), 'scoop_full') && M.totals(W).piles === 14, '13 a full scoop takes no more'); ok(refused(M.tip(W, 'roller'), 'no_hopper') && M.totals(W).scoops === S, '13 with no hopper there is nowhere to tip: the stone stays in the scoop');
  ok(refused(M.unfit(W, 'roller', 'wrist'), 'scoop_not_empty'), '13 a scoop with stone in it cannot be taken off');
  M.place(W, 'roller', 'hopper'); r = M.tip(W, 'roller'); t = M.totals(W); ok(r.ok && r.kg === S && t.scoops === 0 && t.hoppers === S && t.all === 24, '13 tipped: the ' + S + ' kg are in the hopper'); ok(refused(M.tip(W, 'roller'), 'scoop_empty'), '13 an empty scoop tips nothing');
  M.dig(W, 'roller', 'p'); r = M.dig(W, 'roller', 'nope'); ok(refused(r, 'unknown_pile'), '13 an unknown pile is refused'); M.tip(W, 'roller'); r = M.dig(W, 'roller', 'p'); ok(r.ok && r.kg === 4 && M.totals(W).piles === 0, '13 the last dig takes only what the pile has (4 kg)'); ok(refused((M.tip(W, 'roller'), M.dig(W, 'roller', 'p')), 'pile_empty'), '13 an empty pile gives nothing');
  M.addPile(W, 'q', 7); M.dig(W, 'roller', 'q'); r = M.spill(W, 'roller'); t = M.totals(W); ok(r.ok && r.kg === 7 && t.scoops === 0 && t.ground === 7 && W.ground[r.drop].packed === false && t.all === 31 && M.audit(W).length === 0, '13 a miss: the stone is on the ground as counted loose stone, nothing lost'); ok(refused(M.spill(W, 'roller'), 'scoop_empty'), '13 an empty scoop spills nothing');
  const W2 = world('roller'); M.addPile(W2, 'p', 200); M.place(W2, 'roller', 'scoop'); M.place(W2, 'roller', 'hopper'); let k = 0; while (M.dig(W2, 'roller', 'p').ok && M.tip(W2, 'roller').ok) k++; ok(k === 12 && refused(M.tip(W2, 'roller'), 'hopper_full') && M.totals(W2).scoops === S && M.totals(W2).all === 200, '13 twelve scoops fill the hopper; the thirteenth stays in the scoop'); }

console.log(fails ? fails + ' FAILED of ' + n : 'ALL PASS (' + n + ' checks)'); process.exit(fails ? 1 : 0);

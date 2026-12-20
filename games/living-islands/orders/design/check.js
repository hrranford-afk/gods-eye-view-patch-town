#!/usr/bin/env node
/* D1 BUILDING DESIGN CHECK.  node orders/design/check.js <folder with design.json>
   DO NOT EDIT. Reads design.json (format in README.md) and replays the build step by step:
   every part supported or held, nothing overlapping, lifts within the kit, reach, every piece counted,
   temporary props removed only after what they hold is fixed, roof covers the building, it stands. */
'use strict';
const fs = require('fs'), path = require('path');
let n = 0, bad = 0; const shown = new Set();
const ok = (c, m) => { n++; if (c) { if (!shown.has(m) && shown.size < 300) console.log('PASS ' + m); shown.add(m); } else { bad++; console.log('FAIL ' + m); } return c; };
const done = () => { console.log('D1 DESIGN: ' + n + ' checks, ' + bad + ' failed'); console.log(bad ? 'RESULT FAIL (' + bad + ')' : 'RESULT PASS'); process.exit(bad ? 1 : 0); };
const dir = process.argv[2]; if (!ok(!!dir && fs.existsSync(path.join(dir, 'design.json')), 'design.json found in ' + dir)) done();
let D; try { D = JSON.parse(fs.readFileSync(path.join(dir, 'design.json'), 'utf8')); } catch (e) { ok(false, 'design.json is valid JSON: ' + e.message); done(); }
const KIT = { hands: { kg: 12, reach: 1.0 }, two_robot: { kg: 30, reach: 3.0 }, crane_arm: { kg: 20, reach: 2.6 }, winch_aframe: { kg: 60, reach: 3.0, hook: 3.4 } };
const MAT = { timber: [300, 900], stone: [1500, 3000], steel: [6000, 8100], glass: [2000, 2800], rope: [100, 1500], canvas: [100, 1500], panel: [100, 3000] };
const BRANDS = /stanley|bosch|makita|dewalt|ryobi|husqvarna|stihl|fiskars|jcb|caterpillar|ikea|b&q|wickes|screwfix|toolstation/i;
const E = 0.01;
ok(typeof D.name === 'string' && D.name.length > 2 && typeof D.purpose === 'string' && D.purpose.length >= 20, 'name and a purpose (why the island needs it, 20+ chars)');
const parts = Array.isArray(D.parts) ? D.parts : [], temps = Array.isArray(D.temp) ? D.temp : [], steps = Array.isArray(D.steps) ? D.steps : [];
ok(parts.length >= 12, 'at least 12 parts (a real building), has ' + parts.length);
ok(new Set(parts.map(p => p.kind)).size >= 3, 'at least 3 kinds of part');
const ids = new Set(); const P = {};
for (const p of parts.concat(temps)) {
  const tag = 'part ' + p.id;
  if (!ok(typeof p.id === 'string' && p.id && !ids.has(p.id), tag + ': unique id')) continue; ids.add(p.id); P[p.id] = p;
  const s = p.size; ok(Array.isArray(s) && s.length === 3 && s.every(v => typeof v === 'number' && v > 0.005 && v <= 6), tag + ': size [x,y,z] in metres, each 0.005-6');
  ok(p.material in MAT, tag + ': material is one of ' + Object.keys(MAT).join('/'));
  if (Array.isArray(s) && p.material in MAT && typeof p.mass_kg === 'number') { const rho = p.mass_kg / (s[0] * s[1] * s[2]); ok(rho >= MAT[p.material][0] * 0.5 && rho <= MAT[p.material][1] * 1.2, tag + ': mass ' + p.mass_kg + ' kg fits its size and material (density ' + Math.round(rho) + ' kg/m3)'); }
  else ok(false, tag + ': mass_kg is a number');
  ok(typeof p.source === 'string' && p.source.length >= 12, tag + ': has a history (source: where it came from, 12+ chars)');
  if (!temps.includes(p)) ok(['screws', 'bolts', 'spikes', 'pegs', 'mortar', 'lashing', 'pins'].includes(p.fixed_by), tag + ': fixed_by is screws/bolts/spikes/pegs/mortar/lashing/pins');
  ok(!BRANDS.test(JSON.stringify(p)), tag + ': no brand names');
}
ok(temps.length >= 1, 'uses at least one temporary prop or clamp (temp)');
const box = (p, st) => { const s = st.rot_y === 90 ? [p.size[2], p.size[1], p.size[0]] : p.size; return { mn: [st.pos[0] - s[0] / 2, st.pos[1] - s[1] / 2, st.pos[2] - s[2] / 2], mx: [st.pos[0] + s[0] / 2, st.pos[1] + s[1] / 2, st.pos[2] + s[2] / 2] }; };
const ovXZ = (a, b) => Math.max(0, Math.min(a.mx[0], b.mx[0]) - Math.max(a.mn[0], b.mn[0])) * Math.max(0, Math.min(a.mx[2], b.mx[2]) - Math.max(a.mn[2], b.mn[2]));
const inter = (a, b, sh) => [0, 1, 2].every(i => Math.min(a.mx[i], b.mx[i]) - Math.max(a.mn[i], b.mn[i]) > sh);
const touch = (a, b) => [0, 1, 2].every(i => Math.min(a.mx[i], b.mx[i]) - Math.max(a.mn[i], b.mn[i]) > -E);
const placed = {}, fixed = {}, removed = {}, heldBy = {};
ok(steps.length >= parts.length * 2, 'the build process has at least 2 steps per part (place + fix), has ' + steps.length);
let sOK = true;
for (const [k, st] of steps.entries()) {
  const t = 'step ' + (k + 1) + ' (' + st.action + ' ' + st.part + ')', p = P[st.part];
  if (!ok(!!p, t + ': names a known part')) { sOK = false; continue; }
  if (st.action === 'place') {
    if (!ok(!placed[p.id], t + ': placed only once')) continue;
    ok(Array.isArray(st.pos) && st.pos.length === 3 && (st.rot_y === 0 || st.rot_y === 90 || st.rot_y == null), t + ': pos [x,y,z] (centre) and rot_y 0 or 90');
    if (!Array.isArray(st.pos)) continue; const b = box(p, st);
    for (const [q, qb] of Object.entries(placed)) if (!removed[q]) ok(!inter(b, qb, 0.005), t + ': does not pass through ' + q);
    const K = KIT[st.lift];
    if (ok(!!K, t + ': lift is hands/two_robot/crane_arm/winch_aframe')) {
      ok(p.mass_kg <= K.kg, t + ': ' + p.mass_kg + ' kg within ' + st.lift + ' limit ' + K.kg + ' kg');
      const ra = st.robot_at; if (ok(Array.isArray(ra) && ra.length === 2, t + ': robot_at [x,z] given')) {
        const c = [(b.mn[0] + b.mx[0]) / 2, (b.mn[2] + b.mx[2]) / 2]; ok(Math.hypot(c[0] - ra[0], c[1] - ra[1]) <= K.reach + E, t + ': part within ' + K.reach + ' m of the robot (' + Math.hypot(c[0] - ra[0], c[1] - ra[1]).toFixed(2) + ' m)');
        for (const [q, qb] of Object.entries(placed)) if (!removed[q] && qb.mn[1] < 0.5) ok(!(ra[0] > qb.mn[0] + E && ra[0] < qb.mx[0] - E && ra[1] > qb.mn[2] + E && ra[1] < qb.mx[2] - E), t + ': robot is not standing inside ' + q);
        if (st.lift === 'winch_aframe') ok(b.mx[1] <= K.hook - 0.3, t + ': top of part ' + b.mx[1].toFixed(2) + ' m is under the A-frame hook (3.4 m less 0.3 m)');
        if (st.lift === 'hands') ok(b.mx[1] <= 2.2, t + ': by hand only up to 2.2 m');
      } }
    const onGround = Math.abs(b.mn[1]) <= E, isTemp = q => temps.some(t => t.id === q), rests = Object.entries(placed).some(([q, qb]) => !removed[q] && !isTemp(q) && Math.abs(qb.mx[1] - b.mn[1]) <= E && ovXZ(b, qb) >= 0.0004);
    let held = false;
    if (!onGround && !rests) { const tp = st.held_by; held = !!tp && P[tp] && temps.includes(P[tp]) && placed[tp] && !removed[tp] && touch(b, placed[tp]); if (held) heldBy[p.id] = tp; }
    if (temps.includes(p)) ok(onGround || rests, t + ': the temporary prop/clamp itself stands on the ground or rests on a part');
    else ok(onGround || rests || held, t + ': SUPPORTED when placed: on the ground, resting on top of a placed part, or held_by a placed temp prop/clamp that touches it');
    ok(b.mn[1] >= -E, t + ': not below the ground');
    placed[p.id] = b;
  } else if (st.action === 'fix') {
    ok(!temps.includes(p), t + ': temporary items are not fixed (they are removed)');
    if (!ok(placed[p.id] && !fixed[p.id], t + ': fix a placed part, once')) continue;
    const b = placed[p.id], anchor = Math.abs(b.mn[1]) <= E || Object.keys(fixed).some(q => touch(b, placed[q]));
    ok(anchor, t + ': fixed to the ground or to a part that is already fixed'); fixed[p.id] = true;
  } else if (st.action === 'remove_temp') {
    if (!ok(temps.includes(p) && placed[p.id] && !removed[p.id], t + ': removes a placed temporary item, once')) continue;
    for (const [q, tp] of Object.entries(heldBy)) if (tp === p.id) ok(!!fixed[q], t + ': ' + q + ' (held by ' + p.id + ') is fixed before its prop is removed');
    removed[p.id] = true;
  } else ok(false, t + ': action is place / fix / remove_temp');
}
for (const p of parts) { ok(!!placed[p.id], 'part ' + p.id + ' is placed'); ok(!!fixed[p.id], 'part ' + p.id + ' is fixed'); }
for (const p of temps) ok(!!removed[p.id], 'temporary ' + p.id + ' is removed at the end');
// features
const F = D.features || {}, roof = (F.roof || []).filter(r => placed[r]), base = parts.filter(p => placed[p.id] && Math.abs(placed[p.id].mn[1]) <= E);
ok(!!F.door && !!placed[F.door], 'features.door names a placed part (a way in)');
ok(roof.length >= 1, 'features.roof lists placed roof parts');
if (roof.length && base.length) {
  const mn = [Math.min(...base.map(p => placed[p.id].mn[0])), Math.min(...base.map(p => placed[p.id].mn[2]))], mx = [Math.max(...base.map(p => placed[p.id].mx[0])), Math.max(...base.map(p => placed[p.id].mx[2]))];
  let cov = 0, tot = 0; for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) { const x = mn[0] + (i + .5) / 20 * (mx[0] - mn[0]), z = mn[1] + (j + .5) / 20 * (mx[1] - mn[1]); tot++; if (roof.some(r => placed[r].mn[0] <= x && x <= placed[r].mx[0] && placed[r].mn[2] <= z && z <= placed[r].mx[2])) cov++; }
  ok(cov / tot >= 0.9, 'the roof covers ' + Math.round(100 * cov / tot) + '% of the building (90%+)');
  const top = Math.max(...parts.filter(p => placed[p.id]).map(p => placed[p.id].mx[1])); ok(roof.some(r => Math.abs(placed[r].mx[1] - top) <= 0.05), 'a roof part is the highest thing');
  let M = 0, cx = 0, cz = 0; for (const p of parts) if (placed[p.id]) { const b = placed[p.id]; M += p.mass_kg; cx += p.mass_kg * (b.mn[0] + b.mx[0]) / 2; cz += p.mass_kg * (b.mn[2] + b.mx[2]) / 2; }
  cx /= M; cz /= M; ok(cx > mn[0] && cx < mx[0] && cz > mn[1] && cz < mx[1], 'it stands: centre of mass (' + cx.toFixed(2) + ', ' + cz.toFixed(2) + ') is inside the ground footprint');
}
// pictures for the rounds
const pics = fs.existsSync(path.join(dir, 'pictures')) ? fs.readdirSync(path.join(dir, 'pictures')).filter(f => /\.png$/i.test(f)) : [];
ok(pics.length >= 4, 'pictures/ has at least 4 PNGs of the design and the build (has ' + pics.length + ')');
ok(fs.existsSync(path.join(dir, 'NOTES.md')), 'NOTES.md with the rounds (10 worst problems each round)');
done();

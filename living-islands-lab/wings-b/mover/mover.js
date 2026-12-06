/* THE ONE MOVER (Living Islands): the single authority for where a robot body may be. PURE: no THREE, no DOM, no Math.random, no wall clock.
   Every body move in the game that uses it asks here: the crew's routes and steps (crew/crew_model.js), the grip layer's shuffle and walk (grip_view.js through the crew model's moveBody),
   and the traffic planner's ground test (traffic.js glue, when a page map is registered). See GIFT_ONE_MOVER.md.
   create(o): o = { H(x,z) -> ground height (m), sea() -> sea or tide level now (m), solids() -> [{x,z,r,kind,name,lane}] (buildings, build sites, heaps, parked machines; a solid of kind 'bay'
                    has lane {x,z}: the far end of its door lane), kinds: { name: { across, along, wade, body } } (half sizes in metres of the DRAWN body), dry: freeboard over the sea (m, default .3),
                    scale() -> factor on every footprint (the page draws robots larger with &polish=1; default 1) }
   A KIND's footprint: across = half width, along = half length, measured on the drawn robot. r = min(across, along) is the disc the body sweeps when it drives (its travel width);
     the full rectangle is tested where a robot stops to work (poseWhy, spot). wade = depth of water it may stand in (0: wheels dry). body = the radius other robots keep off (default: the mean of the two halves).
   THE RULES (why() gives the first one broken, as { code, name }, or null):
     sea     the ground under the centre or under the rim of the disc is lower than sea + dry - wade: the sea is a wall
     solid   the disc touches a solid's circle. A bay shed is entered and left by its door lane only: a point within LANE of the line from the shed's middle to its lane end is clear of every bay shed.
   step(body, tx, tz, maxLen, others): the ONE way a body moves. It goes toward (tx,tz) by at most maxLen; a step that would break a rule is shortened (a half, a quarter) or refused;
     a body that already stands where it may not (the tide rose over it) may step out, but never further in. Another body is never approached closer than the two body radii.
     Returns { moved (m), why (null or the rule that stopped it) } and changes body.x, body.z only.
   spot(kind, target, dist, o): a legal place to stand dist metres from target with the working side toward it (o.turn = angle from straight ahead to the working side), chosen from a ring of candidates,
     nearest o.hint first; o.ok(x,z,yaw) lets the caller add its own test (a route exists, nobody stands there). Returns { x, z, yaw } or { refuse: 'plain words' }: legal by construction or a named refusal.
   Dual export: module.exports in node, window.LI_MOVER in a browser. */
(function (root) {
'use strict';
const hyp = Math.hypot, fin = v => typeof v === 'number' && isFinite(v);
const LANE = .75, RIM = 8, SLACK = 1e-9;
const DEFAULT = { across: 0, along: 0, wade: 0, body: .65 };   /* a robot with no kind: a point on the ground, the old separation of 1.3 m between two of them */
function create(o) {
  o = o || {};
  const H = typeof o.H === 'function' ? o.H : () => 1e3, sea = typeof o.sea === 'function' ? o.sea : () => -1e3, solidsOf = typeof o.solids === 'function' ? o.solids : () => [];
  const seaName = typeof o.seaName === 'string' && o.seaName ? o.seaName : 'the sea';   /* what the low-ground wall is called in a refusal (a page whose height test is not the sea says so) */
  const dry = fin(o.dry) ? o.dry : .3, scaleOf = typeof o.scale === 'function' ? o.scale : () => 1, kinds = {};
  for (const k in (o.kinds || {})) { const q = o.kinds[k]; if (!q || !fin(q.across) || !fin(q.along) || q.across < 0 || q.along < 0) throw new Error('mover: kind ' + k + ' needs across and along'); kinds[k] = { across: q.across, along: q.along, wade: fin(q.wade) ? q.wade : 0, body: fin(q.body) ? q.body : (q.across + q.along) / 2, panel: fin(q.panel) ? q.panel : 1 }; }
  const kind = name => { const q = kinds[name] || DEFAULT, s = kinds[name] ? scaleOf(name) : 1; return { across: q.across * s, along: q.along * s, r: Math.min(q.across, q.along) * s, wade: q.wade, body: q.body * s, panel: q.panel === undefined ? 1 : q.panel }; };
  const inLane = (c, x, z) => { if (!c.lane) return false; const lx = c.lane.x - c.x, lz = c.lane.z - c.z, l2 = lx * lx + lz * lz || 1, t = Math.max(0, Math.min(1.6, ((x - c.x) * lx + (z - c.z) * lz) / l2)); return hyp(x - c.x - lx * t, z - c.z - lz * t) < LANE; };
  /* the first rule a disc of radius r at x, z breaks, or null */
  function discWhy(x, z, r, wade) {
    const floor = sea() + dry - wade;
    if (!(H(x, z) >= floor)) return { code: 'sea', name: seaName };
    if (r > 0) for (let i = 0; i < RIM; i++) { const a = i * 2 * Math.PI / RIM; if (!(H(x + Math.sin(a) * r, z + Math.cos(a) * r) >= floor)) return { code: 'sea', name: seaName }; }
    const list = solidsOf(); let lane = null;
    for (let i = 0; i < list.length; i++) { const c = list[i]; if (hyp(c.x - x, c.z - z) >= c.r + r - SLACK) continue;
      if (c.kind === 'bay') { if (lane === null) { lane = false; for (let j = 0; j < list.length; j++) if (list[j].kind === 'bay' && inLane(list[j], x, z)) { lane = true; break; } } if (lane) continue; }
      return { code: 'solid', name: c.name || c.kind || 'a building' }; }
    return null;
  }
  const why = (k, x, z) => { if (!fin(x) || !fin(z)) return { code: 'solid', name: 'nowhere' }; const q = kind(k); return discWhy(x, z, q.r, q.wade); };
  const ok = (k, x, z) => why(k, x, z) === null;
  /* the full drawn rectangle at a heading: discs of the travel width laid along the longer side (so the corners are covered to within a few centimetres) */
  function poseDiscs(k, x, z, yaw) {
    const q = kind(k), long = Math.max(q.across, q.along), span = long - q.r, n = span <= 1e-6 ? 0 : Math.max(1, Math.ceil(span / Math.max(q.r, .1)));
    const ax = q.along >= q.across ? Math.sin(yaw) : Math.cos(yaw), az = q.along >= q.across ? Math.cos(yaw) : -Math.sin(yaw), out = [{ x, z, r: q.r }];
    for (let i = 1; i <= n; i++) { const d = span * i / n; out.push({ x: x + ax * d, z: z + az * d, r: q.r }); out.push({ x: x - ax * d, z: z - az * d, r: q.r }); }
    return out;
  }
  function poseWhy(k, x, z, yaw) { const q = kind(k); for (const d of poseDiscs(k, x, z, yaw || 0)) { const w = discWhy(d.x, d.z, d.r, q.wade); if (w) return w; } return null; }
  /* the nearest other body that a place x, z would touch (closer than the two body radii), or null */
  function touching(body, x, z, others) { const rb = kind(body.kind).body; let best = null, bd = 0; for (const b of others || []) { if (!b || b === body || (body.id !== undefined && b.id === body.id)) continue; const need = rb + kind(b.kind).body, d = hyp(b.x - x, b.z - z); if (d < need - 1e-6 && (!best || d - need < bd)) { best = b; bd = d - need; } } return best; }
  function step(body, tx, tz, maxLen, others) {
    if (!body || !fin(body.x) || !fin(body.z) || !fin(tx) || !fin(tz) || !(maxLen >= 0)) return { moved: 0, why: { code: 'solid', name: 'nowhere' } };
    const dx = tx - body.x, dz = tz - body.z, d = hyp(dx, dz); if (d < 1e-9 || maxLen === 0) return { moved: 0, why: null };
    const here = why(body.kind, body.x, body.z), full = Math.min(d, maxLen); let last = null;
    for (const f of [1, .5, .25]) {
      const l = full * f, x = body.x + dx / d * l, z = body.z + dz / d * l, w = why(body.kind, x, z);
      if (w && !here) { last = w; continue; }                                        /* onto ground it may not stand on: never */
      if (w && here) { const q = kind(body.kind); if (w.code === 'sea' && !(H(x, z) > H(body.x, body.z) - 1e-9)) { last = w; continue; } if (w.code === 'solid' && !outward(body, x, z, q.r)) { last = w; continue; } }   /* already where it may not be: only a step that leads out (uphill out of the sea, away from the solid) */
      const t = touching(body, x, z, others);
      if (t && hyp(t.x - x, t.z - z) < hyp(t.x - body.x, t.z - body.z) - 1e-9) { last = { code: 'robot', name: t.id !== undefined ? String(t.id) : 'a robot' }; continue; }   /* never closer to a body it would touch (it may always move away) */
      body.x = x; body.z = z; return { moved: l, why: null };
    }
    return { moved: 0, why: last };
  }
  function outward(body, x, z, r) { const list = solidsOf(); for (const c of list) { const d0 = hyp(c.x - body.x, c.z - body.z); if (d0 < c.r + r && hyp(c.x - x, c.z - z) < d0 - 1e-9) return false; } return true; }
  function spot(k, target, dist, opt) {
    opt = opt || {}; if (!target || !fin(target.x) || !fin(target.z) || !(dist >= 0)) return { refuse: 'there is no such place' };
    const turn = opt.turn || 0, n = opt.n || 24, hint = opt.hint, a0 = hint && hyp(hint.x - target.x, hint.z - target.z) > 1e-6 ? Math.atan2(hint.x - target.x, hint.z - target.z) : 0;
    let first = null, seen = 0;
    for (let i = 0; i < n; i++) {
      const s = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2), a = a0 + s * 2 * Math.PI / n, x = target.x + Math.sin(a) * dist, z = target.z + Math.cos(a) * dist, yaw = Math.atan2(target.x - x, target.z - z) - turn;
      const w = dist > 0 ? poseWhy(k, x, z, yaw) : why(k, x, z); if (w) { first = first || w; continue; } seen++;
      if (opt.ok && !opt.ok(x, z, yaw)) continue;
      return { x, z, yaw };
    }
    return { refuse: seen ? 'there is no open way to a place to stand at it' : 'there is no place to stand at it: ' + (first ? first.name : 'the ground') + ' is in the way' };
  }
  const sig = () => Math.round(sea() * 50) + ':' + solidsOf().length;   /* changes when the tide moves 2 cm or a solid comes or goes: a blocked way is then worth another look */
  return { kind, why, ok, poseWhy, poseDiscs, step, spot, touching, sig, dry, LANE };
}
/* THE POWER RULE, one for every robot (with or without a tool). charge 0..1. What a robot with this charge must do now:
     'work'   carry on
     'low'    below LOW: finish nothing new. If it holds a piece it sets it down first (the caller does that, with a ledger entry, at a legal place); then it goes home when it can get there
              (canHome), else it stops where it stands and charges from its own panel in daylight
     'sun'    it is charging where it stands: it stays until RESUME, then carries on
     'stop'   below FLOOR wherever it is, even on the way home: it stops and charges where it stands. It never reaches 0 and never dies.
   sunRate(panel, daylight): what the panel gives per second (panel 1 = whole, 0 = broken: the hook for broken and upgraded panels). */
const POWER = { LOW: .30, FLOOR: .08, RESUME: .7, SUN: .012 };   /* SUN: what a whole panel gives per second standing in the field in daylight (the bay's post gives .020: camp_start.js CHARGE.sun) */
function power(charge, o) {
  o = o || {};
  if (o.sunning) return charge >= POWER.RESUME ? 'work' : 'sun';
  if (!(charge >= POWER.FLOOR)) return 'stop';
  if (charge < POWER.LOW) return 'low';
  return 'work';
}
const sunRate = (panel, daylight) => daylight ? POWER.SUN * (fin(panel) ? Math.max(0, panel) : 1) : 0;
/* can it get home on what it has? metres to go at speed v with drain per second of walking, and it must still be above FLOOR when it arrives */
const canHome = (charge, metres, v, drain) => fin(metres) && v > 0 && charge - metres / v * drain > POWER.FLOOR + .02;
const API = { create, power, sunRate, canHome, POWER, DEFAULT };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
root.LI_MOVER = API;
})(typeof window !== 'undefined' ? window : globalThis);

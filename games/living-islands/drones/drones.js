// DRONE SURVEY MODEL for The Gift (Living Islands). See ../DRONES.md.
// Pure logic: no page, no 3D, no timers, no random, no wall clock. A drone is a real thing in this model:
// it sits on a pad at the camp, launches (a climb), flies in straight legs at a fixed speed, spends battery for
// every second it flies or hovers, hovers over a spot for a real survey time, flies home, lands, and ONLY THEN
// do its measurements reach the map (it uploads on the pad). Cells no drone has covered stay unknown (fog).
// A refused order says why in plain words and changes nothing and logs nothing. Every state change writes one
// log entry, numbered 1, 2, 3 with no gaps. snapshot() / restoreFleet() round-trip and reject corrupt data.
// The weather arrives as an explicit `env` (rain, wind in m/s, dark): a drone in the air that meets bad weather
// turns for home at once; one on the pad stays there. Time only moves when advance(dt, env) is called.
(function (root) {
  'use strict';
  const CFG = {
    speed: 4,          // m/s along the ground, in the air (a real, stated speed)
    climb: 2,          // m/s straight up or down
    agl: 6,            // m above the ground at cruise and while surveying
    flyDrain: 0.02,    // battery fraction per second of flight (0.005 per metre)
    climbDrain: 0.02,  // per second of climbing
    descDrain: 0.008,  // per second of landing
    hoverDrain: 0.008, // per second hovering over a spot
    chargeRate: 0.02,  // per second on the pad (empty to full in 50 s)
    reserve: 0.15,     // the battery a drone must still have when it lands
    link: 28,          // m: the radio link reaches this far from the pad, no further
    foot: 4.6,         // m: a survey covers every cell whose centre is within this of the spot
    uploadT: 2,        // s on the pad to send the data
    windMax: 8,        // m/s: more wind than this and a drone stays down (or turns for home)
    survey: { routes: 3, soil: 6, water: 3, everything: 9 }  // s hovering at each spot
  };
  const EPS = 1e-9;
  const PURPOSES = ['routes', 'soil', 'water', 'everything'];
  const NEED = { routes: ['routes'], soil: ['soil'], water: ['water'], everything: ['routes', 'soil', 'water'] };
  const SURFACES = ['grass', 'sand', 'bare', 'shingle'];
  const SOILS = ['sand', 'topsoil', 'clay', 'gravel'];
  const PHASES = ['pad', 'climb', 'fly', 'survey', 'home', 'descend', 'upload'];
  const LOG_TYPES = ['create', 'order', 'launch', 'arrive', 'survey', 'abort', 'land', 'upload', 'charged', 'campaign'];
  const SAY = { routes: 'Looking at the ground', soil: 'Soil sample', water: 'Checking the water', everything: 'Checking everything' };

  const cp = (o) => JSON.parse(JSON.stringify(o));
  const isInt = (n) => typeof n === 'number' && Number.isInteger(n);
  const isNum = (n) => typeof n === 'number' && isFinite(n);
  const fail = (m) => { throw new Error(m); };
  const sameKeys = (o, keys) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).sort().join() === keys.slice().sort().join();
  const r6 = (v) => Math.round(v * 1e6) / 1e6;
  const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

  // ---------------------------------------------------------------- pure rules (energy and weather)
  const legCost = (m) => m / CFG.speed * CFG.flyDrain;                 // battery to fly m metres
  const climbCost = () => CFG.agl / CFG.climb * CFG.climbDrain;        // battery to climb to cruise height
  const landCost = (agl) => agl / CFG.climb * CFG.descDrain;           // battery to land from a height
  const hoverCost = (purpose) => CFG.survey[purpose] * CFG.hoverDrain; // battery to hover and survey one spot
  const returnCost = (m, agl) => legCost(m) + landCost(agl === undefined ? CFG.agl : agl);   // battery to get home from m metres out
  function envOf(e) {
    e = e || {};
    return { rain: !!e.rain, wind: isNum(e.wind) && e.wind > 0 ? e.wind : 0, dark: !!e.dark };
  }
  function weatherWhy(e) {   // the first reason a drone may not fly, or null. Order: rain, wind, dark.
    e = envOf(e);
    if (e.rain) return { code: 'weather', why: 'Too wet to fly. Wait for the rain to stop.' };
    if (e.wind > CFG.windMax) return { code: 'weather', why: 'Too windy to fly. ' + Math.round(e.wind) + ' m/s. The limit is ' + CFG.windMax + '.' };
    if (e.dark) return { code: 'dark', why: 'Too dark to fly. Drones fly by day.' };
    return null;
  }
  // footprint: the cells a survey over (x, z) covers
  function footprint(at, x, z) {
    const out = [], c = at.cell;
    for (let j = 0; j < at.n; j++) for (let i = 0; i < at.n; i++) if (dist(x, z, at.x0 + (i + .5) * c, at.z0 + (j + .5) * c) <= CFG.foot + 1e-9) out.push(j * at.n + i);
    return out;
  }
  const centre = (at, k) => ({ x: at.x0 + ((k % at.n) + .5) * at.cell, z: at.z0 + (Math.floor(k / at.n) + .5) * at.cell });
  const cellOf = (at, x, z) => { const i = Math.floor((x - at.x0) / at.cell), j = Math.floor((z - at.z0) / at.cell); return i < 0 || j < 0 || i >= at.n || j >= at.n ? -1 : j * at.n + i; };
  // the survey spots of an island sweep: a lattice 3 cells apart (a spot covers 3 x 3 cells), walked row by row, back and forth
  function lattice(n) {
    const idx = []; for (let i = 1; i < n; i += 3) idx.push(i);
    if (!idx.length) idx.push(0); else if (idx[idx.length - 1] < n - 2) idx.push(n - 1);
    const out = [];
    idx.forEach((j, r) => { const row = r % 2 ? idx.slice().reverse() : idx; row.forEach((i) => out.push(j * n + i)); });
    return out;
  }
  // what a survey of this purpose over those cells reads off the real ground
  function measure(t, purpose) {
    const out = {};
    if (purpose === 'routes') { out.slope = t.slope; out.wetness = t.wetness; out.protectedHabitat = t.protectedHabitat; out.surface = t.surface; }
    if (purpose === 'soil') { out.kind = t.soil.kind; out.depthCm = t.soil.depthCm; }
    if (purpose === 'water') { out.wetness = t.wetness; out.heightM = r6(t.h); out.floods = t.h < 1.3; }
    return out;
  }
  const unknownFor = (K, purpose) => (cell) => NEED[purpose].some((p) => !(K[cell] && K[cell][p]));   // does this cell still lack something this purpose needs?

  // the squares a route may start on: the start itself, or - when it is on a path already - its free neighbours (a cell is never on two paths)
  function startsOf(grid, from, taken) {
    const w = grid.w;
    if (!isInt(from) || from < 0 || from >= w * grid.h) return [];
    if (taken.indexOf(from) < 0) return [from];
    const x = from % w, nb = [];
    if (from - w >= 0) nb.push(from - w);
    if (x > 0) nb.push(from - 1);
    if (x < w - 1) nb.push(from + 1);
    if (from + w < w * grid.h) nb.push(from + w);
    return nb.filter((k) => taken.indexOf(k) < 0);
  }
  // the cheapest plan from any of the starts (then fewer cells, then the lower start), or null
  function bestPlan(Rt, grid, starts, to, avoid) {
    let best = null;
    starts.forEach((s) => {
      if (s === to) return;
      const r = Rt.planRoute(grid, s, to, { avoid }); if (!r.ok) return;
      if (!best || r.cost < best.cost || (r.cost === best.cost && r.cells.length < best.cells.length)) best = { from: s, cells: r.cells, cost: r.cost };
    });
    return best;
  }

  // the longest a drone can honestly still have to wait in its phase
  function maxLeft(d) {
    const m = d.mission;
    if (d.phase === 'pad') return d.charging ? (1 - d.battery) / CFG.chargeRate : 0;
    if (d.phase === 'climb') return CFG.agl / CFG.climb;
    if (d.phase === 'fly' || d.phase === 'home') return dist(d.x, d.z, d.phase === 'home' ? d.hx : d.tx, d.phase === 'home' ? d.hz : d.tz) / CFG.speed;
    if (d.phase === 'survey') return m && CFG.survey[m.purpose] !== undefined ? CFG.survey[m.purpose] : 0;
    if (d.phase === 'descend') return d.agl / CFG.climb;
    return CFG.uploadT;
  }

  // ---------------------------------------------------------------- the one rule set used by create and restore
  function validate(S) {
    if (!S || typeof S !== 'object' || S.version !== 1) fail('bad snapshot');
    if (!sameKeys(S, ['version', 'at', 'pad', 'truth', 'known', 'drones', 'campaigns', 'orders', 'sorties', 't', 'log'])) fail('bad snapshot: unexpected or missing fields');
    const at = S.at;
    if (!sameKeys(at, ['x0', 'z0', 'cell', 'n']) || !isNum(at.x0) || !isNum(at.z0) || !isNum(at.cell) || at.cell <= 0 || !isInt(at.n) || at.n < 1 || at.n > 16) fail('bad map');
    const N = at.n * at.n;
    if (!sameKeys(S.pad, ['x', 'z']) || !isNum(S.pad.x) || !isNum(S.pad.z)) fail('bad pad');
    if (!Array.isArray(S.truth) || S.truth.length !== N) fail('the ground needs exactly ' + N + ' cells');
    S.truth.forEach((c, i) => {
      if (!sameKeys(c, ['slope', 'wetness', 'protectedHabitat', 'surface', 'h', 'soil'])) fail('ground cell ' + i + ' has the wrong fields');
      if (!isInt(c.slope) || c.slope < 0 || c.slope > 100 || !isInt(c.wetness) || c.wetness < 0 || c.wetness > 3 || typeof c.protectedHabitat !== 'boolean' || SURFACES.indexOf(c.surface) < 0 || !isNum(c.h)) fail('ground cell ' + i + ' has a bad value');
      if (!sameKeys(c.soil, ['kind', 'depthCm']) || SOILS.indexOf(c.soil.kind) < 0 || !isInt(c.soil.depthCm) || c.soil.depthCm < 0 || c.soil.depthCm > 200) fail('ground cell ' + i + ' has a bad soil');
    });
    if (!isNum(S.t) || S.t < 0) fail('bad time');
    if (!isInt(S.orders) || S.orders < 0 || !isInt(S.sorties) || S.sorties < 0) fail('bad counts');
    if (!Array.isArray(S.known) || S.known.length !== N) fail('the map needs exactly ' + N + ' entries');
    S.known.forEach((k, i) => {
      if (k === null) return;
      if (!k || typeof k !== 'object' || Array.isArray(k) || !Object.keys(k).length) fail('map cell ' + i + ' is empty but not unknown');
      Object.keys(k).forEach((p) => {
        if (['routes', 'soil', 'water'].indexOf(p) < 0) fail('map cell ' + i + ' has an unknown reading ' + p);
        const rec = k[p], want = measure(S.truth[i], p);
        if (!rec || typeof rec !== 'object' || typeof rec.by !== 'string' || !isInt(rec.sortie) || rec.sortie < 1 || !isNum(rec.t)) fail('map cell ' + i + ' ' + p + ' has no witness');
        Object.keys(want).forEach((f) => { if (rec[f] !== want[f]) fail('map cell ' + i + ' ' + p + ' ' + f + ' is not what the ground holds'); });
        if (Object.keys(rec).length !== Object.keys(want).length + 3) fail('map cell ' + i + ' ' + p + ' has extra fields');
      });
    });
    if (!Array.isArray(S.drones) || S.drones.length < 1) fail('bad drones');
    const ids = new Set(), campIds = new Set();
    if (!Array.isArray(S.campaigns)) fail('bad campaigns');
    S.campaigns.forEach((c) => {
      if (!sameKeys(c, ['id', 'purpose', 'queue', 'total', 'abandoned', 'status', 'started', 'ended', 'stopped']) || campIds.has(c.id) || PURPOSES.indexOf(c.purpose) < 0) fail('bad campaign');
      campIds.add(c.id);
      if ((c.status !== 'active' && c.status !== 'done') || typeof c.stopped !== 'boolean') fail('bad campaign state');
      if (c.status === 'done' && c.queue.length) fail('a finished campaign still has spots to fly');
      if (!Array.isArray(c.queue) || !isInt(c.total) || !isInt(c.abandoned) || c.abandoned < 0) fail('bad campaign counts');
      c.queue.forEach((q) => { if (!sameKeys(q, ['cell', 'x', 'z']) || !isInt(q.cell) || q.cell < 0 || q.cell >= N) fail('bad campaign spot'); });
    });
    S.drones.forEach((d) => {
      if (!sameKeys(d, ['id', 'name', 'x', 'z', 'hx', 'hz', 'agl', 'battery', 'phase', 'left', 'tx', 'tz', 'mission', 'carry', 'campaign', 'sortie', 'charging']) || typeof d.id !== 'string' || ids.has(d.id)) fail('bad or duplicate drone');
      ids.add(d.id);
      if (PHASES.indexOf(d.phase) < 0) fail('drone ' + d.id + ' has a bad phase');
      if (!isNum(d.hx) || !isNum(d.hz) || dist(d.hx, d.hz, S.pad.x, S.pad.z) > 2) fail('drone ' + d.id + ' has a parking spot away from the pad');
      if (!isNum(d.x) || !isNum(d.z) || !isNum(d.agl) || d.agl < -EPS || d.agl > CFG.agl + EPS) fail('drone ' + d.id + ' has a bad place');
      if (!isNum(d.battery) || d.battery < -EPS || d.battery > 1 + EPS) fail('drone ' + d.id + ' has a bad battery');
      if (!(isNum(d.left) && d.left >= 0) && d.left !== null) fail('drone ' + d.id + ' has a bad timer');   // null stands for "no end" (JSON has no Infinity)
      if (!isNum(d.tx) || !isNum(d.tz)) fail('drone ' + d.id + ' has a bad target');
      if (d.phase !== 'pad' && d.left === null) fail('drone ' + d.id + ' is in the air with a timer that never ends');
      if (d.left !== null && d.left > maxLeft(d) + 1e-6) fail('drone ' + d.id + ' has a timer longer than its phase can last');
      if (d.campaign !== null && !campIds.has(d.campaign)) fail('drone ' + d.id + ' follows an unknown campaign');
      if (typeof d.charging !== 'boolean' || !isInt(d.sortie) || d.sortie < 0) fail('drone ' + d.id + ' has bad counts');
      if (!Array.isArray(d.carry)) fail('bad carried data');
      d.carry.forEach((q) => { if (!sameKeys(q, ['cell', 'purpose', 'sortie', 't']) || !isInt(q.cell) || q.cell < 0 || q.cell >= N || PURPOSES.indexOf(q.purpose) < 0) fail('bad carried reading'); });
      if (d.phase === 'pad') {
        if (d.mission !== null || d.agl > EPS || dist(d.x, d.z, d.hx, d.hz) > 1e-6 || d.carry.length) fail('drone ' + d.id + ' is on the pad but is not');
      } else {
        if (!sameKeys(d.mission, ['order', 'campaign', 'purpose', 'stops', 'i', 'sortie', 'abort']) || PURPOSES.indexOf(d.mission.purpose) < 0 || !Array.isArray(d.mission.stops) || !isInt(d.mission.i) || d.mission.i < 0 || d.mission.i > d.mission.stops.length) fail('drone ' + d.id + ' is in the air with no mission');
        d.mission.stops.forEach((q) => { if (!sameKeys(q, ['cell', 'x', 'z']) || !isInt(q.cell) || q.cell < 0 || q.cell >= N) fail('bad mission spot'); const c = centre(at, q.cell); if (!isNum(q.x) || !isNum(q.z) || dist(q.x, q.z, c.x, c.z) > 1e-6) fail('a mission spot is not on its square'); });
        if (d.battery < -EPS) fail('drone ' + d.id + ' has a flat battery in the air');
        // the one rule that keeps a drone out of the sea: in the air it always holds the battery to get home, plus the reserve
        if (d.phase !== 'upload' && d.battery + 1e-7 < returnCost(dist(d.x, d.z, d.hx, d.hz), d.agl) + CFG.reserve + (d.phase === 'survey' ? d.left * CFG.hoverDrain : 0)) fail('drone ' + d.id + ' cannot get home on its battery');
      }
      if (d.charging && d.phase !== 'pad' && d.phase !== 'upload') fail('drone ' + d.id + ' charges in the air');
    });
    if (!Array.isArray(S.log)) fail('bad log');
    S.log.forEach((e, i) => { if (!e || typeof e !== 'object' || e.n !== i + 1 || LOG_TYPES.indexOf(e.type) < 0 || typeof e.text !== 'string' || !e.text.trim() || !isNum(e.t)) fail('bad log at ' + (i + 1)); });
  }

  // ---------------------------------------------------------------- the fleet
  function createFleet(a) {
    if (!a || typeof a !== 'object') fail('createFleet: arguments missing');
    if (typeof a.cause !== 'string' || !a.cause.trim()) fail('createFleet: a named cause is required');
    const count = a.drones === undefined ? 2 : a.drones;
    if (!isInt(count) || count < 1 || count > 6) fail('createFleet: 1 to 6 drones');
    const S = { version: 1, at: cp(a.at), pad: cp(a.pad), truth: cp(a.truth), known: [], drones: [], campaigns: [], orders: 0, sorties: 0, t: 0, log: [] };
    S.known = S.truth.map(() => null);
    for (let i = 0; i < count; i++) {   // each drone has its own parking spot round the pad centre (1.3 m out)
      const an = Math.PI / 4 + i * 2 * Math.PI / count, hx = r6(S.pad.x + (count > 1 ? 1.3 * Math.sin(an) : 0)), hz = r6(S.pad.z + (count > 1 ? 1.3 * Math.cos(an) : 0));
      S.drones.push({ id: 'D' + (i + 1), name: 'Drone ' + (i + 1), x: hx, z: hz, hx, hz, agl: 0, battery: 1, phase: 'pad', left: null, tx: hx, tz: hz, mission: null, carry: [], campaign: null, sortie: 0, charging: false });
    }
    S.log.push({ n: 1, t: 0, type: 'create', text: count + ' drones on the pad. ' + a.cause.trim() });
    validate(S);
    return build(S);
  }
  const restoreFleet = (snap) => { const S = cp(snap); validate(S); return build(S); };

  function build(S) {
    const note = (type, text, extra) => { S.log.push(Object.assign({ n: S.log.length + 1, t: r6(S.t), type, text }, extra || {})); };
    const D = (id) => S.drones.find((d) => d.id === id);
    const pct = (b) => Math.round(b * 100);
    const unknown = (purpose) => unknownFor(S.known, purpose);
    const left = (d) => (d.left === null ? Infinity : d.left);

    // --- planning: the spots a drone can take in one sortie from a battery, with the reserve kept at every spot
    function plan(battery, stops, purpose, home) {
      let b = battery - climbCost(), px = home.x, pz = home.z; const list = [];
      for (const s of stops) {
        const b2 = b - legCost(dist(px, pz, s.x, s.z)) - hoverCost(purpose);
        if (b2 - returnCost(dist(s.x, s.z, home.x, home.z)) < CFG.reserve - 1e-9) break;
        list.push(s); b = b2; px = s.x; pz = s.z;
      }
      return list;
    }
    const tripNeed = (stop, purpose, home) => climbCost() + legCost(dist(home.x, home.z, stop.x, stop.z)) + hoverCost(purpose) + returnCost(dist(stop.x, stop.z, home.x, home.z)) + CFG.reserve;

    // --- phases
    function enter(d, ph) {
      d.phase = ph;
      if (ph === 'pad') { d.agl = 0; d.x = d.hx; d.z = d.hz; d.tx = d.hx; d.tz = d.hz; d.charging = d.battery < 1 - EPS; d.left = d.charging ? (1 - d.battery) / CFG.chargeRate : null; }
      else if (ph === 'climb') { d.charging = false; d.left = (CFG.agl - d.agl) / CFG.climb; }
      else if (ph === 'fly') { const s = d.mission.stops[d.mission.i]; d.tx = s.x; d.tz = s.z; d.left = dist(d.x, d.z, s.x, s.z) / CFG.speed; }
      else if (ph === 'survey') d.left = CFG.survey[d.mission.purpose];
      else if (ph === 'home') { d.tx = d.hx; d.tz = d.hz; d.left = dist(d.x, d.z, d.hx, d.hz) / CFG.speed; }
      else if (ph === 'descend') { d.x = d.hx; d.z = d.hz; d.left = d.agl / CFG.climb; }
      else if (ph === 'upload') { d.charging = d.battery < 1 - EPS; d.left = CFG.uploadT; }
    }
    function launch(d, mission, text) {
      d.mission = mission; d.sortie = d.sortie + 1; S.sorties++; mission.sortie = S.sorties;
      note('launch', d.name + ' takes off. ' + text, { drone: d.id });
      enter(d, 'climb');
    }
    function step(d, s) {   // spend s seconds in the current phase (s never passes the end of the phase)
      const ph = d.phase;
      if (ph === 'pad' || ph === 'upload') { if (d.charging) d.battery = Math.min(1, d.battery + CFG.chargeRate * s); }
      else if (ph === 'climb') { d.agl = Math.min(CFG.agl, d.agl + CFG.climb * s); d.battery -= CFG.climbDrain * s; }
      else if (ph === 'fly' || ph === 'home') {
        const dx = d.tx - d.x, dz = d.tz - d.z, dd = Math.hypot(dx, dz), mv = Math.min(dd, CFG.speed * s);
        if (dd > 0) { d.x += dx / dd * mv; d.z += dz / dd * mv; }
        d.battery -= CFG.flyDrain * s;
      } else if (ph === 'survey') d.battery -= CFG.hoverDrain * s;
      else if (ph === 'descend') { d.agl = Math.max(0, d.agl - CFG.climb * s); d.battery -= CFG.descDrain * s; }
      if (d.left !== null) d.left = Math.max(0, d.left - s);
    }
    function backToQueue(d, why) {   // spots not yet surveyed go back to the front of their sweep
      const m = d.mission, rest = m.stops.slice(m.i);
      if (m.campaign !== null) { const c = S.campaigns.find((q) => q.id === m.campaign); if (c && c.status === 'active') c.queue = rest.concat(c.queue); }
      m.stops = m.stops.slice(0, m.i); m.abort = why;   // the spots it did fly stay on its mission
    }
    function abort(d, why, say) {
      backToQueue(d, why);
      note('abort', d.name + ': ' + say, { drone: d.id });
      enter(d, 'home');
    }
    function closeCampaigns() {
      S.campaigns.forEach((c) => {
        if (c.status !== 'active' || c.queue.length) return;
        if (S.drones.some((d) => d.mission && d.mission.campaign === c.id)) return;
        c.status = 'done'; c.ended = r6(S.t);
        const word = c.stopped ? ' is stopped.' : ' is finished.';
        S.drones.forEach((d) => { if (d.campaign === c.id) d.campaign = null; });
        note('campaign', 'The ' + c.purpose + ' sweep' + word + (c.abandoned ? ' ' + c.abandoned + ' spots were too far.' : ''), { campaign: c.id });
      });
    }
    function complete(d) {
      const m = d.mission;
      if (d.phase === 'pad') { d.battery = 1; d.charging = false; d.left = null; note('charged', d.name + ' is fully charged.', { drone: d.id }); return; }
      if (d.phase === 'climb') { d.agl = CFG.agl; if (m.i < m.stops.length) enter(d, 'fly'); else enter(d, 'home'); return; }
      if (d.phase === 'fly') { d.x = d.tx; d.z = d.tz; note('arrive', d.name + ' is over the spot.', { drone: d.id }); enter(d, 'survey'); return; }
      if (d.phase === 'survey') {
        const s = m.stops[m.i], cells = footprint(S.at, s.x, s.z);
        cells.forEach((k) => NEED[m.purpose].forEach((p) => d.carry.push({ cell: k, purpose: p, sortie: m.sortie, t: r6(S.t) })));
        note('survey', d.name + ' surveyed ' + cells.length + ' squares. The data is in the drone.', { drone: d.id, cell: s.cell });
        m.i++;
        if (m.i < m.stops.length) enter(d, 'fly'); else enter(d, 'home');
        return;
      }
      if (d.phase === 'home') { d.x = d.hx; d.z = d.hz; enter(d, 'descend'); return; }
      if (d.phase === 'descend') { d.agl = 0; note('land', d.name + ' is on the pad. Battery ' + pct(d.battery) + '%.', { drone: d.id }); enter(d, 'upload'); return; }
      if (d.phase === 'upload') {   // the data reaches the map now, and not before
        let fresh = 0; const touched = new Set();
        d.carry.forEach((q) => {
          const rec = Object.assign(measure(S.truth[q.cell], q.purpose), { by: d.id, sortie: q.sortie, t: q.t });
          if (!S.known[q.cell]) S.known[q.cell] = {};
          if (!S.known[q.cell][q.purpose]) fresh++;
          S.known[q.cell][q.purpose] = rec; touched.add(q.cell);
        });
        note('upload', d.name + ' sent its data. ' + touched.size + ' squares on the map.' + (m && m.abort ? ' (A short trip.)' : ''), { drone: d.id, cells: touched.size, fresh });
        d.carry = []; d.mission = null; d.charging = false;
        enter(d, 'pad');
        closeCampaigns();
      }
    }
    // a drone on the pad that follows a sweep leaves when it is full and the weather allows it
    function tryLaunch(d, env) {
      if (d.phase !== 'pad' || d.campaign === null || d.battery < 1 - EPS || weatherWhy(env)) return;
      const c = S.campaigns.find((q) => q.id === d.campaign);
      if (!c || c.status !== 'active') { d.campaign = null; return; }
      const need = unknown(c.purpose);
      for (;;) {
        c.queue = c.queue.filter((q) => footprint(S.at, q.x, q.z).some(need));   // spots someone else already surveyed are dropped
        if (!c.queue.length) { d.campaign = null; closeCampaigns(); return; }
        const list = plan(d.battery, c.queue, c.purpose, { x: d.hx, z: d.hz });
        if (list.length) {
          c.queue = c.queue.slice(list.length);
          launch(d, { order: c.id, campaign: c.id, purpose: c.purpose, stops: list, i: 0, sortie: 0, abort: null }, list.length + ' spots, ' + c.purpose + '.');
          return;
        }
        c.queue.shift(); c.abandoned++;   // not even a full battery gets there
      }
    }

    const api = {
      // ---- the one way time passes
      advance(dt, env) {
        if (!isNum(dt) || dt < 0) fail('advance: dt must be a number of seconds, zero or more');
        env = envOf(env); const bad = weatherWhy(env);
        let rem = dt, guard = 0;
        while (guard++ < 200000) {
          S.drones.forEach((d) => { if (bad && (d.phase === 'climb' || d.phase === 'fly' || d.phase === 'survey')) abort(d, 'weather', (env.rain ? 'Rain.' : env.wind > CFG.windMax ? 'Too windy.' : 'It is getting dark.') + ' Coming home.'); });
          S.drones.forEach((d) => tryLaunch(d, env));
          let h = rem; S.drones.forEach((d) => { const l = left(d); if (l < h) h = l; });
          if (h > 0) { S.drones.forEach((d) => step(d, h)); S.t += h; rem -= h; }
          let did = false;
          S.drones.forEach((d) => { if (d.left !== null && d.left <= EPS) { complete(d); did = true; } });
          if (!did && rem <= EPS) break;
          if (!did && h === 0) break;
        }
        return api.drones();
      },
      // ---- orders. A refusal returns { ok: false, code, why } and changes nothing.
      order(a) {
        if (!a || typeof a !== 'object') fail('order: arguments missing');
        if (a.kind !== 'island' && a.kind !== 'spot') fail('order: kind is island or spot');
        if (PURPOSES.indexOf(a.purpose) < 0) return { ok: false, code: 'purpose', why: 'Pick what to find out: routes, soil, water or everything.' };
        const w = weatherWhy(a.env); if (w) return { ok: false, code: w.code, why: w.why };
        const idle = S.drones.filter((d) => d.phase === 'pad' && d.campaign === null);
        const joiners = S.drones.filter((d) => d.campaign === null);   // a drone that is away on a spot trip joins the sweep when it lands
        if (a.kind === 'spot') {
          if (!isInt(a.cell) || a.cell < 0 || a.cell >= S.truth.length) return { ok: false, code: 'cell', why: 'That is off the map.' };
          const c = centre(S.at, a.cell), dd = dist(S.pad.x, S.pad.z, c.x, c.z);
          if (dd > CFG.link) return { ok: false, code: 'too_far', why: 'Too far: ' + Math.round(dd) + ' m from the pad. The link reaches ' + CFG.link + ' m.' };
          if (!footprint(S.at, c.x, c.z).some(unknown(a.purpose))) return { ok: false, code: 'nothing_new', why: 'A drone has been there. Nothing new to find.' };
          if (!idle.length) return { ok: false, code: 'no_drone', why: S.drones.length > 1 ? 'Every drone is busy.' : 'The drone is busy.' };
          const best = idle.slice().sort((p, q) => q.battery - p.battery || (p.id < q.id ? -1 : 1))[0], stop = { cell: a.cell, x: c.x, z: c.z }, need = tripNeed(stop, a.purpose, { x: best.hx, z: best.hz });
          if (best.battery + EPS < need) return { ok: false, code: 'battery_low', why: best.name + ' is at ' + pct(best.battery) + '%. This trip needs ' + Math.ceil(need * 100) + '%. It is charging.' };
          S.orders++; note('order', 'Send a drone to a spot: ' + a.purpose + '.', { order: S.orders });
          launch(best, { order: S.orders, campaign: null, purpose: a.purpose, stops: [stop], i: 0, sortie: 0, abort: null }, '1 spot, ' + a.purpose + '.');
          return { ok: true, order: S.orders, drone: best.id };
        }
        // the island sweep
        if (S.campaigns.some((c) => c.status === 'active' && c.purpose === a.purpose)) return { ok: false, code: 'busy', why: 'That sweep is under way already.' };
        const need = unknown(a.purpose), reach = [];
        let far = 0;
        lattice(S.at.n).forEach((k) => { const c = centre(S.at, k); if (dist(S.pad.x, S.pad.z, c.x, c.z) > CFG.link) { far++; return; } if (footprint(S.at, c.x, c.z).some(need)) reach.push({ cell: k, x: c.x, z: c.z }); });
        if (!reach.length) return { ok: false, code: 'nothing_new', why: far ? 'Everything in reach is surveyed. The rest is too far.' : 'Everything is surveyed. Nothing new to find.' };
        if (!idle.length) return { ok: false, code: 'no_drone', why: S.drones.length > 1 ? 'Every drone is busy.' : 'The drone is busy.' };
        S.orders++; const cid = 'C' + S.orders;
        S.campaigns.push({ id: cid, purpose: a.purpose, queue: reach, total: reach.length, abandoned: 0, status: 'active', started: r6(S.t), ended: null, stopped: false });
        if (S.campaigns.length > 24) { const k = S.campaigns.findIndex((c) => c.status === 'done'); if (k >= 0) S.campaigns.splice(k, 1); }
        note('order', 'Survey the island: ' + a.purpose + '. ' + reach.length + ' spots.', { order: S.orders });
        joiners.forEach((d) => { d.campaign = cid; });
        S.drones.forEach((d) => tryLaunch(d, envOf(a.env)));
        return { ok: true, order: S.orders, campaign: cid, spots: reach.length, drones: joiners.map((d) => d.id) };
      },
      recall(env) {   // bring every drone in the air home now. Nothing happens if none is flying.
        let n = 0;
        S.drones.forEach((d) => { if (d.phase === 'climb' || d.phase === 'fly' || d.phase === 'survey') { abort(d, 'recalled', 'Called home.'); n++; } });
        S.campaigns.forEach((c) => { if (c.status === 'active') { c.queue = []; c.stopped = true; } });
        S.drones.forEach((d) => { if (d.phase === 'pad') d.campaign = null; });
        const homing = S.drones.filter((d) => d.phase === 'home' || d.phase === 'descend').length;   // already on their way back: that is not "nothing in the air"
        closeCampaigns();
        return { ok: n > 0 || homing > 0, n, homing };
      },
      // ---- what the page and the ledgers read (copies)
      drones() { return cp(S.drones); },
      drone(id) { const d = D(id); return d ? cp(d) : null; },
      known(k) { return S.known[k] ? cp(S.known[k]) : null; },
      knownAll() { return cp(S.known); },
      isKnown(k, purpose) { const r = S.known[k]; return !!(r && NEED[purpose || 'routes'].every((p) => r[p])); },
      coverage() {
        const o = { cells: S.truth.length, any: 0, routes: 0, soil: 0, water: 0, everything: 0, far: 0 };
        S.known.forEach((k) => { if (!k) return; o.any++; ['routes', 'soil', 'water'].forEach((p) => { if (k[p]) o[p]++; }); if (k.routes && k.soil && k.water) o.everything++; });
        const stops = lattice(S.at.n).map((k) => centre(S.at, k)).filter((c) => dist(S.pad.x, S.pad.z, c.x, c.z) <= CFG.link);
        const cover = new Set(); stops.forEach((c) => footprint(S.at, c.x, c.z).forEach((k) => cover.add(k)));
        o.far = S.truth.length - cover.size;   // cells no spot in link range covers: they stay fog for good
        return o;
      },
      campaigns() { return cp(S.campaigns); },
      progress() { const c = S.campaigns.filter((q) => q.status === 'active')[0]; return c ? { purpose: c.purpose, left: c.queue.length + S.drones.filter((d) => d.mission && d.mission.campaign === c.id).reduce((a, d) => a + d.mission.stops.length - d.mission.i, 0), total: c.total } : null; },
      pad() { return cp(S.pad); },
      at() { return cp(S.at); },
      time() { return S.t; },
      cfg() { return cp(CFG); },
      cellAt(x, z) { return cellOf(S.at, x, z); },
      centreOf(k) { return centre(S.at, k); },
      // the one line a drone shows: short, plain
      say(id, env) {
        const d = D(id); if (!d) fail('say: no drone ' + id);
        const m = d.mission, rest = () => Math.ceil(left(d));
        if (d.phase === 'climb') return 'Taking off.';
        if (d.phase === 'fly') return 'Flying out. ' + Math.ceil(dist(d.x, d.z, d.tx, d.tz)) + ' m to go.';
        if (d.phase === 'survey') return SAY[m.purpose] + '. ' + rest() + ' s left.';
        if (d.phase === 'home') return (m && m.abort ? (m.abort === 'weather' ? 'Bad weather. ' : '') : '') + 'Coming home. ' + Math.ceil(dist(d.x, d.z, d.hx, d.hz)) + ' m to go.';
        if (d.phase === 'descend') return 'Landing.';
        if (d.phase === 'upload') return 'Sending the data.';
        const w = weatherWhy(env);
        if (d.campaign !== null) return w ? 'Waiting. ' + w.why.split('.')[0] + '.' : d.battery < 1 - EPS ? 'Charging for the next trip. ' + pct(d.battery) + '%.' : 'Ready for the next trip.';
        return d.battery < 1 - EPS ? 'Charging. ' + pct(d.battery) + '%.' : 'Ready on the pad.';
      },
      // ---- the witness the ledgers ask for. A drone that really surveyed the cells gives it; nobody else does.
      routeWitness(cells) {
        if (!Array.isArray(cells) || !cells.length) return { ok: false, why: 'No cells to check.' };
        const by = new Set();
        for (const k of cells) {
          const r = S.known[k] && S.known[k].routes;
          if (!r) return { ok: false, why: 'No drone has surveyed cell ' + k + ' for routes.' };
          by.add(r.by);
        }
        return { ok: true, witness: { surveyorAtSite: true }, by: Array.from(by).sort(), sorties: Array.from(new Set(cells.map((k) => S.known[k].routes.sortie))).sort((a, b) => a - b) };
      },
      soilWitness(cell) {   // only the one fact a drone can know about the ground. Contact, reach and tool facts stay with the physical layer.
        const r = S.known[cell] && S.known[cell].soil;
        if (!r) return { ok: false, why: 'No drone has taken a soil sample at cell ' + cell + '.' };
        return { ok: true, witness: { groundExcavatable: true }, by: r.by, sample: { kind: r.kind, depthCm: r.depthCm } };
      },
      // the cell the soil ledger (../soil/soil.js) would hold for a drone-sampled cell: dry mass in kg for 1 m x 1 m. Only sampled cells give one.
      soilMass(cell) {
        const r = S.known[cell] && S.known[cell].soil;
        if (!r) return null;
        const per = { sand: 1500, topsoil: 1100, clay: 1500, gravel: 1600 }, mass = { topsoil: 0, clay: 0, sand: 0, gravel: 0, rubble: 0, bedrock: 1300 };
        mass[r.kind] = Math.round(per[r.kind] * r.depthCm / 100);
        return mass;
      },
      // the routes the drones' own data allows: cheapest legal route over cells a drone surveyed for routes. opts.places = [{id, name, cell}], from = a cell, avoid = cells to keep off.
      // If `from` is on a path already (the yard cell after the first job) a route starts on the cheapest free square beside it: a cell is never on two paths.
      routes(from, places, avoid) {
        const Rt = typeof module !== 'undefined' && module.exports ? require('../paths/route.js') : root.Paths.route;
        const n = S.at.n, cells = S.truth.map((t, k) => { const r = S.known[k] && S.known[k].routes; return r ? { slope: r.slope, wetness: r.wetness, protectedHabitat: r.protectedHabitat, surface: r.surface } : { slope: 0, wetness: 0, protectedHabitat: false, surface: 'grass' }; });
        const hide = []; for (let k = 0; k < cells.length; k++) if (!(S.known[k] && S.known[k].routes)) hide.push(k);
        const taken = (avoid || []).filter((k) => hide.indexOf(k) < 0), avoidAll = hide.concat(taken), out = [];
        if (!isInt(from) || from < 0 || from >= n * n) return out;
        const grid = { w: n, h: n, cells }, starts = startsOf(grid, from, taken);
        (places || []).forEach((p) => {
          if (!isInt(p.cell) || p.cell < 0 || p.cell >= n * n || p.cell === from) return;
          const best = bestPlan(Rt, grid, starts, p.cell, avoidAll);
          if (best) out.push({ id: p.id, name: p.name, from: best.from, to: p.cell, cells: best.cells, cost: best.cost, steps: best.cells.length });
        });
        return out;
      },
      // Build a drone-found route as a job in the paths ledger (../paths/paths.js). It plans on SURVEYED ground only (the ground routes() uses) and tells the ledger
      // to keep off the fog, so the job is the route the list showed and every cell of it was surveyed by a drone. If the way needs fog, say so and touch nothing.
      // grid = the real ground as a paths grid { w, h, cells }; ledger = a paths ledger. Only a drone's measurements give the survey witness.
      makeJob(ledger, grid, from, to) {
        const Rt = typeof module !== 'undefined' && module.exports ? require('../paths/route.js') : root.Paths.route;
        const owned = []; ledger.segments().forEach((sg) => sg.cells.forEach((c) => owned.push(c.cell)));
        if (owned.indexOf(to) >= 0) return { ok: false, why: 'That route is on a path already.' };
        const starts = startsOf(grid, from, owned);
        if (!starts.length) return { ok: false, why: owned.indexOf(from) >= 0 ? 'Every side of the yard has a path already. No room for another.' : 'That start is off the map.' };
        const fog = []; for (let k = 0; k < S.truth.length; k++) if (!(S.known[k] && S.known[k].routes) && owned.indexOf(k) < 0) fog.push(k);
        const plan = bestPlan(Rt, grid, starts, to, owned.concat(fog));
        if (!plan) return { ok: false, why: bestPlan(Rt, grid, starts, to, owned) ? 'The way is still in the fog. Survey more first.' : 'No safe way between them.' };
        if (plan.cells.length > 12) return { ok: false, why: 'Too far. A path is up to 12 steps.' };
        const w = api.routeWitness(plan.cells);
        if (!w.ok) return { ok: false, why: 'The way is still in the fog. Survey more first.' };
        const name = 'path' + (ledger.paths().length + 1);
        try {
          ledger.survey({ path: name, from: plan.from, to, cause: 'A drone surveyed this route: ' + w.by.join(' and ') + ', trips ' + w.sorties.join(', '), witness: w.witness });
          const r = ledger.legalRoute({ path: name, cause: 'Cheapest legal route over cells the drones surveyed', avoid: fog });
          return { ok: true, path: name, from: plan.from, cells: r.cells, segments: r.segments, cost: r.cost, by: w.by };
        } catch (e) { return { ok: false, why: 'The path book said no. Nothing was changed.' }; }
      },
      log() { return cp(S.log); },
      snapshot() { return cp(S); },
      size() { return S.log.length; }
    };
    api._S = S;
    return api;
  }

  // the pure NEXT GOAL rules for the drone map, used by menu.js through the page hook. First match wins. Only at stage 'done' (the quiet time after the first day).
  // x = { stage, dark, out (drones in the air), known (cells surveyed), found (routes a drone found that can be built), jobs (route jobs made), more (ground in reach is still unsurveyed) }
  const GOAL_RULES = [
    { id: 'D01', when: (x) => x.stage === 'done' && !!x.dark, text: () => 'Drones fly by day. Wait for light.' },
    { id: 'D02', when: (x) => x.stage === 'done' && x.out > 0, text: () => 'A drone is out. Watch the map.' },
    { id: 'D03', when: (x) => x.stage === 'done' && x.jobs > 0, text: (x) => 'Your path waits for a robot.' + (x && x.found > 0 ? ' Build another route.' : x && x.more ? ' Survey more ground.' : '') },
    { id: 'D04', when: (x) => x.stage === 'done' && x.found > 0, text: () => 'A drone found a route. Build it.' },
    { id: 'D05', when: (x) => x.stage === 'done' && x.known > 0, text: () => 'No route yet. Survey more ground.' },
    { id: 'D06', when: (x) => x.stage === 'done', text: () => 'Send a drone to survey.' }
  ];
  function nextGoal(x) {
    for (const r of GOAL_RULES) { let ok = false; try { ok = !!r.when(x || {}); } catch (e) { ok = false; } if (ok) return { id: r.id, text: r.text(x || {}) }; }
    return null;
  }

  // the words under the route list of the map. x = { found (routes listed), jobs (route jobs made), free (places with no path yet), sides (free squares beside the yard, or -1 if the yard is free), reach (squares a drone can see, in all), seen (squares surveyed) }
  // Only says what is true: it never says "send drones" when every square in reach is surveyed, and never "no route" as if nothing was built when the paths are all used.
  function routeHint(x) {
    x = x || {};
    if (x.found > 0) return { head: 'Routes the drones found', fine: '' };
    if (x.jobs > 0 && x.sides === 0) return { head: 'No more routes.', fine: 'Every side of the yard has a path already. No room for another.' };
    if (x.jobs > 0 && x.free === 0) return { head: 'Every place has a path.', fine: 'There is no place left to build a route to.' };
    if (x.reach > 0 && x.seen >= x.reach) return { head: 'No route found.', fine: 'All the ground in reach is surveyed. Steep or wet ground is in the way.' };
    return { head: 'No route found yet.', fine: 'A route needs drone data all along it. Send drones to survey the ground between the yard and a place.' };
  }

  const api = { CFG, PURPOSES, NEED, PHASES, GOAL_RULES, createFleet, restoreFleet, nextGoal, routeHint, startsOf, footprint, lattice, centre, cellOf, weatherWhy, legCost, climbCost, landCost, hoverCost, returnCost, measure, envOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LI_DRONES = Object.assign(root.LI_DRONES || {}, api);
})(typeof window !== 'undefined' ? window : globalThis);

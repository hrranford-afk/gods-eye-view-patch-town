// TEAM CARRY LEDGER for The Gift (Living Islands), G2.1 groundwork.
// Pure logic: one load, one team job (one custody record), many named support anchors. No page, no 3D, no timers, no random.
// Physical facts (support engaged, anchors aligned, route swept clear, destination support, battery, distance) come in as an explicit `witness`.
(function () {
  'use strict';
  const PHASES = ['request', 'approach', 'align', 'engage', 'lift', 'carry', 'align_dest', 'lower', 'release', 'return'];
  const ADVANCE_PHASES = ['approach', 'align', 'engage', 'lift', 'carry', 'align_dest', 'lower', 'return'];
  const STATUSES = ['active', 'paused', 'setdown', 'done', 'aborted'];
  const LIVE = ['active', 'paused', 'setdown'];
  const KINDS = ['beam', 'plank', 'pipe', 'crate'];
  const TOOL_IDS = ['jaw', 'grapple', 'saddle', 'fork', 'basket', 'hook', 'magnet', 'clamp', 'suction', 'cradle'];
  const TOOLS_FOR = { beam: ['saddle', 'grapple', 'fork'], plank: ['jaw', 'grapple', 'saddle', 'fork'], pipe: ['saddle', 'cradle'], crate: ['fork', 'basket'] };
  const FAULTS = ['battery', 'traction'];
  const NEAR = 1.0;               // a support must be this close to its anchor before the team may start
  const ANCHOR_TOL = 0.05;        // tool anchor to object anchor
  const POSE_TOL = 0.05;          // carrier to the target derived from the shared pose
  const BATTERY_LIFT = 0.2;
  const BATTERY_MOVE = 0.1;
  const SOLO_LENGTH = 2.0;        // a load longer than this needs at least two named supports
  const SWEPT_MARGIN = 0.25;
  const MAX_LOWER_DISTANCE = 2.0; // the team can only lower to a support this close
  const PLAYER_MAX_CAPACITY = 1.5;
  const PLAYER_MAX_SPEED = 0.5;
  const EPS = 1e-9;
  const ID = /^[A-Za-z0-9_-]+$/;
  const IPI = (p) => PHASES.indexOf(p);
  const P_LIFT = IPI('lift'), P_CARRY = IPI('carry'), P_ALIGN_DEST = IPI('align_dest'), P_LOWER = IPI('lower'), P_RELEASE = IPI('release'), P_ENGAGE = IPI('engage');
  const WHY = {
    sweptClear: 'the route is not clear for the whole load', routeClear: 'the route is not clear', supportEngaged: 'the support is not engaged',
    holdActionVisible: 'the visible hold action is not happening', toolLocked: 'the tool is not locked', gripContact: 'there is no grip contact',
    destSupport: 'there is no support at the destination', stableTarget: 'the target is not stable', levelOk: 'the load is not level',
    supportedWhileLowering: 'the load would not stay supported while lowering', siteReachable: 'that support is not reachable',
    tractionOk: 'traction is not confirmed', faultCleared: 'the fault is not cleared', loadSecured: 'the load is not secured', capacityOk: 'the support cannot take its share'
  };
  const cp = (o) => JSON.parse(JSON.stringify(o));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const isId = (s) => typeof s === 'string' && ID.test(s);
  const isNum = (n) => typeof n === 'number' && isFinite(n);
  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const fail = (m) => { throw new Error(m); };
  const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

  // swept footprint of the combined load: straight needs the width, a turn needs the whole swing of the length
  function sweptWidth(load, hasTurns, carrierWidths) {
    const w = Math.max(load.width, Math.max.apply(null, (carrierWidths || []).concat([0])));
    return (hasTurns ? Math.sqrt(load.length * load.length + w * w) : w) + 2 * SWEPT_MARGIN;
  }

  function needTrue(w, keys, label, who) {
    for (const k of keys) {
      if (!has(w, k)) fail(label + ': ' + who + 'witness ' + k + ' is missing');
      if (w[k] !== true) fail(label + ': ' + who + 'witness ' + k + ' is ' + (w[k] === false ? 'false' : 'unknown') + ', not true' + (WHY[k] ? ' (' + WHY[k] + ')' : ''));
    }
  }
  function needNum(w, key, mode, limit, label, who) {
    if (!has(w, key) || !isNum(w[key])) fail(label + ': ' + who + 'witness ' + key + ' is missing or unknown');
    if (mode === 'min' && w[key] < limit) fail(label + ': ' + who + key + ' ' + w[key] + ' is below the ' + limit + ' needed');
    if (mode === 'max' && w[key] > limit) fail(label + ': ' + who + key + ' ' + w[key] + ' is over the ' + limit + ' allowed' + (key === 'distance' ? '; the team waits for it' : ''));
  }
  function needCause(c, label) { if (typeof c !== 'string' || !c.trim()) fail(label + ': a named cause is required'); }
  function needObj(w, label, what) { if (!isObj(w)) fail(label + ': ' + (what || 'witness') + ' is missing'); }

  // what one support must witness for a phase (robots and the player differ)
  function supportReq(phase, c) {
    const player = c.kind === 'player', pk = player ? 'stamina' : 'battery';
    const hold = player ? ['holdActionVisible'] : [];
    const drive = player ? [] : ['tractionOk'];
    switch (phase) {
      case 'approach': return { bools: drive, nums: [['distance', 'max', NEAR], [pk, 'min', BATTERY_MOVE]] };
      case 'align': return { bools: player ? [] : ['jointLimitsOk'], nums: [['anchorDistance', 'max', ANCHOR_TOL]] };
      case 'engage': return { bools: ['supportEngaged'].concat(player ? ['holdActionVisible'] : ['gripContact', 'toolLocked']), nums: [] };
      case 'lift': return { bools: ['supportEngaged', 'capacityOk'].concat(hold), nums: [[pk, 'min', BATTERY_LIFT], ['targetError', 'max', POSE_TOL]] };
      case 'carry': return { bools: ['supportEngaged', 'cargoAttached'].concat(hold, drive), nums: [[pk, 'min', BATTERY_MOVE], ['targetError', 'max', POSE_TOL]] };
      case 'align_dest': return { bools: ['supportEngaged'].concat(hold), nums: [['targetError', 'max', POSE_TOL]] };
      case 'lower': return { bools: ['supportEngaged'].concat(hold), nums: [] };
      case 'return': return { bools: player ? ['handsFree'] : ['armFolded', 'noCargo'], nums: [] };
      case 'resume': return { bools: drive, nums: [[pk, 'min', BATTERY_LIFT]] };
      default: return fail('unknown phase ' + phase);
    }
  }
  const SHARED = {
    approach: ['routeClear'], align: ['orientationOk', 'collisionFree'], engage: ['supportedLoadInPlace'],
    lift: ['poseContinuous', 'stable', 'levelOk'], carry: ['sweptClear', 'terrainOk', 'routeClear'],
    align_dest: ['destinationClear', 'orientationOk', 'collisionFree', 'validSupport'], lower: ['destSupport', 'stableTarget', 'levelOk'],
    return: [], resume: ['faultCleared']
  };
  const LOWER_SHARED = ['siteReachable', 'destSupport', 'stableTarget', 'supportedWhileLowering'];

  function build(st) {
    const carriers = new Map(), sites = new Map(), loads = new Map(), jobs = new Map(), res = new Map(), done = new Map();
    const logArr = [];

    const anchorIds = (l) => Object.keys(l.anchors).sort();
    function checkAnchors(l, label) {
      if (!isObj(l.anchors)) fail(label + ': anchors needed');
      const ks = Object.keys(l.anchors);
      if (ks.length === 0) fail(label + ': a load needs at least one named support anchor');
      if (l.length > SOLO_LENGTH && ks.length < 2) fail(label + ': a long beam (length ' + l.length + ' over ' + SOLO_LENGTH + ') needs at least two named support anchors');
      let sum = 0; const offs = new Set();
      for (const k of ks) {
        const a = l.anchors[k];
        if (!isId(k) || !isObj(a) || Object.keys(a).sort().join() !== 'offset,share' || !isNum(a.offset) || !isNum(a.share) || a.share <= 0 || a.share > 1) fail(label + ': bad anchor ' + k);
        if (Math.abs(a.offset) > l.length / 2 + EPS) fail(label + ': anchor ' + k + ' is off the end of the load');
        if (offs.has(a.offset)) fail(label + ': two anchors share one place on the load');
        offs.add(a.offset); sum += a.share;
      }
      if (Math.abs(sum - 1) > 1e-6) fail(label + ': anchor shares must add up to the whole load');
    }
    function checkLoadShape(l, label) {
      if (!isObj(l) || !isId(l.id)) fail(label + ': bad load id');
      if (Object.keys(l).sort().join() !== 'allowPlayer,anchors,id,kind,length,mass,place,width') fail(label + ': load ' + l.id + ' has unexpected fields');
      if (KINDS.indexOf(l.kind) < 0) fail(label + ': unknown kind ' + l.kind);
      if (!isNum(l.mass) || l.mass <= 0 || !isNum(l.length) || l.length <= 0 || !isNum(l.width) || l.width <= 0) fail(label + ': mass, length and width must be positive numbers');
      if (typeof l.allowPlayer !== 'boolean') fail(label + ': allowPlayer must be true or false');
      checkAnchors(l, label);
    }
    function checkCarrierShape(c, label) {
      if (!isObj(c) || !isId(c.id)) fail(label + ': bad carrier id');
      if (Object.keys(c).sort().join() !== 'capacity,id,kind,maxSpeed,tool,width') fail(label + ': carrier ' + c.id + ' has unexpected fields');
      if (['robot', 'player'].indexOf(c.kind) < 0) fail(label + ': kind must be robot or player');
      if (!isNum(c.capacity) || c.capacity <= 0 || !isNum(c.maxSpeed) || c.maxSpeed <= 0 || !isNum(c.width) || c.width <= 0) fail(label + ': capacity, maxSpeed and width must be positive numbers');
      if (c.kind === 'robot' && TOOL_IDS.indexOf(c.tool) < 0) fail(label + ': unknown tool ' + c.tool);
      if (c.kind === 'player') {
        if (c.tool !== 'hands') fail(label + ': the player holds with hands');
        if (c.capacity > PLAYER_MAX_CAPACITY) fail(label + ': the player can hold at most ' + PLAYER_MAX_CAPACITY + ', not ' + c.capacity);
        if (c.maxSpeed > PLAYER_MAX_SPEED) fail(label + ': the player can walk with a load at most ' + PLAYER_MAX_SPEED + ', not ' + c.maxSpeed);
      }
    }
    const isCarried = (placeStr) => typeof placeStr === 'string' && placeStr.indexOf('team:') === 0;

    // ---- load and audit (restore uses exactly the same rules as live operation) ----
    for (const c of st.carriers) { checkCarrierShape(c, 'bad carrier'); if (carriers.has(c.id)) fail('bad carrier: duplicate id ' + c.id); carriers.set(c.id, cp(c)); }
    for (const s of st.sites) { if (!isObj(s) || !isId(s.id) || sites.has(s.id) || Object.keys(s).join() !== 'id') fail('bad site'); sites.set(s.id, cp(s)); }
    for (const l of st.loads) { checkLoadShape(l, 'bad load'); if (loads.has(l.id)) fail('bad load: duplicate id ' + l.id); loads.set(l.id, cp(l)); }
    for (const j of st.jobs) {
      if (!isObj(j) || !isId(j.id) || jobs.has(j.id)) fail('bad job');
      if (Object.keys(j).sort().join() !== 'assign,dest,engaged,id,loadId,pause,phase,pose,recoveries,released,route,setDown,source,status') fail('job ' + j.id + ' has unexpected fields');
      jobs.set(j.id, cp(j));
    }
    for (const r of st.reservations) { if (!isObj(r) || !jobs.has(r.jobId) || res.has(r.jobId)) fail('bad reservation'); res.set(r.jobId, cp(r)); }
    const heldCarrier = new Set(), heldLoad = new Set(), heldDest = new Set(), placeOwner = new Map();
    for (const l of loads.values()) {
      if (isCarried(l.place)) { const jj = jobs.get(l.place.slice(5)); if (!jj || jj.loadId !== l.id) fail('load ' + l.id + ' is carried by a team job that does not exist'); }
      else {
        if (!sites.has(l.place)) fail('load ' + l.id + ' is at an unknown place ' + l.place);
        if (placeOwner.has(l.place)) fail('two loads share one place: ' + l.place);
        placeOwner.set(l.place, l.id);
      }
    }
    for (const j of jobs.values()) {
      const l = loads.get(j.loadId), pi = IPI(j.phase);
      if (!l) fail('job ' + j.id + ' names an unknown load');
      if (pi < 0 || STATUSES.indexOf(j.status) < 0 || !sites.has(j.dest) || !sites.has(j.source) || typeof j.engaged !== 'boolean') fail('bad job ' + j.id);
      if (!isObj(j.route) || !isNum(j.route.length) || j.route.length <= 0 || !Number.isInteger(j.route.turns) || j.route.turns < 0 || Object.keys(j.route).sort().join() !== 'length,turns') fail('bad route on job ' + j.id);
      if (!isObj(j.pose) || !isNum(j.pose.s) || !isNum(j.pose.heading) || Object.keys(j.pose).sort().join() !== 'heading,s') fail('bad pose on job ' + j.id);
      if (!Number.isInteger(j.recoveries) || j.recoveries < 0 || !Array.isArray(j.released) || !isObj(j.assign)) fail('bad job fields ' + j.id);
      const live = LIVE.indexOf(j.status) >= 0, r = res.get(j.id);
      if (!!r !== live) fail('job ' + j.id + ' and its reservation disagree');
      if (j.status === 'paused') {
        if (!isObj(j.pause) || FAULTS.indexOf(j.pause.fault) < 0 || Object.keys(j.pause).sort().join() !== 'carrierId,fault' || Object.keys(j.assign).map((k) => j.assign[k]).indexOf(j.pause.carrierId) < 0) fail('job ' + j.id + ' is paused without a named fault and carrier');
      } else if (j.pause !== null) fail('job ' + j.id + ' has a fault but is not paused');
      if (j.status !== 'setdown' && j.setDown !== null) fail('job ' + j.id + ' has a set-down record but is not set down');
      if (!live) {
        if (Object.keys(j.assign).length || j.engaged || j.released.length) fail('job ' + j.id + ' is over but still holds supports');
        if (j.status === 'done' && (j.phase !== 'return' || l.place !== j.dest)) fail('a done job must be at return with its load at the destination');
        if (j.status === 'aborted' && isCarried(l.place) && l.place === 'team:' + j.id) fail('an aborted job cannot still carry its load');
        continue;
      }
      if (r.loadId !== j.loadId || r.dest !== j.dest || J(r.assign) !== J(j.assign) || Object.keys(r).sort().join() !== 'assign,dest,jobId,loadId') fail('reservation ' + j.id + ' does not match its job');
      if (heldLoad.has(j.loadId) || heldDest.has(j.dest)) fail('two jobs claim one load or destination');
      heldLoad.add(j.loadId); heldDest.add(j.dest);
      if (j.phase === 'return') fail('a live job cannot be past release');
      const secured = j.status === 'setdown' && j.setDown && j.setDown.secured === true;
      if (j.status === 'setdown') {
        const sd = j.setDown;
        if (!isObj(sd) || !isId(sd.siteId) || typeof sd.secured !== 'boolean' || !isNum(sd.progress) || IPI(sd.fromPhase) < P_LIFT || IPI(sd.fromPhase) > P_ALIGN_DEST || Object.keys(sd).sort().join() !== 'fromPhase,progress,secured,siteId') fail('job ' + j.id + ' has a bad set-down record');
        if (l.place !== sd.siteId || !sites.has(sd.siteId)) fail('job ' + j.id + ' is set down but its load is not at the recorded location');
        if (pi < P_LIFT || pi > P_ALIGN_DEST) fail('job ' + j.id + ' is set down from a phase it cannot be set down from');
      }
      if (secured) { if (Object.keys(j.assign).length || j.engaged) fail('a secured set-down must have released its supports'); }
      else {
        const ks = Object.keys(j.assign).sort();
        if (ks.join() !== anchorIds(l).join()) fail('job ' + j.id + ' does not assign exactly the anchors of its load');
        for (const a of ks) {
          const cid = j.assign[a];
          if (!carriers.has(cid)) fail('job ' + j.id + ' assigns an unknown carrier');
          if (heldCarrier.has(cid)) fail('carrier ' + cid + ' is in two jobs');
          heldCarrier.add(cid);
        }
        if (j.status !== 'setdown') {
          if (j.engaged !== (pi >= P_ENGAGE && pi <= P_LOWER)) fail('job ' + j.id + ' has the wrong engaged flag for its phase');
        } else if (!j.engaged) fail('job ' + j.id + ' is set down but its supports are not engaged');
        for (const a of j.released) if (!has(j.assign, a)) fail('job ' + j.id + ' released an unknown anchor');
        if (new Set(j.released).size !== j.released.length) fail('job ' + j.id + ' released an anchor twice');
        if (pi === P_LOWER ? j.released.length >= ks.length : (pi === P_RELEASE ? j.released.length !== ks.length : j.released.length)) fail('job ' + j.id + ' has the wrong releases for its phase');
      }
      if (j.status !== 'setdown') {
        const want = pi < P_LIFT ? j.source : (pi <= P_ALIGN_DEST ? 'team:' + j.id : j.dest);
        if (l.place !== want) fail('job ' + j.id + ' is at ' + j.phase + ' but its load is at ' + l.place);
      }
      if (j.status === 'setdown') { if (j.pose.s < 0 || j.pose.s > j.route.length + EPS || Math.abs(j.pose.s - j.setDown.progress) > EPS) fail('job ' + j.id + ' has a pose that disagrees with its set-down record'); }
      else if (pi < P_CARRY) { if (j.pose.s !== 0) fail('job ' + j.id + ' moved before carrying'); }
      else if (pi === P_CARRY) { if (j.pose.s < 0 || j.pose.s > j.route.length + EPS) fail('job ' + j.id + ' is outside its route'); }
      else if (Math.abs(j.pose.s - j.route.length) > EPS) fail('job ' + j.id + ' is past carry but not at the end of its route');
      if (placeOwner.has(j.dest) && placeOwner.get(j.dest) !== j.loadId) fail('job ' + j.id + ' destination is occupied by another load');
    }
    function anchorOf(j, cid) { for (const k of Object.keys(j.assign)) if (j.assign[k] === cid) return k; return ''; }
    for (const c of st.completions) {
      if (!isObj(c) || !isId(c.id) || done.has(c.id) || typeof c.op !== 'string' || typeof c.ref !== 'string') fail('bad completion');
      done.set(c.id, cp(c));
    }
    st.log.forEach((e, i) => {
      if (!e || e.n !== i + 1 || typeof e.type !== 'string' || typeof e.cause !== 'string' || !e.cause.trim()) fail('bad log at ' + (i + 1));
      logArr.push(cp(e));
    });
    function J(o) { return JSON.stringify(o); }

    // ---- helpers ----
    const note = (type, f) => { logArr.push(Object.assign({ n: logArr.length + 1, type }, f)); };
    const siteTaken = (id) => Array.from(loads.values()).some((l) => l.place === id);
    const siteReserved = (id, exceptJob) => Array.from(res.values()).some((r) => r.dest === id && r.jobId !== exceptJob);
    const loadReserved = (id) => Array.from(res.values()).some((r) => r.loadId === id);
    const carrierHeld = (cid) => Array.from(res.values()).some((r) => Object.keys(r.assign).some((a) => r.assign[a] === cid));
    const replay = (cid, op, ref) => {
      if (!done.has(cid)) return false;
      const c = done.get(cid);
      if (c.op !== op || c.ref !== ref) fail('completion id ' + cid + ' was already used for something else');
      return true;
    };
    const args = (a, label) => { if (!isObj(a)) fail(label + ': arguments missing'); needCause(a.cause, label); return a; };
    const jobOf = (id, label) => { const j = jobs.get(id); if (!j) fail(label + ': unknown job'); return j; };
    const teamSpeedOf = (j) => { const v = Object.keys(j.assign).map((a) => carriers.get(j.assign[a]).maxSpeed); return v.length ? Math.min.apply(null, v) : null; };
    const slowest = (j) => { let best = null; for (const a of Object.keys(j.assign)) { const c = carriers.get(j.assign[a]); if (!best || c.maxSpeed < best.maxSpeed) best = c; } return best; };
    const nameOf = (a, cid) => 'support ' + a + ' (' + cid + '): ';

    // every support the job names must witness the phase; an extra or missing support is refused
    function checkSupports(w, j, phase, label) {
      needObj(w, label);
      if (!isObj(w.supports)) fail(label + ': witness supports is missing');
      for (const k of Object.keys(w.supports)) if (!has(j.assign, k)) fail(label + ': witness names support ' + k + ' which is not part of this job');
      for (const a of Object.keys(j.assign).sort()) {
        const cid = j.assign[a], e = w.supports[a], who = nameOf(a, cid);
        if (!isObj(e)) fail(label + ': ' + who + 'no witness yet; the team waits for it');
        const req = supportReq(phase, carriers.get(cid));
        for (const [k, mode, lim] of req.nums) needNum(e, k, mode, lim, label, who);
        needTrue(e, req.bools, label, who);
      }
    }
    function checkCarryNumbers(w, j, label) {
      const l = loads.get(j.loadId), widths = Object.keys(j.assign).map((a) => carriers.get(j.assign[a]).width);
      const sw = sweptWidth(l, false, widths);
      needNum(w, 'corridorWidth', 'min', sw, label, 'route: ');
      if (j.route.turns > 0) needNum(w, 'turnClearance', 'min', sweptWidth(l, true, widths), label, 'route: ');
      needNum(w, 'commandedSpeed', 'min', EPS, label, 'team: ');
      const cap = teamSpeedOf(j);
      if (w.commandedSpeed > cap + EPS) fail(label + ': commanded speed ' + w.commandedSpeed + ' is over the slowest support (' + slowest(j).id + ', ' + cap + ')');
    }
    function checkAssign(l, assign, label, exceptJob) {
      if (!isObj(assign)) fail(label + ': assign (anchor to carrier) is needed');
      const want = anchorIds(l), got = Object.keys(assign).sort();
      for (const k of got) if (want.indexOf(k) < 0) fail(label + ': load ' + l.id + ' has no anchor named ' + k);
      if (got.length < want.length) fail(label + ': load ' + l.id + ' needs ' + want.length + ' supports (' + want.join(', ') + ') but only ' + got.length + ' assigned' + (got.length === 1 ? ': a second support is needed' : ': more supports are needed'));
      const seen = new Set();
      for (const a of want) {
        const cid = assign[a], c = carriers.get(cid);
        if (!c) fail(label + ': unknown carrier ' + String(cid) + ' for anchor ' + a);
        if (seen.has(cid)) fail(label + ': carrier ' + cid + ' cannot hold two anchors; one carrier is one support');
        seen.add(cid);
        const mine = Array.from(res.values()).some((r) => r.jobId !== exceptJob && Object.keys(r.assign).some((x) => r.assign[x] === cid));
        if (mine) fail(label + ': carrier ' + cid + ' is already reserved by another team job');
        if (c.kind === 'player') {
          if (!l.allowPlayer) fail(label + ': the rules do not let the player hold this ' + l.kind);
        } else if (TOOLS_FOR[l.kind].indexOf(c.tool) < 0) fail(label + ': wrong tool, ' + c.tool + ' on ' + cid + ' cannot carry a ' + l.kind + ' (needs ' + TOOLS_FOR[l.kind].join(', ') + ')');
        const share = l.mass * l.anchors[a].share;
        if (share > c.capacity) fail(label + ': ' + cid + ' can carry ' + c.capacity + ' but its share of ' + l.id + ' at anchor ' + a + ' is ' + share);
      }
    }
    function checkRoute(r, label) {
      if (!isObj(r) || Object.keys(r).sort().join() !== 'length,turns' || !isNum(r.length) || r.length <= 0 || !Number.isInteger(r.turns) || r.turns < 0) fail(label + ': route needs a positive length and a whole number of turns');
    }
    // a safe lowering is witnessed or it does not happen
    function checkLowering(w, siteId, j, label) {
      try {
        needObj(w, label);
        if (!sites.has(siteId)) fail(label + ': ' + String(siteId) + ' is not a recorded support');
        if (siteTaken(siteId)) fail(label + ': support ' + siteId + ' is taken');
        if (siteReserved(siteId, null)) fail(label + ': support ' + siteId + ' is reserved for another job');
        needTrue(w, LOWER_SHARED, label, '');
        needNum(w, 'siteDistance', 'max', MAX_LOWER_DISTANCE, label, '');
      } catch (e) { fail(e.message + '; the load stays supported by the whole team until rescue'); }
    }
    function release(j) { res.delete(j.id); j.assign = {}; j.engaged = false; j.released = []; j.pause = null; }

    const api = {
      registerCarrier(a) {
        args(a, 'registerCarrier');
        const c = { id: a.carrierId, kind: a.kind === undefined ? 'robot' : a.kind, tool: a.tool, capacity: a.capacity, maxSpeed: a.maxSpeed, width: a.width === undefined ? 1 : a.width };
        checkCarrierShape(c, 'registerCarrier');
        if (carriers.has(c.id)) fail('registerCarrier: duplicate carrier id ' + c.id);
        carriers.set(c.id, c);
        note('carrier', { carrier: c.id, kind: c.kind, tool: c.tool, cause: a.cause });
      },
      swapTool(a) {
        args(a, 'swapTool');
        const c = carriers.get(a.carrierId); if (!c) fail('swapTool: unknown carrier');
        if (c.kind !== 'robot') fail('swapTool: the player has no tool to swap');
        if (TOOL_IDS.indexOf(a.tool) < 0) fail('swapTool: unknown tool ' + a.tool);
        if (carrierHeld(c.id)) fail('swapTool: ' + c.id + ' is reserved or loaded in a team job; finish or abort it first');
        const from = c.tool; c.tool = a.tool;
        note('tool', { carrier: c.id, from, to: a.tool, cause: a.cause });
      },
      defineSite(a) {
        args(a, 'defineSite');
        if (!isId(a.siteId) || sites.has(a.siteId)) fail('defineSite: bad or duplicate site id');
        sites.set(a.siteId, { id: a.siteId });
        note('site', { site: a.siteId, cause: a.cause });
      },
      addLoad(a) {
        args(a, 'addLoad');
        const l = { id: a.loadId, kind: a.kind, mass: a.mass, length: a.length, width: a.width, allowPlayer: a.allowPlayer === undefined ? false : a.allowPlayer, anchors: cp(a.anchors || {}), place: a.place };
        checkLoadShape(l, 'addLoad');
        if (loads.has(l.id)) fail('addLoad: duplicate load id ' + l.id);
        if (!sites.has(l.place)) fail('addLoad: a load starts at a defined support site');
        if (siteTaken(l.place)) fail('addLoad: place ' + l.place + ' is taken');
        if (siteReserved(l.place, null)) fail('addLoad: place ' + l.place + ' is reserved for a job');
        loads.set(l.id, l);
        note('load', { load: l.id, to: l.place, cause: a.cause });
      },
      // read-only: can this team lift this load? gives the readable reason instead of throwing
      explainLift(loadId, assign) {
        const l = loads.get(loadId);
        if (!l) return { ok: false, reason: 'unknown load' };
        try { checkAssign(l, assign, 'lift', null); return { ok: true, reason: '' }; } catch (e) { return { ok: false, reason: e.message }; }
      },
      createTeamJob(a) {
        args(a, 'createTeamJob');
        if (!isId(a.jobId) || jobs.has(a.jobId)) fail('createTeamJob: bad or duplicate job id');
        const l = loads.get(a.loadId); if (!l) fail('createTeamJob: unknown load');
        if (loadReserved(l.id)) fail('createTeamJob: load ' + l.id + ' is already reserved by another team job');
        if (isCarried(l.place)) fail('createTeamJob: load ' + l.id + ' is being carried');
        if (!sites.has(a.dest)) fail('createTeamJob: destination must be a defined support site');
        if (a.dest === l.place) fail('createTeamJob: the load is already at ' + a.dest);
        if (siteTaken(a.dest) || siteReserved(a.dest, null)) fail('createTeamJob: destination ' + a.dest + ' is already taken or reserved');
        checkAssign(l, a.assign, 'createTeamJob', null);
        checkRoute(a.route, 'createTeamJob');
        const assign = {}; for (const k of anchorIds(l)) assign[k] = a.assign[k];
        const j = { id: a.jobId, loadId: l.id, dest: a.dest, assign, route: { length: a.route.length, turns: a.route.turns }, phase: 'request', status: 'active', pose: { s: 0, heading: 0 }, engaged: false, released: [], source: l.place, setDown: null, pause: null, recoveries: 0 };
        jobs.set(j.id, j);
        res.set(j.id, { jobId: j.id, loadId: l.id, dest: a.dest, assign: cp(assign) });
        note('reserve', { job: j.id, load: l.id, assign: cp(assign), phase: 'request', from: l.place, to: a.dest, cause: a.cause });
        return { ok: true };
      },
      advance(a) {
        args(a, 'advance');
        const j = jobOf(a.jobId, 'advance');
        if (ADVANCE_PHASES.indexOf(a.phase) < 0) fail(a.phase === 'release' ? 'advance: supports are released one at a time with releaseSupport' : 'advance: unknown phase ' + a.phase);
        if (a.completionId !== undefined) {
          if (!isId(a.completionId)) fail('advance: bad completion id');
          if (replay(a.completionId, 'advance:' + a.phase, j.id)) return { ok: true, replayed: true };
        }
        if (j.status === 'paused') fail('advance: the team is paused (' + j.pause.carrierId + ' ' + j.pause.fault + '); lower to a support or resume first');
        if (j.status === 'setdown') fail('advance: the load is set down at ' + j.setDown.siteId + '; secure it and recover the job first');
        if (j.status !== 'active') fail('advance: job is ' + j.status);
        if (PHASES[IPI(j.phase) + 1] !== a.phase) fail('advance: ' + a.phase + ' is out of order after ' + j.phase);
        const l = loads.get(j.loadId), label = 'advance ' + a.phase, w = a.witness;
        needObj(w, label);
        checkSupports(w, j, a.phase, label);
        needTrue(w, SHARED[a.phase], label, 'team: ');
        if (a.phase === 'carry') checkCarryNumbers(w, j, label);
        if (a.phase === 'align_dest' && Math.abs(j.pose.s - j.route.length) > EPS) fail(label + ': the team has carried ' + j.pose.s + ' of ' + j.route.length + '; it is not at the destination yet');
        // every check passed: now change state
        const from = l.place;
        if (a.phase === 'engage') j.engaged = true;
        if (a.phase === 'lift') l.place = 'team:' + j.id;
        if (a.phase === 'lower') l.place = j.dest;
        j.phase = a.phase;
        if (a.phase === 'return') { j.status = 'done'; release(j); }
        if (a.completionId !== undefined) done.set(a.completionId, { id: a.completionId, op: 'advance:' + a.phase, ref: j.id });
        note('phase', { job: j.id, load: l.id, phase: a.phase, from, to: l.place, cause: a.cause });
        return { ok: true, replayed: false };
      },
      step(a) {
        args(a, 'step');
        const j = jobOf(a.jobId, 'step');
        if (j.status === 'paused') fail('step: the team is paused (' + j.pause.carrierId + ' ' + j.pause.fault + '); no movement');
        if (j.status !== 'active') fail('step: job is ' + j.status);
        if (j.phase !== 'carry') fail('step: the team is at ' + j.phase + ', not carrying; no movement yet');
        if (!isNum(a.distance) || a.distance <= 0) fail('step: distance must be a positive number');
        if (j.pose.s + a.distance > j.route.length + EPS) fail('step: that is past the end of the route (' + j.pose.s + ' of ' + j.route.length + ')');
        const label = 'step';
        needObj(a.witness, label);
        checkSupports(a.witness, j, 'carry', label);
        needTrue(a.witness, SHARED.carry, label, 'team: ');
        checkCarryNumbers(a.witness, j, label);
        const from = j.pose.s; let s = from + a.distance;
        if (Math.abs(s - j.route.length) <= EPS) s = j.route.length;
        j.pose.s = s;
        note('step', { job: j.id, load: j.loadId, from, to: s, cause: a.cause });
        return { ok: true };
      },
      releaseSupport(a) {
        args(a, 'releaseSupport');
        const j = jobOf(a.jobId, 'releaseSupport');
        if (!isId(a.completionId)) fail('releaseSupport: completion id needed');
        if (replay(a.completionId, 'release:' + String(a.anchorId), j.id)) return { ok: true, replayed: true };
        if (j.status !== 'active') fail('releaseSupport: job is ' + j.status + '; a support cannot be released now');
        if (!has(j.assign, String(a.anchorId))) fail('releaseSupport: unknown anchor ' + String(a.anchorId));
        if (IPI(j.phase) < P_LOWER) fail('releaseSupport: a support cannot be released in transit; the load is not yet resting on its destination (phase ' + j.phase + ')');
        if (j.released.indexOf(a.anchorId) >= 0) fail('releaseSupport: anchor ' + a.anchorId + ' is already released');
        const c = carriers.get(j.assign[a.anchorId]), w = a.witness, label = 'releaseSupport', who = nameOf(a.anchorId, c.id);
        needObj(w, label);
        needTrue(w, ['destSupport', 'stableTarget', c.kind === 'player' ? 'holdReleased' : 'jawsOpen'], label, who);
        const l = loads.get(j.loadId);
        if (l.place !== j.dest) fail(label + ': the load is not resting on the destination');
        j.released.push(a.anchorId); j.released.sort();
        const last = j.released.length === Object.keys(j.assign).length;
        if (last) { j.phase = 'release'; j.engaged = false; }
        done.set(a.completionId, { id: a.completionId, op: 'release:' + a.anchorId, ref: j.id });
        note('release', { job: j.id, load: l.id, anchor: a.anchorId, carrier: c.id, last, at: j.dest, cause: a.cause });
        return { ok: true, replayed: false };
      },
      reportFault(a) {
        args(a, 'reportFault');
        const j = jobOf(a.jobId, 'reportFault');
        if (j.status !== 'active') fail('reportFault: job is ' + j.status);
        if (FAULTS.indexOf(a.fault) < 0) fail('reportFault: fault must be battery or traction');
        const anchor = Object.keys(j.assign).find((k) => j.assign[k] === a.carrierId);
        if (!anchor) fail('reportFault: ' + String(a.carrierId) + ' is not a support in this job');
        const c = carriers.get(a.carrierId), w = a.witness, label = 'reportFault';
        needObj(w, label);
        if (a.fault === 'battery') {
          const k = c.kind === 'player' ? 'stamina' : 'battery';
          if (!has(w, k) || !isNum(w[k])) fail(label + ': witness ' + k + ' is missing or unknown');
          if (w[k] >= BATTERY_MOVE) fail(label + ': ' + k + ' ' + w[k] + ' is not below ' + BATTERY_MOVE + '; no fault');
        } else {
          if (c.kind === 'player') fail(label + ': the player has no traction to lose');
          if (w.tractionLost !== true) fail(label + ': witness tractionLost is ' + (has(w, 'tractionLost') ? 'not true' : 'missing') + '; no fault');
        }
        j.status = 'paused'; j.pause = { carrierId: c.id, fault: a.fault };
        note('fault', { job: j.id, carrier: c.id, anchor, fault: a.fault, phase: j.phase, at: loads.get(j.loadId).place, cause: a.cause });
        return { ok: true };
      },
      resume(a) {
        args(a, 'resume');
        const j = jobOf(a.jobId, 'resume');
        if (j.status !== 'paused') fail('resume: job is ' + j.status + ', not paused');
        const label = 'resume';
        needObj(a.witness, label);
        checkSupports(a.witness, j, 'resume', label);
        needTrue(a.witness, SHARED.resume, label, 'team: ');
        if (j.engaged) for (const k of Object.keys(j.assign)) needTrue(a.witness.supports[k], ['supportEngaged'], label, nameOf(k, j.assign[k]));
        const was = j.pause; j.status = 'active'; j.pause = null;
        note('resume', { job: j.id, carrier: was.carrierId, fault: was.fault, phase: j.phase, cause: a.cause });
        return { ok: true };
      },
      lowerToSupport(a) {
        args(a, 'lowerToSupport');
        const j = jobOf(a.jobId, 'lowerToSupport');
        if (j.status !== 'paused') fail('lowerToSupport: the team must be paused first (job is ' + j.status + ')');
        const l = loads.get(j.loadId);
        if (l.place !== 'team:' + j.id) fail('lowerToSupport: the load is not being carried; it already rests at ' + l.place);
        if (a.siteId === j.dest) fail('lowerToSupport: use the normal lower step for the destination');
        checkLowering(a.witness, a.siteId, j, 'lowerToSupport');
        const from = l.place, fromPhase = j.phase;
        l.place = a.siteId; j.status = 'setdown'; j.pause = null;
        j.setDown = { siteId: a.siteId, secured: false, fromPhase, progress: j.pose.s };
        note('setdown', { job: j.id, load: l.id, from, to: a.siteId, phase: fromPhase, progress: j.pose.s, cause: a.cause });
        return { ok: true };
      },
      secureLoad(a) {
        args(a, 'secureLoad');
        const j = jobOf(a.jobId, 'secureLoad');
        if (j.status !== 'setdown' || j.setDown.secured) fail('secureLoad: the job is not waiting to secure a set-down load');
        needObj(a.witness, 'secureLoad');
        needTrue(a.witness, ['loadSecured', 'stableTarget'], 'secureLoad', '');
        j.setDown.secured = true; j.assign = {}; j.engaged = false; j.released = [];
        res.get(j.id).assign = {};
        note('secure', { job: j.id, load: j.loadId, at: j.setDown.siteId, cause: a.cause });
        return { ok: true };
      },
      recoverJob(a) {
        args(a, 'recoverJob');
        const j = jobOf(a.jobId, 'recoverJob');
        if (j.status !== 'setdown' || !j.setDown.secured) fail('recoverJob: only a secured set-down job can be recovered (job is ' + j.status + ')');
        const l = loads.get(j.loadId);
        checkAssign(l, a.assign, 'recoverJob', j.id);
        checkRoute(a.route, 'recoverJob');
        const assign = {}; for (const k of anchorIds(l)) assign[k] = a.assign[k];
        const at = j.setDown.siteId;
        j.assign = assign; j.route = { length: a.route.length, turns: a.route.turns }; j.pose = { s: 0, heading: 0 };
        j.phase = 'request'; j.status = 'active'; j.source = at; j.setDown = null; j.recoveries += 1; j.engaged = false; j.released = [];
        res.get(j.id).assign = cp(assign);
        note('recover', { job: j.id, load: l.id, assign: cp(assign), from: at, to: j.dest, cause: a.cause });
        return { ok: true };
      },
      abortJob(a) {
        args(a, 'abortJob');
        const j = jobOf(a.jobId, 'abortJob');
        if (LIVE.indexOf(j.status) < 0) fail('abortJob: job is ' + j.status);
        const l = loads.get(j.loadId), from = l.place;
        if (from === 'team:' + j.id) {
          if (!isObj(a.witness)) fail('abortJob: no safe set-down witnessed; the load stays supported by the whole team until rescue');
          checkLowering(a.witness, a.siteId, j, 'abortJob');
          l.place = a.siteId;
        }
        const phase = j.phase;
        j.status = 'aborted'; j.setDown = null; release(j);
        note('abort', { job: j.id, load: l.id, phase, from, to: l.place, cause: a.cause });
        return { ok: true };
      },
      targetOf(jobId, anchorId) {
        const j = jobs.get(jobId); if (!j || !has(j.assign, anchorId)) return null;
        const a = loads.get(j.loadId).anchors[anchorId];
        return { carrier: j.assign[anchorId], s: j.pose.s + a.offset, heading: j.pose.heading };
      },
      teamSpeed(jobId) { const j = jobs.get(jobId); return j ? teamSpeedOf(j) : null; },
      delivered() { return Array.from(jobs.values()).filter((j) => j.status === 'done').map((j) => ({ jobId: j.id, loadId: j.loadId, place: j.dest })).sort((x, y) => (x.jobId < y.jobId ? -1 : 1)); },
      load: (id) => (loads.has(id) ? cp(loads.get(id)) : null),
      loads: () => Array.from(loads.values()).sort(byId).map(cp),
      where: (id) => (loads.has(id) ? loads.get(id).place : null),
      carriers: () => Array.from(carriers.values()).sort(byId).map(cp),
      sites: () => Array.from(sites.values()).sort(byId).map(cp),
      reservations: () => Array.from(res.values()).sort((x, y) => (x.jobId < y.jobId ? -1 : 1)).map(cp),
      jobs: () => Array.from(jobs.values()).sort(byId).map(cp),
      job: (id) => (jobs.has(id) ? cp(jobs.get(id)) : null),
      log: () => logArr.map(cp),
      snapshot() {
        return {
          version: 1, carriers: api.carriers(), sites: api.sites(), loads: api.loads(), jobs: api.jobs(), reservations: api.reservations(),
          completions: Array.from(done.values()).sort(byId).map(cp), log: logArr.map(cp)
        };
      }
    };
    return api;
  }
  function createTeamLedger() { return build({ version: 1, carriers: [], sites: [], loads: [], jobs: [], reservations: [], completions: [], log: [] }); }
  function restoreTeamLedger(snap) {
    if (!snap || typeof snap !== 'object' || snap.version !== 1) fail('bad snapshot');
    for (const k of ['carriers', 'sites', 'loads', 'jobs', 'reservations', 'completions', 'log']) if (!Array.isArray(snap[k])) fail('bad snapshot: ' + k);
    return build(cp(snap));
  }
  function audit(ledger) { build(cp(ledger.snapshot())); return true; }
  const api = {
    createTeamLedger, restoreTeamLedger, audit, sweptWidth, PHASES, KINDS, TOOLS_FOR, STATUSES,
    ANCHOR_TOL, POSE_TOL, NEAR, BATTERY_LIFT, BATTERY_MOVE, SOLO_LENGTH, SWEPT_MARGIN, MAX_LOWER_DISTANCE, PLAYER_MAX_CAPACITY, PLAYER_MAX_SPEED
  };
  if (typeof module !== 'undefined') module.exports = api; else { window.LivingIslands = window.LivingIslands || {}; window.LivingIslands.team = api; }
})();

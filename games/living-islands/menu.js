/* THE PLAIN BUILD MENU (&game=gift&menu=1). See MENU.md.
   One classic script, two halves (the same shape as gift_day.js):
   PART A  the pure core (no DOM, no three.js, no timers, no random): the rows of the menu (what can be built now, what is next and why not), the stock needs (held or short), the next-goal rules, the path-mark logic on the paths ledger. Tested in tests/menu-test.js.
   PART B  the page layer (only when the page loaded this file with &menu=1): CSS in this file, the menu card on the existing Build button, the Paths view, the NEXT GOAL chip.
   Every screen is plain on purpose (the owner is dyslexic and has ADHD): big text, one idea a line, a picture on every row, colour AND a mark for held / short. Nothing here builds anything by itself: the Build button still goes through the game's own confirm card, and a marked path is only a job in the paths ledger (a robot has to do it; no robot can yet). */
(function (root) {
'use strict';
/* ====================================================================== PART A: the core ====================================================================== */
const T = root.Paths && root.Paths.terrain, R = root.Paths && root.Paths.route, P = root.Paths && root.Paths.paths;   /* the three paths files (paths/terrain.js, route.js, paths.js) set window.Paths; a node test sets globalThis.Paths first */

/* the four build cards (buildpack/cards/*.json), copied here because a page opened from a file cannot fetch them. tests/menu-test.js checks this copy against the card files, field by field. does = one plain line of our own. */
const CARDS = [
  { id: 'viewing_platform', name: 'Viewing platform', level: 1, outcome: 'visitors', parts: [{ part: 'planks', count: 6 }, { part: 'rope', count: 2 }, { part: 'float', count: 1 }], tender_order: [], recipes: [], does: 'A deck to watch the sea from.' },
  { id: 'turbine_shed', name: 'Turbine shed', level: 3, outcome: 'power', parts: [{ part: 'tin_sheet', count: 4 }, { part: 'metal_pipe', count: 2 }, { part: 'turbine_wheel', count: 1 }], tender_order: ['metal_pipe', 'turbine_wheel'], recipes: ['tin_sheet'], does: 'Power for the lamps all night.' },
  { id: 'crane_quay', name: 'Crane quay', level: 3, outcome: 'workshop', parts: [{ part: 'sawn_timber', count: 4 }, { part: 'rope', count: 2 }, { part: 'tin_sheet', count: 2 }, { part: 'pulley_block', count: 1 }], tender_order: ['pulley_block'], recipes: ['sawn_timber', 'tin_sheet'], does: 'A crane to lift crates.' },
  { id: 'reed_hide', name: 'Wildlife hide', level: 1, outcome: 'wildlife', parts: [{ part: 'planks', count: 3 }, { part: 'glass_pane', count: 2 }, { part: 'rope', count: 1 }, { part: 'binoculars', count: 1 }], tender_order: ['glass_pane', 'binoculars'], recipes: [], does: 'Watch seals and birds quietly.' }
];
/* the five builds the game itself has (gift_day.js BUILDS): short names and one plain line each. The game's own long text stays in the game's own card. */
const BUILD_NAMES = { jetty: 'Jetty', cottage: 'Cottage', cistern: 'Rain cistern', hide: 'Wildlife hide', kiosk: 'Kiosk' };
const BUILD_DOES = { jetty: 'Boats can land. Fewer delays.', cottage: 'Guests can stay. Earns money.', cistern: 'Keeps rain water for dry weeks.', hide: 'A place to watch seals and birds.', kiosk: 'Sells things to visitors.' };
const BUILD_ORDER = ['cistern', 'hide', 'jetty', 'kiosk', 'cottage'];   /* the order the goal chip prefers: cheapest first */
const STOCK_OF = { planks: 'planks', plank: 'planks', rope: 'rope', glass: 'glass', metal: 'metal', tin: 'metal' };   /* a card part that the yard stock holds */
const STOCK_NAME = { planks: 'Planks', rope: 'Rope', glass: 'Glass', metal: 'Metal' };
const PART_NAME = { planks: 'Planks', rope: 'Rope', glass: 'Glass', metal: 'Metal', float: 'Glass float', sawn_timber: 'Sawn timber', tin_sheet: 'Tin sheet', metal_pipe: 'Metal pipe', glass_pane: 'Glass pane', turbine_wheel: 'Turbine wheel', pulley_block: 'Pulley block', binoculars: 'Binoculars' };
const partName = p => PART_NAME[p] || String(p).replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
const lower = t => t.charAt(0).toLowerCase() + t.slice(1);

/* how many of a card part the player holds: yard stock for stock parts, the shore finds for finds, nothing for parts that nothing makes yet */
function heldOf(part, s) {
  const k = STOCK_OF[part]; if (k) return ((s && s.stock) || {})[k] || 0;
  return ((s && s.finds) || []).filter(f => f === part || (f && f.id === part)).length;
}
/* the needs of a build or card as chips: {id, name, need, have, ok}. ok is true only when have >= need. */
function needRows(parts, s) {
  return parts.map(p => { const need = p.count, have = heldOf(p.part, s); return { id: p.part, name: partName(p.part), need, have, ok: have >= need }; });
}
const needsToParts = needs => Object.keys(needs || {}).map(k => ({ part: k, count: needs[k] }));
/* one short line from the game's own refusal text */
function plainWhy(why) {
  const w = String(why || '');
  if (/enough cash/i.test(w)) return 'Not enough cash.';
  if (/enough delivery credit|credit/i.test(w)) return 'Not enough credit.';
  if (/chosen one thing|Already chosen|going up already/i.test(w)) return 'One thing at a time.';
  if (/No such/i.test(w)) return 'Not a real build.';
  return w.length > 60 ? w.slice(0, 57) + '...' : w;
}
const RANK = { ready: 0, short: 1, locked: 2, dock: 2, chosen: 3, done: 3 };
/* the rows for the five builds. core = LI_GIFT.core, s = the game state, ctx = { can(id) -> {ok, why, short}, physical } */
function buildRows(core, s, ctx) {
  const rows = core.BUILDS.map((b, i) => {
    const needs = needRows(needsToParts(core.needsOf ? core.needsOf(s, b.id) : (core.BUILD_NEEDS[b.id] || b.needs)), s), r = { kind: 'build', id: b.id, name: BUILD_NAMES[b.id] || b.name, does: BUILD_DOES[b.id] || '', icon: b.id, needs, status: 'locked', why: '', at: i };
    if (s.build === b.id) { r.status = 'chosen'; r.why = 'You chose this one.'; return r; }
    if (ctx.physical && b.id === 'jetty') { r.status = s.dockDone ? 'done' : 'dock'; r.why = s.dockDone ? 'Your dock is up.' : 'The dock goes up first.'; return r; }
    const c = ctx.can(b.id);
    if (c.ok) { r.status = 'ready'; r.why = 'You have it all.'; }
    else if (c.short && Object.keys(c.short).length) { r.status = 'short'; r.why = shortLine(r.needs); }
    else { r.status = 'locked'; r.why = plainWhy(c.why); }
    return r;
  });
  return rows.sort((a, b) => RANK[a.status] - RANK[b.status] || missingTotal(a) - missingTotal(b) || a.at - b.at);
}
const SHORE_FIND = ['float'];   /* parts the player finds on the shore: a workshop does not make them */
const shortLine = needs => { const m = needs.filter(n => !n.ok); return m.length ? 'Short: ' + m.map(n => (n.need - n.have) + ' ' + lower(n.name)).join(', ') + '.' : ''; };
/* why a card cannot be built yet, in one short line: what is missing */
function nextWhy(card, s) {
  if (card.level > 1) return 'Needs level ' + card.level + '. Not open yet.';
  const made = card.parts.filter(p => !STOCK_OF[p.part] && !((s && s.finds) || []).some(f => f === p.part));
  if (made.length) { const p = made[0].part; return 'Missing: ' + lower(partName(p)) + '. ' + (SHORE_FIND.indexOf(p) >= 0 ? 'Find it on the shore.' : card.tender_order.indexOf(p) >= 0 ? 'A tender order.' : 'A workshop makes it.'); }
  const sh = needRows(card.parts, s).filter(n => !n.ok);
  if (sh.length) return 'Short: ' + sh.map(n => (n.need - n.have) + ' ' + lower(n.name)).join(', ') + '.';
  return 'Parts held. No build job yet.';
}
/* the NEXT rows: a card that exists and that the game cannot build yet. Never buildable here, never faked. */
function nextRows(s) {
  return CARDS.map(c => ({ kind: 'next', id: c.id, name: c.name, does: c.does, icon: c.id, needs: needRows(c.parts, s), status: 'next', why: nextWhy(c, s) }));
}

/* ---- THE NEXT GOAL: ordered rules, first match wins. Each is { id, when(s, x), text(s, x) }. x = { stage, marker, rows, jobs, core }.
   The same table is written out in MENU.md and tests/menu-test.js checks that every id is there. ---- */
const MARKER_TEXT = { spares: 'Open the spares crate on the dock.', float: 'Row out and bring in the plank.', unload: 'Row in and unload at the beach.', cplank: 'Carry the plank to the yard.', crate: 'Carry the crate up the beach.', heavy: 'Tap the crate. It takes two.', beamA: 'Hold the glowing end. Carry the beam.', site: 'Hold the glowing spot at the build site.', open: 'Open the crate.' };
const mk = x => (x && x.marker) || null;
const missingTotal = r => r.needs.reduce((a, n) => a + Math.max(0, n.need - n.have), 0);
const byPref = rows => rows.slice().sort((a, b) => BUILD_ORDER.indexOf(a.id) - BUILD_ORDER.indexOf(b.id));
const readyBuild = x => byPref((x.rows || []).filter(r => r.status === 'ready'))[0] || null;
const shortBuild = x => byPref((x.rows || []).filter(r => r.status === 'short')).sort((a, b) => missingTotal(a) - missingTotal(b))[0] || null;
const GOAL_RULES = [
  { id: 'G01', when: (s, x) => ['spares', 'cplank', 'crate', 'heavy', 'beamA'].indexOf(mk(x)) >= 0, text: (s, x) => MARKER_TEXT[mk(x)] },
  { id: 'G02', when: (s, x) => mk(x) === 'float', text: () => MARKER_TEXT.float },
  { id: 'G03', when: (s, x) => mk(x) === 'unload', text: () => MARKER_TEXT.unload },
  { id: 'G04', when: (s, x) => mk(x) === 'site', text: () => MARKER_TEXT.site },
  { id: 'G05', when: (s, x) => mk(x) === 'open', text: () => MARKER_TEXT.open },
  { id: 'G06', when: (s, x) => !!(x.core && x.core.easyHint && s.easy && s.spares && s.spares.open && (s.fault || []).some(Boolean)), text: (s, x) => x.core.easyHint(s) },
  { id: 'G10', when: (s, x) => x.stage === 'dock', text: () => 'Row out to the glow.' },
  { id: 'G11', when: (s, x) => x.stage === 'arrive', text: () => 'Tap the crate on the beach.' },
  { id: 'G12', when: (s, x) => x.stage === 'jobs' && !s.dry, text: () => 'Find a dry place to sleep.' },
  { id: 'G13', when: (s, x) => x.stage === 'jobs' && !s.water, text: () => 'Put the barrel out for rain.' },
  { id: 'G14', when: (s, x) => x.stage === 'jobs' && (s.finds || []).length < 2, text: s => 'Look along the shore. Find ' + (2 - (s.finds || []).length) + ' more.' },
  { id: 'G15', when: (s, x) => x.stage === 'jobs' && !s.plank, text: () => 'Fit a plank on the old jetty.' },
  { id: 'G16', when: (s, x) => x.stage === 'delivery' && !s.crate1, text: () => 'Wait on the beach for the boat.' },
  { id: 'G17', when: (s, x) => x.stage === 'delivery', text: () => 'Open the catalogue. Order something small.' },
  { id: 'G18', when: (s, x) => x.stage === 'yard' && s.parts > 0, text: () => 'Start a carrier. Use a track link.' },
  { id: 'G19', when: (s, x) => x.stage === 'yard', text: () => 'Find a track link: crate or old hull.' },
  { id: 'G20', when: (s, x) => x.stage === 'evening' && !s.letter2, text: () => 'Open the evening crate.' },
  { id: 'G21', when: (s, x) => x.stage === 'evening' && !!readyBuild(x), text: (s, x) => 'Build the ' + lower(readyBuild(x).name) + '.' },
  { id: 'G22', when: (s, x) => x.stage === 'evening' && !!shortBuild(x), text: (s, x) => { const r = shortBuild(x), m = r.needs.filter(n => !n.ok)[0]; return 'Get ' + (m.need - m.have) + ' more ' + lower(m.name) + ' for the ' + lower(r.name) + '.'; } },
  { id: 'G23', when: (s, x) => x.stage === 'evening', text: () => 'Open Build. See what is missing.' },
  { id: 'G24', when: (s, x) => x.stage === 'night' && mk(x) === 'lantern', text: () => 'Light the lantern.' },
  { id: 'G25', when: (s, x) => x.stage === 'night' && !s.bottle, text: () => 'Find the bottle on the beach.' },
  { id: 'G26', when: (s, x) => x.stage === 'night', text: () => 'Rest. The day is nearly done.' },
  { id: 'G27', when: (s, x) => x.stage === 'done' && !(x.jobs > 0), text: () => 'Open the build menu, then Paths. Mark a path.' },
  { id: 'G28', when: (s, x) => x.stage === 'done', text: () => 'Your path waits for a robot. You can mark another.' },
  { id: 'G99', when: () => true, text: () => 'Look around. Tap what glows.' }
];
/* x: { stage, marker (a tag string or null), rows (buildRows), jobs (path jobs marked), core (LI_GIFT.core) } -> { id, text } */
function nextGoal(s, x) {
  for (const r of GOAL_RULES) { let ok = false; try { ok = !!r.when(s, x || {}); } catch (e) { ok = false; } if (ok) return { id: r.id, text: r.text(s, x || {}) }; }
  return { id: 'G99', text: 'Look around. Tap what glows.' };
}

/* ---- PATHS: a grid read from the island's own height function, and the path-mark action on the paths ledger ---- */
const GRID = { n: 16, cell: 3, cx: 38, cz: 17 };   /* 16 x 16 cells of 3 m: a 48 m window round the yard (the ledger's largest grid) */
/* the grid and where it sits. H(x, z) is the island's height in metres; seals = [{x, z}] protected animals. Wet = low ground; slope from the height difference over a cell. Fixed: it never reads the tide, so it never changes. */
function buildGrid(H, seals, g) {
  g = Object.assign({}, GRID, g || {}); const n = g.n, c = g.cell, x0 = g.cx - n * c / 2, z0 = g.cz - n * c / 2, cells = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = x0 + (i + .5) * c, z = z0 + (j + .5) * c, h = H(x, z), dx = (H(x + c / 2, z) - H(x - c / 2, z)) / c, dz = (H(x, z + c / 2) - H(x, z - c / 2)) / c;
    const slope = Math.max(0, Math.min(100, Math.round(Math.hypot(dx, dz) * 100))), wet = h < .3 ? 3 : h < .6 ? 2 : h < 1 ? 1 : 0;
    const prot = (seals || []).some(a => Math.hypot(a.x - x, a.z - z) < c * 1.5);
    cells.push({ slope, wetness: wet, protectedHabitat: prot, surface: h < 1.3 ? 'sand' : 'grass' });
  }
  return { grid: T.makeGrid({ w: n, h: n, cells }), at: { x0, z0, cell: c, n } };
}
const cellOfXZ = (at, x, z) => { const i = Math.floor((x - at.x0) / at.cell), j = Math.floor((z - at.z0) / at.cell); return i < 0 || j < 0 || i >= at.n || j >= at.n ? -1 : j * at.n + i; };
const xzOfCell = (at, k) => ({ x: at.x0 + ((k % at.n) + .5) * at.cell, z: at.z0 + (Math.floor(k / at.n) + .5) * at.cell });
/* the ledger's plain-English reason, said in a few words */
function plainPathWhy(r) {
  const w = String(r || '');
  if (/protected habitat/.test(w)) return 'Animals live there. Pick another spot.';
  if (/wetland/.test(w)) return 'Too wet there. Pick another spot.';
  if (/too steep/.test(w)) return 'Too steep there. Pick another spot.';
  if (/no legal route/.test(w)) return 'No safe way between them.';
  if (/longer than the short path|too long|cells, longer/.test(w)) return 'Too far. A path is up to 12 steps.';
  if (/belongs to|already|not available/.test(w)) return 'That spot is on a path already.';
  if (/outside the grid/.test(w)) return 'That is off the map.';
  return 'Cannot mark that one.';
}
const ownedCells = L => { const out = []; L.segments().forEach(sg => sg.cells.forEach(c => out.push(c.cell))); return out; };
/* mark a path: validate with the planner first (a refused call must leave the ledger as it was), then survey and route in the ledger. The survey witness is the player's own two taps on the map. No rubble, no clearing: the job stops at 'routed'. */
function markPath(L, grid, from, to) {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= grid.w * grid.h || to >= grid.w * grid.h) return { ok: false, why: plainPathWhy('outside the grid') };
  if (from === to) return { ok: false, why: 'Pick two different spots.' };
  const avoid = ownedCells(L), plan = R.planRoute(grid, from, to, { avoid });
  if (!plan.ok) return { ok: false, why: plainPathWhy(plan.reason) };
  if (plan.cells.length > P.MAX_PATH_CELLS) return { ok: false, why: plainPathWhy('cells, longer than the short path limit') };
  const name = 'path' + (L.paths().length + 1);
  try {
    L.survey({ path: name, from, to, cause: 'The player marked two spots on the paths map', witness: { surveyorAtSite: true } });
    const r = L.legalRoute({ path: name, cause: 'Cheapest legal route round wet, steep and protected ground' });
    return { ok: true, path: name, cells: r.cells, segments: r.segments, cost: r.cost };
  } catch (e) { return { ok: false, why: plainPathWhy(e.message) }; }
}
const SEG_WORD = { routed: 'Waiting for a robot', cleared: 'Cleared', reserved: 'Rubble set aside', spreading: 'Spreading rubble', spread: 'Rubble spread', compacted: 'Packed down', open: 'Open', blocked: 'Stopped' };
/* the job lines for the Paths card: one per marked path, honest about its state. Only 'open' is finished, and nothing here can open one. */
function jobLines(L) {
  return L.paths().map(p => {
    const sg = p.segments.map(id => L.segment(id)), cells = sg.reduce((a, q) => a + q.cells.length, 0), st = sg.length ? sg.map(q => q.state) : ['surveyed'];
    const all = st.every(x => x === 'open'), first = st.find(x => x !== 'open') || 'open';
    return { id: p.id, steps: cells, state: all ? 'open' : first, say: all ? 'Finished.' : (SEG_WORD[first] || 'Marked') + '.', waiting: st.every(x => x === 'routed') };
  });
}
/* where the game says the worn paths are: the yard's routes and how worn each is (0 to the game's maximum alpha). yard = { apron, work, worn } as the page hands them over. */
const WEAR_MAX = .34;
function wornRoutes(yard) {
  if (!yard || !yard.apron || !yard.work) return [];
  const al = (yard.worn && yard.worn.alphas) || [];
  return yard.work.map((w, i) => ({ from: { x: yard.apron.x, z: yard.apron.z }, via: (w.via || []).map(v => ({ x: v[0], z: v[1] })), to: { x: w.x, z: w.z }, wear: Math.max(0, Math.min(1, (al[i] || 0) / WEAR_MAX)) }));
}

/* the saved marks of this island, or null: the same checks for the ledger and for the goal chip (old, corrupt or other-island data gives null) */
function loadMarks(raw, seed, grid) {
  try { const o = typeof raw === 'string' ? JSON.parse(raw) : raw; if (o && o.seed === seed && o.snap && JSON.stringify(o.snap.grid) === JSON.stringify(grid)) return P.restorePaths(o.snap); } catch (e) { /* no usable marks */ }
  return null;
}

const CORE = { loadMarks, CARDS, BUILD_NAMES, BUILD_DOES, BUILD_ORDER, STOCK_OF, MARKER_TEXT, GOAL_RULES, GRID, WEAR_MAX, heldOf, needRows, plainWhy, buildRows, nextWhy, nextRows, nextGoal, buildGrid, cellOfXZ, xzOfCell, plainPathWhy, markPath, jobLines, wornRoutes, partName };
if (typeof module !== 'undefined' && module.exports) module.exports = CORE;
root.LI_MENU = root.LI_MENU || {}; root.LI_MENU.core = CORE;

/* ====================================================================== PART B: the page layer ====================================================================== */
if (typeof window === 'undefined' || typeof document === 'undefined') return;
if (!/[?&](menu|level)=1/.test(location.search) || !/[?&]game=gift/.test(location.search)) return;   /* no flag: nothing below runs */

const CSS = `
body.mn-on.gd-clean #gd-toast{top:10px;left:310px;transform:none;max-width:min(560px,calc(100vw - 490px));font-size:18px;text-align:left}
#mn-goal{position:absolute;left:10px;top:76px;max-width:calc(100vw - 200px);padding:8px 14px;border-radius:14px;background:#fff7c2;border:3px solid #7a5b00;color:#1d1a14;font:700 22px/1.25 Verdana,"Trebuchet MS",system-ui,sans-serif;letter-spacing:.02em;pointer-events:none;z-index:1}
#mn-goal b{display:block;font-size:18px;color:#7a5b00;letter-spacing:.08em}
#mn-goal.mn-hide{display:none}
#gd .gd-card.mn-card{left:50%;top:156px;transform:translateX(-50%);width:min(780px,calc(100vw - 20px));max-height:calc(100vh - 266px);padding:14px 16px;font:18px/1.5 Verdana,"Trebuchet MS",system-ui,sans-serif;letter-spacing:.02em;color:#1d1a14;background:#fffdf6;border:3px solid #5a4a30;overflow:auto}
#gd .gd-card.mn-card h2{margin:0 0 8px;font-size:30px}
@media (orientation:portrait) and (min-width:700px){#gd .gd-card.mn-card{left:10px;transform:none;width:calc(100vw - 154px)}}
@media (orientation:landscape) and (min-width:900px){#gd .gd-card.mn-card{left:300px;top:100px;transform:none;width:min(740px,calc(100vw - 430px));max-height:calc(100vh - 210px)}}
body #gd .gd-card.mn-card .gd-x{min-height:56px;min-width:56px;font-size:30px}
body #gd .gd-card.mn-card button{font-family:inherit;font-size:20px;min-height:56px}
#gd .mn-tabs{display:flex;gap:8px;margin:6px 0 10px}
body #gd .gd-card.mn-card .mn-tabs button{flex:1;min-height:56px;font-size:22px;border-radius:14px;border:3px solid #5a4a30;background:#fff;color:#1d1a14;font-weight:800;cursor:pointer;touch-action:manipulation}
#gd .mn-line{margin:6px 0;font-size:20px;font-weight:700}
#gd .mn-row{display:flex;gap:12px;align-items:center;padding:10px 0;border-top:2px solid #d9cba8}
#gd .mn-row.next{opacity:.8;background:#f1eee6}
#gd .mn-ico{flex:0 0 64px;width:64px;height:64px}
#gd .mn-ico svg{width:64px;height:64px;display:block}
#gd .mn-txt{flex:1;min-width:0}
#gd .mn-name{font-size:24px;font-weight:800;margin:0}
#gd .mn-does{margin:2px 0;font-size:18px}
#gd .mn-need{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0}
#gd .mn-chip{display:inline-block;padding:3px 10px;border-radius:10px;font-size:18px;font-weight:800;border:2px solid}
#gd .mn-chip.ok{background:#d6f5dc;color:#0a5a22;border-color:#0a5a22}
#gd .mn-chip.no{background:#ffdede;color:#8f0f0f;border-color:#8f0f0f}
#gd .mn-badge{display:inline-block;margin-left:8px;padding:2px 10px;border-radius:10px;font-size:18px;font-weight:800;vertical-align:middle;border:2px solid #444;background:#eee;color:#222}
#gd .mn-badge.ready{background:#0a5a22;border-color:#0a5a22;color:#fff}
#gd .mn-badge.short{background:#8f0f0f;border-color:#8f0f0f;color:#fff}
#gd .mn-badge.next{background:#555;border-color:#555;color:#fff}
body #gd .gd-card.mn-card .mn-act button.dim,body #gd .gd-card.mn-card .mn-act button[disabled]{opacity:1;background:#e9e4d6;color:#3b352a;border-color:#7a7260}
#gd .mn-why{margin:2px 0;font-size:18px;font-weight:700}
#gd .mn-why.bad{color:#8f0f0f}
#gd .mn-act{flex:0 0 auto}
body #gd .gd-card.mn-card .mn-act button{min-width:120px;min-height:56px;font-size:22px;font-weight:800}
#gd .mn-map{display:block;width:100%;max-width:440px;margin:6px auto;border:3px solid #5a4a30;border-radius:8px;background:#9fc7e8;touch-action:manipulation}
#gd .mn-legend{display:flex;gap:8px;flex-wrap:wrap;margin:4px 0}
#gd .mn-bar{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}
body #gd .gd-card.mn-card .mn-bar button{min-height:56px;font-size:20px;font-weight:800;padding:8px 16px}
#gd .mn-pv{display:grid;grid-template-columns:1fr}
#gd .mn-pa{grid-area:auto}
@media (orientation:landscape) and (min-width:900px){#gd .mn-pv{grid-template-columns:1fr 360px;grid-template-areas:"a b" "c b";column-gap:16px}#gd .mn-pa{grid-area:a}#gd .mn-pb{grid-area:b}#gd .mn-pc{grid-area:c}}
#gd #mn-say{white-space:pre-line}
#gd .mn-job{margin:6px 0;padding:8px 12px;border:2px solid #5a4a30;border-radius:10px;background:#f4ecd6;font-size:20px;font-weight:700}
#gd .mn-sound{margin-top:12px;padding-top:8px;border-top:3px solid #d9cba8}
#gd .mn-sound #gs-panel,#gd .mn-sound #gs-panel b,#gd .mn-sound #gs-panel label,#gd .mn-sound #gs-panel .gs-state,#gd .mn-sound #gs-panel button{font-size:18px}
#gd .mn-sound #gs-panel button{min-height:48px}
#gd .mn-sound #gs-panel input[type=range]{min-height:48px}
@media (max-width:600px){#gd .mn-row{flex-wrap:wrap}#gd .mn-act{flex-basis:100%}}
`;
const LV = /[?&]level=1/.test(location.search);   /* the real menu: the Menu button opens this list first (gift_day.js), tester tools hidden unless &dev=1 */
const HK = () => root.LI_MENU.hooks || {};   /* optional add-ons (drones_map.js, &drones=1) set LI_MENU.hooks: tabLabel, mapView, goal. None set = the menu is exactly as before. */
const U = () => root.__giftUi || null;
const CG = () => (root.LI_GIFT && root.LI_GIFT.core) || null;
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* simple drawn pictures, 64 x 64, flat colours with a dark outline */
const OL = 'stroke="#2b2118" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"';
const ICONS = {
  jetty: '<rect x="4" y="40" width="56" height="18" fill="#7fb0d8" ' + OL + '/><rect x="6" y="30" width="52" height="8" fill="#a87b4a" ' + OL + '/><path d="M14 38v14M32 38v14M50 38v14" ' + OL + '/>',
  cottage: '<rect x="12" y="30" width="40" height="26" fill="#f0d9a8" ' + OL + '/><path d="M6 32 32 10l26 22z" fill="#b5483a" ' + OL + '/><rect x="26" y="40" width="12" height="16" fill="#6b4a2a" ' + OL + '/>',
  cistern: '<path d="M14 18v36c0 5 36 5 36 0V18z" fill="#9fb4c4" ' + OL + '/><ellipse cx="32" cy="18" rx="18" ry="6" fill="#c9d8e4" ' + OL + '/><path d="M32 28c-6 8-6 14 0 14s6-6 0-14z" fill="#3b82d6" ' + OL + '/>',
  hide: '<rect x="8" y="26" width="48" height="26" fill="#9a8a5a" ' + OL + '/><path d="M4 28 32 12l28 16z" fill="#6f6a3a" ' + OL + '/><rect x="16" y="34" width="32" height="6" fill="#2b2118"/>',
  kiosk: '<rect x="12" y="30" width="40" height="26" fill="#f0d9a8" ' + OL + '/><path d="M8 30 12 14h40l4 16z" fill="#d9483a" ' + OL + '/><path d="M20 14v16M32 14v16M44 14v16" stroke="#fff" stroke-width="4"/><rect x="18" y="38" width="28" height="8" fill="#6b4a2a" ' + OL + '/>',
  viewing_platform: '<rect x="6" y="40" width="52" height="8" fill="#a87b4a" ' + OL + '/><path d="M10 48v10M54 48v10M10 40V24M32 40V24M54 40V24M10 24h44" ' + OL + ' fill="none"/><circle cx="46" cy="12" r="6" fill="#f2c94c" ' + OL + '/>',
  turbine_shed: '<rect x="8" y="34" width="30" height="22" fill="#9fb4c4" ' + OL + '/><path d="M4 36 23 22l19 14z" fill="#6c7c88" ' + OL + '/><circle cx="46" cy="22" r="9" fill="#fff" ' + OL + '/><path d="M46 13v18M37 22h18" ' + OL + '/><path d="M46 31v25" ' + OL + '/>',
  crane_quay: '<rect x="4" y="50" width="56" height="8" fill="#a87b4a" ' + OL + '/><path d="M18 50V10h8v40" fill="#d9a13a" ' + OL + '/><path d="M22 14h34" ' + OL + ' fill="none"/><path d="M52 14v18" ' + OL + ' fill="none"/><path d="M48 32h8v6h-8z" fill="#444" ' + OL + '/>',
  reed_hide: '<path d="M8 56V30M14 56V24M20 56V32M50 56V28M56 56V34" ' + OL + ' fill="none"/><rect x="20" y="34" width="28" height="20" fill="#9a8a5a" ' + OL + '/><path d="M16 36 34 22l18 14z" fill="#6f6a3a" ' + OL + '/><rect x="26" y="42" width="16" height="4" fill="#2b2118"/>',
  path: '<rect x="2" y="2" width="60" height="60" rx="8" fill="#cfe3b0" ' + OL + '/><path d="M10 54C20 40 14 30 28 26S44 20 54 10" fill="none" stroke="#d2143a" stroke-width="5" stroke-dasharray="1 9" stroke-linecap="round"/><circle cx="10" cy="54" r="5" fill="#fff" ' + OL + '/><circle cx="54" cy="10" r="5" fill="#fff" ' + OL + '/>'
};
const icon = id => '<svg viewBox="0 0 64 64" role="img" aria-label="' + esc(id.replace(/_/g, ' ')) + '">' + (ICONS[id] || ICONS.path) + '</svg>';

const M = { tab: 'now', mode: 'idle', from: -1, to: -1, pend: -1, say: '', bad: false, ledger: null, grid: null, at: null, shown: null, last: '' };

function ctxOf(u, core) {
  const ph = u.phys && u.phys();
  return { physical: !!ph, can: id => { try { return ph ? ph.canCommit(u.state(), id) : core.canBuild(u.state(), id); } catch (e) { return { ok: false, why: 'Cannot check now.' }; } } };
}
function markerOf() {
  try { const k = root.LI_PHYS && root.LI_PHYS.page && root.LI_PHYS.page.state && root.LI_PHYS.page.state().marker; return k && k.tag || null; } catch (e) { return null; }
}
const rowsNow = () => { const u = U(), core = CG(); return u && core && u.state() ? buildRows(core, u.state(), ctxOf(u, core)) : []; };

/* ---- the paths ledger, kept for this page (and a copy in the browser's storage, dropped when the island differs) ---- */
const KEY = 'li.menu.paths.v1';
function pathsEnsure() {
  const u = U(); if (M.ledger) return true; if (!u || !T || !R || !P) return false;
  try {
    const g = buildGrid((x, z) => u.H(x, z), u.seals()); M.grid = g.grid; M.at = g.at;
    try { const raw = root.localStorage && root.localStorage.getItem(KEY), L = loadMarks(raw, u.seed(), M.grid); if (L) { M.ledger = L; return true; } } catch (e) { /* no saved marks: a fresh ledger */ }
    M.ledger = P.createPaths({ grid: M.grid, sources: [], cause: 'The paths map was opened. No rubble is counted yet.' }); return true;
  } catch (e) { M.ledger = null; return false; }
}
function pathsSave() { try { const u = U(); root.localStorage && root.localStorage.setItem(KEY, JSON.stringify({ seed: u.seed(), snap: M.ledger.snapshot() })); } catch (e) { /* the marks stay for this page only */ } }

/* ---- the menu card ---- */
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
const BADGE = { ready: ['READY', 'ready'], short: ['NEED MORE', 'short'], locked: ['NOT NOW', ''], dock: ['LATER', ''], chosen: ['CHOSEN', ''], done: ['DONE', ''], next: ['NEXT', 'next'] };
function rowEl(r, u) {
  const d = el('div', 'mn-row' + (r.kind === 'next' ? ' next' : '')); d.dataset.id = r.id; d.dataset.status = r.status;
  const b = BADGE[r.status] || ['', ''];
  const chips = r.needs.map(n => '<span class="mn-chip ' + (n.ok ? 'ok' : 'no') + '" data-need="' + esc(n.id) + '">' + (n.ok ? '&#10003; ' : '&#10007; ') + esc(n.name) + ' ' + n.have + ' of ' + n.need + '</span>').join('');
  d.innerHTML = '<div class="mn-ico">' + icon(r.icon) + '</div><div class="mn-txt"><p class="mn-name">' + esc(r.name) + '<span class="mn-badge ' + b[1] + '">' + b[0] + '</span></p><p class="mn-does">' + esc(r.does) + '</p><div class="mn-need">' + chips + '</div><p class="mn-why' + (r.status === 'short' || r.status === 'next' || r.status === 'locked' ? ' bad' : '') + '">' + esc(r.why) + '</p></div>';
  if (r.kind === 'build') {
    const a = el('div', 'mn-act'), go = u.btn(r.status === 'ready' ? 'Build' : r.status === 'chosen' ? 'Chosen' : 'Not yet', () => { if (r.status === 'ready') u.confirmBuild(r.id); else u.toast(r.why || 'Not yet.', 4200); }, r.status === 'ready' ? 'pri' : 'dim', r.status === 'chosen' || r.status === 'done');
    a.appendChild(go); d.appendChild(a);
  }
  return d;
}
function render() {
  const u = U(), core = CG(); if (!u || !core) return false;
  const c = u.card('menu', '<h2>What to build</h2>', 'mn-card'); c.appendChild(u.xbtn());
  const tabs = el('div', 'mn-tabs'); [['now', 'NOW'], ['next', 'NEXT'], ['paths', HK().tabLabel ? HK().tabLabel('PATHS') : 'PATHS']].forEach(t => { const b = u.btn(t[1], () => { M.tab = t[0]; M.mode = 'idle'; render(); }, M.tab === t[0] ? 'pri' : ''); b.dataset.tab = t[0]; tabs.appendChild(b); }); c.appendChild(tabs);
  if (M.tab === 'now') {
    c.appendChild(el('p', 'mn-line', 'The game can build these.'));
    rowsNow().forEach(r => c.appendChild(rowEl(r, u)));
  } else if (M.tab === 'next') {
    c.appendChild(el('p', 'mn-line', 'Not yet. Here is why.'));
    nextRows(u.state()).forEach(r => c.appendChild(rowEl(r, u)));
  } else if (HK().mapView) HK().mapView(c, u, { el, esc, icon, buildGrid, plainPathWhy, jobLines, wornRoutes, state: M });
  else pathsView(c, u);
  if (LV && CG().menuSections(location.search).sound) { try { const sp = root.LI_GSOUND && root.LI_GSOUND.panel && root.LI_GSOUND.panel(); if (sp) { const w = el('div', 'mn-sound'); w.appendChild(sp); c.appendChild(w); } } catch (e) { /* no sound panel */ } }   /* &level=1: the sound controls stay, below the build list */
  M.shown = M.tab; return true;
}
function open() { try { if (!U() || !CG() || !U().ready()) return false; return render(); } catch (e) { return false; } }

/* ---- the Paths view ---- */
function mapSvg(u) {
  const n = M.at.n, S = 28, W = n * S, g = M.grid, ledger = M.ledger, xy = (x, z) => [(x - M.at.x0) / M.at.cell * S, (z - M.at.z0) / M.at.cell * S];
  let s = '<svg class="mn-map" id="mn-map" viewBox="0 0 ' + W + ' ' + W + '" role="img" aria-label="Map of the yard. Tap two spots to mark a path.">';
  g.cells.forEach((cl, k) => {
    const l = T.legality(cl), x = (k % n) * S, y = Math.floor(k / n) * S, fill = cl.wetness >= 3 ? '#7fb0d8' : cl.wetness >= 2 ? '#a9cbe6' : cl.surface === 'sand' ? '#efdca2' : '#cfe3b0';
    s += '<rect x="' + x + '" y="' + y + '" width="' + S + '" height="' + S + '" fill="' + fill + '" stroke="#ffffff55" stroke-width="1"/>';
    if (!l.legal) s += '<path d="M' + (x + 7) + ' ' + (y + 7) + 'l' + (S - 14) + ' ' + (S - 14) + 'M' + (x + S - 7) + ' ' + (y + 7) + 'l' + (14 - S) + ' ' + (S - 14) + '" stroke="' + (/wetland/.test(l.reason) ? '#2c5d8a' : '#4a4a4a') + '" stroke-width="3" stroke-linecap="round"/>';
  });
  const yard = u.yard(), worn = wornRoutes(yard);
  worn.forEach(r => { const pts = [r.from].concat(r.via, [r.to]).map(p => xy(p.x, p.z).join(',')).join(' '); s += '<polyline data-wear="' + r.wear.toFixed(2) + '" points="' + pts + '" fill="none" stroke="#5a3a12" stroke-width="' + (r.wear > 0 ? 7 : 2) + '" stroke-opacity="' + (r.wear > 0 ? (.35 + .65 * r.wear).toFixed(2) : '.45') + '" stroke-linecap="round"' + (r.wear > 0 ? '' : ' stroke-dasharray="3 5"') + '/>'; });
  if (yard && yard.apron) { const a = xy(yard.apron.x, yard.apron.z); s += '<rect x="' + (a[0] - 9) + '" y="' + (a[1] - 9) + '" width="18" height="18" fill="#fff" stroke="#2b2118" stroke-width="3"/><text x="' + (a[0] + 13) + '" y="' + (a[1] + 6) + '" font-size="24" font-weight="800" fill="#2b2118" stroke="#fff" stroke-width="4" paint-order="stroke">Yard</text>'; }
  ledger.segments().forEach(sg => { const pts = sg.cells.map(c => { const p = xzOfCell(M.at, c.cell); return xy(p.x, p.z).join(','); }).join(' '); s += '<polyline points="' + pts + '" fill="none" stroke="#d2143a" stroke-width="5" stroke-dasharray="1 9" stroke-linecap="round"/>'; });
  ledger.paths().forEach(p => [p.from, p.to].forEach((k, q) => { const c = xzOfCell(M.at, k), a = xy(c.x, c.z); s += '<circle cx="' + a[0] + '" cy="' + a[1] + '" r="14" fill="#fff" stroke="#d2143a" stroke-width="3"/><text x="' + a[0] + '" y="' + (a[1] + 7) + '" font-size="24" font-weight="800" text-anchor="middle" fill="#d2143a">' + (q ? 'B' : 'A') + '</text>'; }));
  if (M.pend >= 0 && M.mode !== 'idle') { const px = (M.pend % n) * S, py = Math.floor(M.pend / n) * S; s += '<rect x="' + (px + 2) + '" y="' + (py + 2) + '" width="' + (S - 4) + '" height="' + (S - 4) + '" fill="none" stroke="#ffe34d" stroke-width="4"/><rect x="' + px + '" y="' + py + '" width="' + S + '" height="' + S + '" fill="none" stroke="#2b2118" stroke-width="1.5"/>'; }
  [M.from, M.to].forEach((k, q) => { if (k >= 0 && M.mode !== 'idle') { const c = xzOfCell(M.at, k), a = xy(c.x, c.z); s += '<circle cx="' + a[0] + '" cy="' + a[1] + '" r="14" fill="#ffe34d" stroke="#2b2118" stroke-width="3"/><text x="' + a[0] + '" y="' + (a[1] + 7) + '" font-size="24" font-weight="800" text-anchor="middle" fill="#2b2118">' + (q ? 'B' : 'A') + '</text>'; } });
  return s + '</svg>';
}
function pathsView(c, u) {
  if (!pathsEnsure()) { c.appendChild(el('p', 'mn-line', 'The paths map is not ready.')); return; }
  const pv = el('div', 'mn-pv'), A = el('div', 'mn-pa'), B = el('div', 'mn-pb'), C = el('div', 'mn-pc'); pv.appendChild(A); pv.appendChild(B); pv.appendChild(C); c.appendChild(pv);
  A.appendChild(el('p', 'mn-line', 'A path is a worn or made track.'));
  A.appendChild(el('p', 'mn-line', 'Robots walk it faster than rough ground.'));
  A.appendChild(el('p', 'mn-line', 'You mark it. A robot has to make it.'));
  const worn = wornRoutes(u.yard()), anyWorn = worn.some(r => r.wear > 0);
  A.appendChild(el('p', 'mn-line', anyWorn ? 'Brown lines: paths the robots have worn.' : 'No worn path yet. Dotted brown: robot routes.'));
  const holder = el('div'); holder.innerHTML = mapSvg(u); B.appendChild(holder);
  const svg = holder.querySelector('svg');
  svg.addEventListener('click', e => {
    e.stopPropagation(); if (M.mode === 'idle') return; const r = svg.getBoundingClientRect(), k = cellOfXZ(M.at, M.at.x0 + (e.clientX - r.left) / r.width * M.at.n * M.at.cell, M.at.z0 + (e.clientY - r.top) / r.height * M.at.n * M.at.cell);
    if (k < 0) return; M.pend = k; render();   /* a tap picks the nearest square; the buttons below confirm it (they are the real, big targets) */
  });
  const lg = el('div', 'mn-legend'); lg.innerHTML = '<span class="mn-chip ok">Green: ok</span><span class="mn-chip no">&#10007; Blue: wet</span><span class="mn-chip no">&#10007; Grey: steep or animals</span>'; B.appendChild(lg);
  const say = el('p', 'mn-line' + (M.bad ? ' mn-why bad' : '')); say.id = 'mn-say'; say.textContent = M.bad && M.say ? M.say : M.mode === 'start' ? 'Tap the START on the map.' : M.mode === 'end' ? 'Now tap the END.' : (M.say || ''); C.appendChild(say);
  if (M.pend >= 0 && M.mode !== 'idle') {
    const cf = el('div', 'mn-bar mn-confirm'); cf.id = 'mn-confirm';
    const go = u.btn(M.mode === 'start' ? 'Start on this square' : 'End on this square', () => { const k = M.pend; M.pend = -1; mapTap(k, u); }, 'pri'); go.classList.add('go'); cf.appendChild(go);
    const no = u.btn('Pick another', () => { M.pend = -1; render(); }); no.classList.add('no'); cf.appendChild(no); C.appendChild(cf);
  }
  const bar = el('div', 'mn-bar');
  bar.appendChild(u.btn(M.mode === 'idle' ? 'Mark a path' : 'Stop marking', () => { M.mode = M.mode === 'idle' ? 'start' : 'idle'; M.from = M.to = M.pend = -1; M.say = ''; M.bad = false; render(); }, M.mode === 'idle' ? 'pri' : ''));
  if (M.ledger.paths().length) bar.appendChild(u.btn('Clear my marks', () => { M.ledger = null; try { root.localStorage && root.localStorage.removeItem(KEY); } catch (e) { /* none */ } M.from = M.to = -1; M.say = 'Marks cleared.'; M.bad = false; render(); }));
  C.appendChild(bar);
  jobLines(M.ledger).forEach(j => { const d = el('div', 'mn-job'); d.dataset.job = j.id; d.innerHTML = esc('Path ' + j.id.replace('path', '') + ': ' + j.steps + ' steps. ' + j.say) + (j.waiting ? '<br>No robot can do this yet.' : ''); C.appendChild(d); });
}
function mapTap(k, u) {
  if (M.mode === 'start') {
    const l = T.legality(M.grid.cells[k]); if (!l.legal) { M.say = plainPathWhy(l.reason); M.bad = true; render(); return; }
    M.from = k; M.mode = 'end'; M.bad = false; M.say = ''; render(); return;
  }
  if (M.mode === 'end') {
    const r = markPath(M.ledger, M.grid, M.from, k);
    if (!r.ok) { M.say = r.why; M.bad = true; M.mode = 'start'; M.from = -1; render(); return; }
    pathsSave(); M.mode = 'idle'; M.from = M.to = -1; M.bad = false; M.say = 'Path marked. Waiting for a robot.\nNo robot can do this yet.'; render();
  }
}

/* ---- the NEXT GOAL chip ---- */
function goalNow() {
  const u = U(), core = CG(); if (!u || !core || !u.state()) return null;
  const s = u.state(), ctx = ctxOf(u, core), rows = buildRows(core, s, ctx);
  let jobs = 0; try { jobs = pathsEnsure() ? M.ledger.paths().length : 0; } catch (e) { jobs = 0; }
  const hg = HK().goal ? HK().goal(s, { stage: u.stage(), marker: markerOf() }) : null;   /* an optional add-on (the drone map, &drones=1) may speak first; no add-on = nothing here */
  const lv = root.LI_GIFT && root.LI_GIFT.levelGoalNow ? root.LI_GIFT.levelGoalNow() : null;   /* &level=1: the one goal speaks (gift_day.js levelGoal); no flag = null */
  return lv || hg || nextGoal(s, { stage: u.stage(), marker: markerOf(), rows, jobs, core });
}
function chipTick() {
  const u = U(); if (!u || !u.ready() || !u.root()) return;
  let g = null; try { g = goalNow(); } catch (e) { g = null; } if (!g) return;
  let chip = document.getElementById('mn-goal');
  if (!chip) { chip = el('div'); chip.id = 'mn-goal'; chip.innerHTML = '<b>NEXT GOAL</b><span></span>'; u.root().appendChild(chip); document.body.classList.add('mn-on'); }
  const t = chip.querySelector('span'); if (t.textContent !== g.text) t.textContent = g.text; chip.dataset.rule = g.id;
}
function start() {
  const st = document.createElement('style'); st.textContent = CSS + (LV ? '\nbody.gd-clean #gd #gd-menu-btn{font-size:20px;min-height:52px}' : ''); document.head.appendChild(st);
  setInterval(chipTick, 400);
}
root.LI_MENU.open = open;
root.LI_MENU.goal = () => goalNow();
root.LI_MENU.render = render;
root.__menu = { open, goal: () => goalNow(), rows: () => rowsNow(), next: () => (U() ? nextRows(U().state()) : []), tab: t => { M.tab = t; return render(); }, ledger: () => M.ledger, grid: () => M.grid, at: () => M.at, tap: k => { M.mode = M.mode === 'idle' ? 'start' : M.mode; mapTap(k, U()); }, mode: () => M.mode, state: () => ({ tab: M.tab, mode: M.mode, say: M.say, bad: M.bad }), core: CORE, tick: chipTick };
start();
})(typeof window !== 'undefined' ? window : globalThis);

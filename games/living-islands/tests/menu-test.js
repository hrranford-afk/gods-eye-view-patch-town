/* THE PLAIN BUILD MENU (menu.js PART A, pure) in plain node: rows, needs, the next-goal rules, the path-mark action on the paths ledger, and the hygiene of the hooks.
   Run: node games/living-islands/tests/menu-test.js        Prints PASS or FAIL lines and "N of N checks passed".
   tests/menu_mutants.py breaks menu.js, gift_day.js, islands_look.html and MENU.md one line at a time and demands a FAIL from this file. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
globalThis.Paths = { terrain: require(path.join(ROOT, 'paths/terrain.js')), route: require(path.join(ROOT, 'paths/route.js')), paths: require(path.join(ROOT, 'paths/paths.js')) };
await import(pathToFileURL(path.join(ROOT, 'gift_day.js')).href);
await import(pathToFileURL(path.join(ROOT, 'menu.js')).href);
const G = globalThis.LI_GIFT.core, K = globalThis.LI_MENU.core, Tt = globalThis.Paths.terrain, Pp = globalThis.Paths.paths;
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : '  got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)));
const st = (o) => Object.assign({ planks: 0, rope: 0, glass: 0, metal: 0 }, o || {});
const withStock = (s, o) => Object.assign({}, s, { stock: st(o) });
const canNormal = s => id => G.canBuild(s, id);
const rowsOf = (s, o) => K.buildRows(G, s, Object.assign({ physical: false, can: canNormal(s) }, o || {}));
const goalOf = (s, o) => K.nextGoal(s, Object.assign({ stage: G.stageOf(s), marker: null, rows: rowsOf(s), jobs: 0, core: G }, o || {}));

/* ---------------- the cards copy ---------------- */
{
  const files = JSON.parse(rd('buildpack/cards/index.json')).slice().sort();
  eq(K.CARDS.map(c => c.id).sort(), files, 'the menu knows exactly the cards in buildpack/cards/index.json');
  let same = true;
  K.CARDS.forEach(c => { const j = JSON.parse(rd('buildpack/cards/' + c.id + '.json')); same = same && j.name === c.name && j.level === c.level && j.outcome === c.outcome && JSON.stringify(j.parts) === JSON.stringify(c.parts) && JSON.stringify(j.tender_order || []) === JSON.stringify(c.tender_order) && JSON.stringify((j.recipes || []).map(r => r.output.part)) === JSON.stringify(c.recipes); });
  ok(same, 'every card copy matches its card file: name, level, outcome, parts, tender order, recipe outputs');
  ok(K.CARDS.every(c => c.does && c.does.length <= 40 && c.does.split(' ').length <= 8), 'each card has a short plain line: ' + K.CARDS.map(c => c.does.length).join(','));
  const pics = JSON.parse(rd('buildpack/pictures/index.json'));
  ok(Array.isArray(pics) && pics.length === 0, 'pictures/index.json has no art yet, so every row uses a drawn icon (if art arrives this check must be revisited)');
}

/* ---------------- needs: held or short ---------------- */
{
  const s0 = Object.assign({}, G.newState(7)), s = withStock(s0, { planks: 4, rope: 1 });
  const r = K.needRows([{ part: 'planks', count: 4 }, { part: 'rope', count: 2 }, { part: 'metal', count: 1 }], s);
  eq(r.map(x => [x.have, x.need, x.ok]), [[4, 4, true], [1, 2, false], [0, 1, false]], 'needs read the real stock: exactly enough is held, one short is short');
  eq(K.needRows([{ part: 'planks', count: 5 }], withStock(s0, { planks: 4 }))[0].ok, false, 'one short of the count is red');
  eq(K.needRows([{ part: 'planks', count: 5 }], withStock(s0, { planks: 5 }))[0].ok, true, 'exactly the count is green');
  eq(K.heldOf('plank', withStock(s0, { planks: 3 })), 3, 'a card "plank" is the yard planks');
  eq(K.heldOf('tin', withStock(s0, { metal: 2 })), 2, 'a card "tin" is the yard metal');
  eq(K.heldOf('float', Object.assign({}, s0, { finds: ['float', 'rope', 'float'] })), 2, 'a float is counted from the shore finds');
  eq(K.heldOf('sawn_timber', withStock(s0, { planks: 9, rope: 9, glass: 9, metal: 9 })), 0, 'a part nothing makes yet is never held');
  eq(K.heldOf('planks', null), 0, 'no state, nothing held');
}

/* ---------------- rows: the five builds ---------------- */
{
  const base = G.canned('evening', 11);
  let r = rowsOf(withStock(base, {}));
  eq(r.map(x => x.id).sort(), ['cistern', 'cottage', 'hide', 'jetty', 'kiosk'], 'the rows are the five builds of the game');
  ok(r.every(x => x.kind === 'build' && x.name && x.does && x.icon === x.id && x.needs.length > 0), 'each row has a name, a line, an icon and its needs');
  ok(r.every(x => x.status !== 'ready'), 'with an empty yard nothing is ready');
  r = rowsOf(withStock(base, { planks: 1, metal: 3 }));
  ok(r.find(x => x.id === 'cistern').status === 'ready' && r.find(x => x.id === 'cistern').needs.every(q => q.ok), 'cistern needs 3 metal and 1 plank: with both it is ready and every need is green');
  eq(r[0].id, 'cistern', 'a ready row comes first');
  r = rowsOf(withStock(base, { planks: 1, metal: 2 }));
  ok(r.find(x => x.id === 'cistern').status === 'short' && /Short: 1 metal\./.test(r.find(x => x.id === 'cistern').why), 'one metal short: the row is short and says "' + r.find(x => x.id === 'cistern').why + '"');
  // the needs on a row are the game's own numbers
  r = rowsOf(withStock(base, { planks: 20, rope: 20, glass: 20, metal: 20 }));
  ok(r.every(x => { const need = G.BUILD_NEEDS[x.id]; return Object.keys(need).every(k => x.needs.find(q => q.id === k && q.need === need[k])) && x.needs.length === Object.keys(need).length; }), 'row needs equal gift_day BUILD_NEEDS for every build');
  ok(r.every(x => x.status === 'ready'), 'with plenty of everything all five are ready');
  // ready if and only if the game says it can be built, over a sweep of stocks
  let agree = true, cnt = 0;
  for (let a = 0; a <= 12; a += 2) for (let b = 0; b <= 4; b++) for (let g = 0; g <= 2; g++) for (let m = 0; m <= 4; m++) {
    const s = withStock(base, { planks: a, rope: b, glass: g, metal: m });
    rowsOf(s).forEach(x => { const c = G.canBuild(s, x.id); cnt++; if ((x.status === 'ready') !== c.ok) agree = false; x.needs.forEach(q => { if (q.have !== s.stock[q.id] || q.ok !== (q.have >= q.need)) agree = false; }); });
  }
  ok(agree && cnt > 1000, 'over ' + cnt + ' stock sweeps: ready equals canBuild, and every held count is the real stock');
  // one build a year
  const chosen = Object.assign({}, withStock(base, { planks: 9, rope: 9, glass: 9, metal: 9 }), { build: 'cistern' });
  r = rowsOf(chosen);
  ok(r.find(x => x.id === 'cistern').status === 'chosen' && r.filter(x => x.status === 'ready').length === 0, 'after one is chosen it says chosen and no other is offered as ready');
  ok(r.filter(x => x.status === 'locked').every(x => /One thing at a time|chosen/i.test(x.why)), 'the others say one thing at a time: ' + r.filter(x => x.status === 'locked').map(x => x.why).join(' | '));
  // cash
  const broke = Object.assign({}, withStock(base, { planks: 9, rope: 9, glass: 9, metal: 9 }), { ledger: Object.assign({}, base.ledger, { cash: 10 }) });
  r = rowsOf(broke);
  ok(r.every(x => x.status !== 'ready') && r.some(x => x.why === 'Not enough cash.'), 'no cash: nothing is ready and the line says "Not enough cash."');
  // physical: the dock is the opening, not a choice
  const ph = rowsOf(withStock(base, { planks: 9, rope: 9, glass: 9, metal: 9 }), { physical: true, can: id => ({ ok: id !== 'jetty' }) });
  ok(ph.find(x => x.id === 'jetty').status === 'dock' && /dock goes up first/i.test(ph.find(x => x.id === 'jetty').why), 'with the physical layer the jetty row is the dock and says it goes up first');
  const ph2 = rowsOf(Object.assign({}, base, { dockDone: true }), { physical: true, can: () => ({ ok: false, why: 'x' }) });
  eq(ph2.find(x => x.id === 'jetty').status, 'done', 'a finished dock says done');
  // easy needs change the numbers: the row follows
  const re = rowsOf(Object.assign({}, withStock(base, { planks: 1, metal: 2 }), { easy: true }));
  ok(re.find(x => x.id === 'cistern').status === 'ready' && re.find(x => x.id === 'cistern').needs.find(q => q.id === 'metal').need === 2, 'on Easy the cistern needs 2 metal and the row follows the game (needsOf)');
  ok(rowsOf(withStock(base, { planks: 1, metal: 2 })).find(x => x.id === 'cistern').status === 'short', 'Easy off: 2 metal is short');
  // closest to ready comes first among the short ones
  r = rowsOf(withStock(base, { planks: 1, metal: 2, rope: 0 }));
  const sh = r.filter(x => x.status === 'short'), tot = x => x.needs.reduce((a, q) => a + Math.max(0, q.need - q.have), 0);
  ok(sh.every((x, i) => i === 0 || tot(sh[i - 1]) <= tot(x)), 'short rows are listed nearest-to-ready first');
}

/* ---------------- the NEXT rows: cards that cannot be built yet ---------------- */
{
  const s0 = G.canned('evening', 5), rich = withStock(s0, { planks: 20, rope: 20, glass: 20, metal: 20 });
  const nx = K.nextRows(withStock(s0, {}));
  eq(nx.map(x => x.id), ['viewing_platform', 'turbine_shed', 'crane_quay', 'reed_hide'], 'four NEXT rows, one per card');
  ok(nx.every(x => x.kind === 'next' && x.status === 'next' && x.why && x.needs.length > 0), 'each NEXT row is marked next, has its needs and one reason');
  ok(K.nextRows(rich).every(x => x.status === 'next'), 'even with a full yard a card is never buildable here');
  eq(nx.find(x => x.id === 'turbine_shed').why, 'Needs level 3. Not open yet.', 'turbine shed: level 3');
  eq(nx.find(x => x.id === 'crane_quay').why, 'Needs level 3. Not open yet.', 'crane quay: level 3');
  eq(nx.find(x => x.id === 'reed_hide').why, 'Missing: glass pane. A tender order.', 'wildlife hide card: the glass pane comes by tender order');
  eq(nx.find(x => x.id === 'viewing_platform').why, 'Short: 6 planks, 2 rope.', 'viewing platform with an empty yard: what is short (the float is a find)');
  eq(K.nextRows(Object.assign({}, rich, { finds: ['float'] })).find(x => x.id === 'viewing_platform').why, 'Parts held. No build job yet.', 'viewing platform with everything held still says there is no build job (honest)');
  ok(nx.every(x => x.why.length <= 60), 'reasons are one short line');
  const cr = nx.find(x => x.id === 'crane_quay'); ok(cr.needs.find(q => q.id === 'pulley_block').have === 0 && !cr.needs.find(q => q.id === 'pulley_block').ok, 'a part nothing makes is red with 0 held');
  ok(nx.find(x => x.id === 'reed_hide').needs.find(q => q.id === 'planks').have === 0, 'card needs read the real yard stock (empty yard: 0 planks)');
  eq(K.nextRows(withStock(s0, { planks: 2 })).find(x => x.id === 'reed_hide').needs.find(q => q.id === 'planks').have, 2, 'and follow it (2 planks held)');
}

/* ---------------- the goal rules ---------------- */
{
  const mdSrc = rd('MENU.md'), ids = K.GOAL_RULES.map(r => r.id);
  ok(ids.length === new Set(ids).size && ids[ids.length - 1] === 'G99', 'rule ids are unique and G99 (the fallback) is last');
  ok(ids.every(i => mdSrc.indexOf('| ' + i + ' |') >= 0), 'every goal rule id has its own row in the MENU.md table');
  ok((mdSrc.match(/^\| G\d\d \|/gm) || []).length === ids.length, 'MENU.md lists exactly ' + ids.length + ' rules');
  let order = true; const rowIds = (mdSrc.match(/^\| G\d\d \|/gm) || []).map(x => x.slice(2, 5)); rowIds.forEach((x, i) => { if (x !== ids[i]) order = false; });
  ok(order, 'the MENU.md table is in the same order as the code');
  const B = G.canned('evening', 3), now = (o) => goalOf(Object.assign({}, B, o.s || {}), o.x);
  const cases = [
    ['G01', { s: {}, x: { stage: 'dock', marker: 'spares' } }, 'Open the spares crate on the dock.'],
    ['G01', { s: {}, x: { stage: 'yard', marker: 'cplank' } }, 'Carry the plank to the yard.'],
    ['G01', { s: {}, x: { stage: 'yard', marker: 'crate' } }, 'Carry the crate up the beach.'],
    ['G01', { s: {}, x: { stage: 'yard', marker: 'heavy' } }, 'Tap the crate. It takes two.'],
    ['G01', { s: {}, x: { stage: 'jobs', marker: 'beamA' } }, 'Hold the glowing end. Carry the beam.'],
    ['G02', { s: {}, x: { stage: 'dock', marker: 'float' } }, 'Row out and bring in the plank.'],
    ['G03', { s: {}, x: { stage: 'dock', marker: 'unload' } }, 'Row in and unload at the beach.'],
    ['G04', { s: {}, x: { stage: 'evening', marker: 'site' } }, 'Hold the glowing spot at the build site.'],
    ['G05', { s: {}, x: { stage: 'evening', marker: 'open' } }, 'Open the crate.'],
    ['G06', { s: { easy: true, spares: { open: true }, fault: [null, null, 'battery'] }, x: { stage: 'dock', marker: null } }, 'Fit a battery to the stalled robot.'],
    ['G10', { s: {}, x: { stage: 'dock' } }, 'Row out to the glow.'],
    ['G11', { s: {}, x: { stage: 'arrive' } }, 'Tap the crate on the beach.'],
    ['G12', { s: { dry: null, water: true, finds: ['float', 'rope'], plank: true }, x: { stage: 'jobs' } }, 'Find a dry place to sleep.'],
    ['G13', { s: { dry: 'hut', water: false, finds: ['float', 'rope'], plank: true }, x: { stage: 'jobs' } }, 'Put the barrel out for rain.'],
    ['G14', { s: { dry: 'hut', water: true, finds: ['float'], plank: true }, x: { stage: 'jobs' } }, 'Look along the shore. Find 1 more.'],
    ['G14', { s: { dry: 'hut', water: true, finds: [], plank: true }, x: { stage: 'jobs' } }, 'Look along the shore. Find 2 more.'],
    ['G15', { s: { dry: 'hut', water: true, finds: ['float', 'rope'], plank: false }, x: { stage: 'jobs' } }, 'Fit a plank on the old jetty.'],
    ['G16', { s: { crate1: false }, x: { stage: 'delivery' } }, 'Wait on the beach for the boat.'],
    ['G17', { s: { crate1: true }, x: { stage: 'delivery' } }, 'Open the catalogue. Order something small.'],
    ['G18', { s: { parts: 2 }, x: { stage: 'yard' } }, 'Start a carrier. Use a track link.'],
    ['G19', { s: { parts: 0 }, x: { stage: 'yard' } }, 'Find a track link: crate or old hull.'],
    ['G20', { s: { letter2: false }, x: { stage: 'evening' } }, 'Open the evening crate.'],
    ['G21', { s: { letter2: true, stock: st({ planks: 1, metal: 3 }) }, x: { stage: 'evening' } }, 'Build the rain cistern.'],
    ['G22', { s: { letter2: true, stock: st({ planks: 1, metal: 1 }) }, x: { stage: 'evening' } }, 'Get 2 more metal for the rain cistern.'],
    ['G23', { s: { letter2: true, stock: st({}), ledger: Object.assign({}, B.ledger, { cash: 1 }) }, x: { stage: 'evening' } }, 'Open Build. See what is missing.'],
    ['G24', { s: { bottle: false }, x: { stage: 'night', marker: 'lantern' } }, 'Light the lantern.'],
    ['G25', { s: { bottle: false }, x: { stage: 'night', marker: null } }, 'Find the bottle on the beach.'],
    ['G26', { s: { bottle: true }, x: { stage: 'night', marker: null } }, 'Rest. The day is nearly done.'],
    ['G27', { s: {}, x: { stage: 'done', jobs: 0 } }, 'Open the build menu, then Paths. Mark a path.'],
    ['G28', { s: {}, x: { stage: 'done', jobs: 2 } }, 'Your path waits for a robot. You can mark another.'],
    ['G99', { s: {}, x: { stage: 'nowhere' } }, 'Look around. Tap what glows.']
  ];
  cases.forEach(([id, o, text]) => { const g = now(o); ok(g.id === id && g.text === text, 'goal ' + id + ': "' + text + '"' + (g.id === id && g.text === text ? '' : '  got ' + g.id + ' "' + g.text + '"')); });
  eq([...new Set(cases.map(c => c[0]))].sort(), ids.slice().sort(), 'every rule has a case above');
  // priorities
  eq(now({ s: { letter2: true, stock: st({ planks: 1, metal: 3 }) }, x: { stage: 'evening', marker: 'site' } }).id, 'G04', 'a marker the world shows beats the stage line');
  eq(now({ s: { letter2: true, stock: st({ planks: 1, metal: 3 }) }, x: { stage: 'evening', marker: 'lantern' } }).id, 'G21', 'the lantern does not hide "build" in the evening');
  eq(now({ s: { bottle: true }, x: { stage: 'done', marker: 'lantern' } }).id, 'G27', 'the lantern ring is only a night goal: on a finished day the path goal stands');
  eq(now({ s: {}, x: { stage: 'nowhere', marker: 'lantern' } }).id, 'G99', 'the lantern ring outside the night falls through to the fallback');
  eq(now({ s: { letter2: true, stock: st({ planks: 3, rope: 1, metal: 3 }) }, x: { stage: 'evening' } }).text, 'Build the rain cistern.', 'when two builds are ready the cheapest comes first (cistern before hide)');
  // the goal follows the stock
  const E = Object.assign({}, G.canned('evening', 9), { letter2: true });
  const seq = [{}, { metal: 1 }, { metal: 2, planks: 1 }, { metal: 3, planks: 1 }].map(o => goalOf(withStock(E, o)).text);
  ok(seq[0] !== seq[3] && seq[3] === 'Build the rain cistern.' && /^Get \d more/.test(seq[1]) && seq[1] !== seq[2], 'the goal changes as stock arrives: ' + seq.join(' / '));
  // a goal never claims anything is done
  const everyText = [];
  for (let i = 0; i < 6; i++) { const s = G.canned(G.STAGES[i], 4); everyText.push(goalOf(s).text, goalOf(withStock(s, { planks: 20, rope: 20, glass: 20, metal: 20 })).text); }
  ok(everyText.every(t => t.length <= 48 && t.split(/\s+/).length <= 9), 'every goal is one short line (at most 48 letters, 9 words)');
  ok(everyText.every(t => !/\b(built|finished|done)\b/i.test(t) || /The day is nearly done/.test(t)), 'no goal says a build is finished');
  ok(G.STAGES.slice(0, 6).every(sg => goalOf(G.canned(sg, 2)).id !== 'G99'), 'every canned stage of the day has its own goal, never the fallback');
  ok(K.nextGoal(B, undefined).id.length === 3, 'a call with no context still answers');
  eq(K.nextGoal(B, { stage: 'evening', rows: null }).id, 'G20' === 'G20' && B.letter2 ? 'G23' : 'G20', 'a missing row list does not crash');
}

/* ---------------- paths: grid, mark, honest job ---------------- */
{
  const H = (x, z) => (x < 0 ? -1 : 2) + (z > 40 ? (z - 40) * 0.5 : 0);   // sea west of x=0, steep slope south of z=40
  const g = K.buildGrid(H, [{ x: 20, z: 20 }], { n: 16, cell: 3, cx: 24, cz: 24 });
  ok(g.grid.w === 16 && g.grid.h === 16 && g.grid.cells.length === 256, 'the grid is 16 x 16 (the ledger\'s largest)');
  const cellAt = (x, z) => g.grid.cells[K.cellOfXZ(g.at, x, z)];
  ok(cellAt(1, 1).wetness === 0 && cellAt(1, 1).surface === 'grass', 'dry high ground is grass, dry');
  ok(K.cellOfXZ(g.at, -100, 0) === -1, 'a point off the map has no cell');
  { const at = g.at; eq(K.cellOfXZ(at, at.x0 + 4.5 * at.cell, at.z0 + 1.5 * at.cell), 1 * 16 + 4, 'a point 4 cells east and 1 south is cell 20 (row by row)'); eq(K.xzOfCell(at, 20), { x: at.x0 + 4.5 * at.cell, z: at.z0 + 1.5 * at.cell }, 'cell 20 is centred 4 cells east and 1 south'); let rt = true; for (let k = 0; k < 256; k++) { const q = K.xzOfCell(at, k); if (K.cellOfXZ(at, q.x, q.z) !== k) rt = false; } ok(rt, 'every cell finds itself again from its centre'); }
  const dry = K.buildGrid(() => 2, [], { n: 4, cell: 3, cx: 0, cz: 0 }), wet = K.buildGrid(() => 0.4, [], { n: 4, cell: 3, cx: 0, cz: 0 }), sea = K.buildGrid(() => -1, [], { n: 4, cell: 3, cx: 0, cz: 0 }), hill = K.buildGrid((x) => 5 + x * 0.5, [], { n: 4, cell: 3, cx: 0, cz: 0 }), seal = K.buildGrid(() => 2, [{ x: 0, z: 0 }], { n: 4, cell: 3, cx: 0, cz: 0 });
  ok(dry.grid.cells[0].wetness === 0 && wet.grid.cells[0].wetness === 2 && sea.grid.cells[0].wetness === 3, 'wetness: dry above 1 m, wet at 0.3 to 0.6 m, water below 0.3 m');
  ok(Tt.legality(wet.grid.cells[0]).reason === 'wetland' && Tt.legality(sea.grid.cells[0]).legal === false, 'wet ground and water are not legal for a path');
  ok(hill.grid.cells[0].slope === 50 && Tt.legality(hill.grid.cells[0]).reason === 'too steep', 'a 50 percent slope is too steep');
  ok(seal.grid.cells.some(c => c.protectedHabitat) && !dry.grid.cells.some(c => c.protectedHabitat), 'a cell near a seal is protected habitat; others are not');
  eq(JSON.stringify(K.buildGrid(H, [], { n: 16, cell: 3, cx: 24, cz: 24 }).grid), JSON.stringify(K.buildGrid(H, [], { n: 16, cell: 3, cx: 24, cz: 24 }).grid), 'the grid is the same every time');

  const flat = K.buildGrid(() => 3, [], { n: 16, cell: 3, cx: 24, cz: 24 }).grid, L = Pp.createPaths({ grid: flat, sources: [], cause: 'test' });
  const snap0 = JSON.stringify(L.snapshot());
  let r = K.markPath(L, flat, 0, 5);
  ok(r.ok && r.path === 'path1' && r.cells.length === 6 && r.cells[0] === 0 && r.cells[5] === 5, 'marking two spots six cells apart makes a path of those cells');
  const jl = K.jobLines(L);
  ok(jl.length === 1 && jl[0].steps === 6 && jl[0].state === 'routed' && jl[0].waiting === true && /Waiting for a robot/.test(jl[0].say), 'the job says "' + jl[0].say + '" and is waiting');
  ok(L.segments().every(s => s.state === 'routed' && s.cells.every(c => c.work === 'natural' && c.rubble === 0)), 'every segment is only routed: no cell cleared, spread or packed');
  eq(L.finishedCells().length, 0, 'no cell is finished: nothing is built by the mark');
  eq(L.rubble().total, 0, 'no rubble is moved or invented');
  const free = L.travelRoute(0, 5), fresh = Pp.createPaths({ grid: flat, sources: [], cause: 'test' }).travelRoute(0, 5);
  eq(free, fresh, 'a marked path gives no speed bonus: the travel route is the same as untouched ground');
  eq(L.log().map(e => e.type), ['create', 'survey', 'route'], 'three log entries (create, survey, route) and no more');
  // refusals change nothing
  const snap1 = JSON.stringify(L.snapshot());
  const refusals = [[K.markPath(L, flat, 3, 3), 'Pick two different spots.'], [K.markPath(L, flat, 2, 20), 'That spot is on a path already.'], [K.markPath(L, flat, -1, 4), 'That is off the map.'], [K.markPath(L, flat, 0, 999), 'That is off the map.'], [K.markPath(L, flat, 16, 16 * 15 + 15), 'Too far. A path is up to 12 steps.']];
  refusals.forEach(([x, why]) => ok(x.ok === false && x.why === why, 'refused: "' + why + '"' + (x.why === why ? '' : ' got ' + x.why)));
  ok(JSON.stringify(L.snapshot()) === snap1, 'refused marks leave the ledger byte-identical');
  r = K.markPath(L, flat, 16, 21);
  ok(r.ok && r.path === 'path2' && r.cells.every(c => [0, 1, 2, 3, 4, 5].indexOf(c) < 0), 'a second path avoids the cells the first one owns');
  eq(K.jobLines(L).map(j => j.id), ['path1', 'path2'], 'two jobs listed');
  { // a path in the way: the planner is asked to go round, and a refused mark leaves nothing behind
    const small = Tt.makeGrid({ w: 4, h: 3, cells: Array.from({ length: 12 }, () => ({ slope: 0, wetness: 0, protectedHabitat: false, surface: 'grass' })) }), L4 = Pp.createPaths({ grid: small, sources: [], cause: 'test' });
    ok(K.markPath(L4, small, 4, 7).ok, 'a path along the middle row of a small map');
    const before = JSON.stringify(L4.snapshot()), cut = K.markPath(L4, small, 0, 8);
    ok(!cut.ok && cut.why === 'No safe way between them.', 'a second path may not cross the first: "' + cut.why + '"');
    ok(JSON.stringify(L4.snapshot()) === before, 'and the refused mark leaves no half-made path in the ledger');
  }
  // wet start, protected start, no way
  const bad = K.buildGrid((x) => (x < 20 ? 0.4 : 3), [{ x: 36, z: 24 }], { n: 16, cell: 3, cx: 24, cz: 24 }).grid, L2 = Pp.createPaths({ grid: bad, sources: [], cause: 'test' });
  const wetCell = bad.cells.findIndex(c => c.wetness >= 2), protCell = bad.cells.findIndex(c => c.protectedHabitat), dryCell = bad.cells.findIndex(c => c.wetness === 0 && !c.protectedHabitat && c.slope <= 15);
  const w = K.markPath(L2, bad, wetCell, dryCell), pr = K.markPath(L2, bad, dryCell, protCell);
  ok(!w.ok && w.why === 'Too wet there. Pick another spot.', 'a wet start is refused in plain words: ' + w.why);
  ok(!pr.ok && pr.why === 'Animals live there. Pick another spot.', 'a protected end is refused in plain words: ' + pr.why);
  ok(L2.paths().length === 0 && L2.log().length === 1, 'neither refusal left a trace in the ledger (only its creation is logged)');
  // walled off: a column of wet cells splits the map
  const cells = [];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) cells.push({ slope: 0, wetness: i === 2 ? 3 : 0, protectedHabitat: false, surface: 'grass' });
  const wall = Tt.makeGrid({ w: 4, h: 4, cells }), L3 = Pp.createPaths({ grid: wall, sources: [], cause: 'test' }), nw = K.markPath(L3, wall, 0, 3);
  ok(!nw.ok && nw.why === 'No safe way between them.' && L3.paths().length === 0, 'a wall of water: "' + nw.why + '" and no half-made path is left');
  ok(['protected habitat', 'wetland', 'too steep', 'no legal route from 1 to 2', 'belongs to segment', 'outside the grid', 'something odd', 'cells, longer than the short path limit'].map(K.plainPathWhy).every(t => t.length < 48), 'plain reasons are short');
  eq(K.plainPathWhy('weird'), 'Cannot mark that one.', 'an unknown reason still gets a plain answer');
  { // the job lines follow the ledger honestly, whatever state it reaches
    const L5 = Pp.createPaths({ grid: flat, sources: [], cause: 'test' }); K.markPath(L5, flat, 0, 3);
    const seg = L5.segments()[0].id; L5.clear({ segment: seg, cause: 'test', witness: { toolAtSegment: true, routeClear: true } });
    const j = K.jobLines(L5)[0];
    ok(j.state === 'cleared' && j.waiting === false && j.say === 'Cleared.', 'a cleared job is not "waiting for a robot": "' + j.say + '"');
    L5.rollback({ segment: seg, cause: 'test', witness: { rubbleGatheredBack: true } });
    ok(K.jobLines(L5)[0].state === 'blocked' && K.jobLines(L5)[0].say === 'Stopped.', 'a stopped job says Stopped.');
  }
  // honest states
  ok(K.jobLines(L).every(j => j.state !== 'open' && !/Finished/.test(j.say)), 'no job is ever shown finished');
  ok(JSON.stringify(Pp.restorePaths(L.snapshot()).snapshot()) === JSON.stringify(L.snapshot()), 'the ledger restores from its own snapshot (what the page keeps in storage)');
}

/* ---------------- worn paths from the game ---------------- */
{
  const yard = { apron: { x: 41, z: 11 }, work: [{ x: 53, z: 17, via: [] }, { x: 39, z: 27, via: [[40, 20]] }], worn: { alphas: [0, 0.17] } };
  const w = K.wornRoutes(yard);
  ok(w.length === 2 && w[0].wear === 0 && Math.abs(w[1].wear - 0.5) < 1e-9, 'worn routes: wear is the game\'s alpha over its maximum (0.34): 0 and 0.5');
  eq(w[1].via, [{ x: 40, z: 20 }], 'a route keeps its via points');
  ok(K.wornRoutes(null).length === 0 && K.wornRoutes({ apron: { x: 0, z: 0 }, work: [{ x: 1, z: 1 }], worn: null })[0].wear === 0, 'no yard, or no wear data, gives none or zero wear');
  ok(K.wornRoutes({ apron: { x: 0, z: 0 }, work: [{ x: 1, z: 1 }], worn: { alphas: [9] } })[0].wear === 1, 'wear never goes above 1');
  const camp = rd('camp_start.js'); ok(/PATH = \{ cap: 160/.test(rd('where_from.js')) && new RegExp('Wh\\.wearAlpha').test(camp) && K.WEAR_MAX === Number(/maxA: ([.\d]+)/.exec(rd('where_from.js'))[1]), 'WEAR_MAX is the game\'s own maximum alpha (where_from.js PATH.maxA)');
}

/* ---------------- hygiene: purity, flag, hooks, readability ---------------- */
{
  const M = rd('menu.js'), GD = rd('gift_day.js'), HT = rd('islands_look.html');
  const partA = M.slice(0, M.indexOf('PART B: the page layer')), codeA = partA.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  ok(!/Math\.random|Date\.now|performance\.now|new Date|document\.|window\.|setTimeout|setInterval|localStorage/.test(codeA), 'part A uses no random, no clock, no timer, no page and no storage');
  ok(/if \(!\/\[\?&\]\(menu\|level\)=1\/\.test\(location\.search\) \|\| !\/\[\?&\]game=gift\/\.test\(location\.search\)\) return;/.test(M), 'part B returns unless the page has game=gift and menu=1');
  const hookLines = GD.split('\n').filter(l => /MENU_ON|LI_MENU|__giftUi/.test(l));
  ok(hookLines.length >= 2 && hookLines.length <= 4, 'gift_day.js has ' + hookLines.length + ' lines that mention the menu (limit 4)');
  const tokens = (GD.match(/MENU_ON|LI_MENU|__giftUi/g) || []).length;
  ok(tokens >= 5 && tokens <= 6, 'gift_day.js mentions the menu ' + tokens + ' times in all (limit 6)');
  ok(/const MENU_ON = GIFT && Q0\.get\('menu'\) === '1';/.test(GD) && /if \(MENU_ON\) root\.__giftUi = /.test(GD) && /if \(MENU_ON && root\.LI_MENU && root\.LI_MENU\.open\(\)\) return;/.test(GD), 'the hook lines are flag-gated: MENU_ON needs GIFT and menu=1');
  ok(/MENU HOOK \(&menu=1 only/.test(GD), 'the hook block is clearly marked');
  ok(/&&\/\[\?&\]\(menu\|level\)=1\/\.test\(location\.search\)\)document\.write\('<script src="paths\/terrain\.js"><\\\/script><script src="paths\/route\.js"><\\\/script><script src="paths\/paths\.js"><\\\/script><script src="menu\.js">/.test(HT) && /game=gift\/\.test\(location\.search\)&&\/\[\?&\]\(menu\|level\)=1/.test(HT), 'the page loads the menu and the three paths files only with game=gift and menu=1');
  const css = /const CSS = `([\s\S]*?)`;/.exec(M)[1], sizes = [...css.matchAll(/font-size:\s*(\d+)px/g)].map(x => +x[1]).concat([...css.matchAll(/font:\s*[\w ]*?(\d+)px/g)].map(x => +x[1]));
  ok(sizes.length >= 12 && Math.min(...sizes) >= 18, 'every font size in the menu CSS is at least 18 px (smallest ' + Math.min(...sizes) + ', ' + sizes.length + ' sizes)');
  const mins = [...css.matchAll(/min-height:\s*(\d+)px/g)].map(x => +x[1]);
  ok(mins.length >= 4 && Math.min(...mins) >= 48, 'every button min-height is at least 48 px (smallest ' + Math.min(...mins) + ')');
  ok(/#mn-goal\{[^}]*font:700 22px/.test(css) && /pointer-events:none/.test(/#mn-goal\{[^}]*\}/.exec(css)[0]), 'the goal chip is 22 px and never catches a tap meant for the island');
  ok(/#fff7c2/.test(css) && /#1d1a14/.test(css), 'dark text on a light chip (high contrast)');
  ok(!/touchstart|touchend|pointerdown/.test(M.replace(/\/\*[\s\S]*?\*\//g, '')), 'the menu adds no touch handlers of its own on the island (cards use the game\'s click buttons)');
  const forbidden = /camp_start|custody_bridge|polish|spotter|physical\.js/;
  ok(!forbidden.test(M.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/LI_PHYS[^;]*;/g, '')), 'menu.js does not load or touch camp_start, custody_bridge, polish or spotter');
  const iconIds = [...K.CARDS.map(c => c.id), 'jetty', 'cottage', 'cistern', 'hide', 'kiosk', 'path'];
  ok(iconIds.every(id => new RegExp('\\b' + id + ': \'<').test(M)), 'every row has a drawn icon: ' + iconIds.length + ' icons');
  const md = rd('MENU.md');
  ok(/## What is NOT proven/.test(md) && /## NEXT GOAL rules/.test(md) && /islands_look\.html\?game=gift&menu=1/.test(md), 'MENU.md has the rules table, the flag and what is not proven');
}
/* ---------------- command-layer review (g-fix-cmd): findings 4, 9, 11, 12 ---------------- */
{
  /* 9: a glass float is a shore find, not a workshop job */
  const card = K.CARDS.find(c => c.id === 'viewing_platform'), s0 = G.initial ? G.initial() : {};
  const w = K.nextWhy(card, Object.assign({}, s0, { stock: st({ planks: 6, rope: 2 }), finds: [] }));
  ok(/float/i.test(w) && /shore/i.test(w) && !/workshop/i.test(w), 'a missing glass float says "find it on the shore", not "a workshop makes it": ' + w);
  /* 4: the goal chip and the ledger read the saved marks by ONE rule */
  const grid = K.buildGrid(() => 3, [], { n: 16, cell: 3, cx: 24, cz: 24 }).grid, L = Pp.createPaths({ grid, sources: [], cause: 'test' });
  L.survey({ path: 'path1', from: 17, to: 21, cause: 'test', witness: { surveyorAtSite: true } });
  const good = { seed: 7, snap: L.snapshot() };
  eq(K.loadMarks(JSON.stringify(good), 7, grid).paths().length, 1, 'good saved marks load, with one path');
  eq([K.loadMarks(JSON.stringify(good), 8, grid), K.loadMarks('not json', 7, grid), K.loadMarks(null, 7, grid), K.loadMarks(JSON.stringify({ seed: 7, snap: { paths: [1] } }), 7, grid)], [null, null, null, null], 'marks of another island, rubbish, nothing, or a snapshot with no grid load as nothing');
  const other = K.buildGrid(() => 0.4, [], { n: 16, cell: 3, cx: 24, cz: 24 }).grid;
  eq(K.loadMarks(JSON.stringify(good), 7, other), null, 'marks saved on other ground are dropped');
  const corrupt = JSON.parse(JSON.stringify(good)); corrupt.snap.paths[0].state = 'walked';
  eq(K.loadMarks(JSON.stringify(corrupt), 7, grid), null, 'corrupt marks (a path in an unknown state) are dropped, so the chip cannot count them');
  ok(/jobs = pathsEnsure\(\) \? M\.ledger\.paths\(\)\.length : 0/.test(rd('menu.js')), 'the goal chip counts jobs through the same checked ledger the map uses, never raw storage');
  /* 12: the goal after a path job still names something the player can do */
  ok(/mark another/i.test(K.nextGoal({}, { stage: 'done', marker: null, rows: [], jobs: 3, core: G }).text), 'with a path waiting, the chip says what can be done next: ' + K.nextGoal({}, { stage: 'done', marker: null, rows: [], jobs: 3, core: G }).text);
  /* 11: the legend is true: the grey cross is steep ground AND animal ground */
  const Ms = rd('menu.js'), Dm = rd('drones_map.js');
  ok(/Grey: steep or animals/.test(Ms) && /Grey: steep or animals/.test(Dm) && !/Grey: steep</.test(Ms) && !/Grey: steep'/.test(Dm), 'both legends say grey is steep or animals');
}
/* ---------------- the real menu (&level=1): which sections show ---------------- */
{
  const S = G.menuSections;
  eq(S(''), { build: false, sound: true, tester: true, level: false }, 'no flags: the Menu is as it was (tester tools stay, no build list)');
  eq(S('?game=gift&level=1'), { build: true, sound: true, tester: false, level: true }, '&level=1: build list and sound, tester tools hidden');
  eq(S('?game=gift&level=1&dev=1'), { build: true, sound: true, tester: true, level: true }, '&level=1&dev=1: build list, sound and tester tools');
  eq(S('?game=gift&menu=1'), { build: true, sound: true, tester: true, level: false }, '&menu=1 alone: unchanged, tester tools stay');
  eq(S('?game=gift&dev=1'), { build: false, sound: true, tester: true, level: false }, '&dev=1 alone changes nothing');
  eq(S('?game=gift&level=10').level, false, '&level=10 is not &level=1');
  ok(/\(menu\|level\)=1/.test(rd('islands_look.html')) && /\(menu\|level\)=1/.test(rd('menu.js')), '&level=1 loads exactly what &menu=1 loads (one regex each, no copied code)');
  ok(/if \(LEVEL_ON\) Q0\.set\('menu', '1'\)/.test(rd('gift_day.js')), '&level=1 turns the existing menu hooks on through the same flag (no second hook path)');
  ok(/\['notes', 'cat', 'chart', 'sleep', 'wait'\]\.forEach\(k => \{ if \(mk\[k\] && k !== main\) mn\.appendChild\(mk\[k\]\); \}\); if \(lvSec\.tester\) mn\.appendChild\(sk\);/.test(rd('gift_day.js')), 'the Skip tool is added only when menuSections says tester');
  ok(/if \(lvSec\.tester && GIFT && Q0\.get\('physical'\) !== '0'\) \{ const eb/.test(rd('gift_day.js')) && /dv\.id = 'gd-dev-btn'; if \(lvSec\.tester\) mn\.appendChild\(dv\);/.test(rd('gift_day.js')), 'the Easy toggle and the Test controls button are added only when menuSections says tester');
  ok(/tester: lv \? dev : true/.test(rd('gift_day.js')), 'with &level=1 the tester tools follow dev=1 only');
}
console.log(n - bad + ' of ' + n + ' checks passed' + (bad ? ' (' + bad + ' FAILED)' : ''));
process.exit(bad ? 1 : 0);

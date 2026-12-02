// Locked test for PART 1 (terrain.js): terrain cells and legality. Do not edit to make a broken version pass.
// Pure: no files, no network, no timers, no built-in random.
const T = require('../terrain.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
function throws(fn) { try { fn(); } catch (e) { return e instanceof Error && e.name === 'Error'; } return false; }
let groups = 0;
function pass(msg) { groups++; console.log('PASS: ' + msg); }

check(T && ['makeCell', 'makeGrid', 'validateGrid', 'legality', 'isLegal', 'baseCost', 'indexOf', 'coordsOf', 'neighbours', 'adjacency', 'areNeighbours', 'legalMap', 'chainLegality'].every((k) => typeof T[k] === 'function'),
  'makeCell, makeGrid, validateGrid, legality, isLegal, baseCost, indexOf, coordsOf, neighbours, adjacency, areNeighbours, legalMap and chainLegality must be exported');
check(T.MAX_SIDE === 16 && T.SLOPE_MAX === 15 && T.WET_MIN === 2 && T.WET_MAX === 3 && T.FINISHED_COST === 2, 'MAX_SIDE must be 16, SLOPE_MAX 15, WET_MIN 2, WET_MAX 3 and FINISHED_COST 2');
check(J(T.SURFACES) === J(['grass', 'sand', 'bare', 'shingle']), 'SURFACES must be exactly grass, sand, bare, shingle in that order');
check(J(T.SURFACE_COST) === J({ grass: 4, sand: 5, bare: 3, shingle: 3 }), 'SURFACE_COST must be grass 4, sand 5, bare 3, shingle 3');

const cell = (slope, wetness, prot, surface) => ({ slope, wetness, protectedHabitat: !!prot, surface: surface || 'grass' });
const SL = [0, 1, 14, 15, 16, 40, 100], WE = [0, 1, 2, 3], SF = ['grass', 'sand', 'bare', 'shingle'];

// ---------------------------------------------------------------- makeCell
{
  const src = cell(3, 1, false, 'sand');
  const c = T.makeCell(src);
  check(J(c) === J(src), 'makeCell must return the same facts it was given');
  c.slope = 9;
  check(src.slope === 3, 'changing a cell returned by makeCell must not change the cell that was passed in');
  src.wetness = 0;
  check(T.makeCell(src).wetness === 0, 'makeCell must read the cell it is given each time');
  check(J(Object.keys(T.makeCell(cell(0, 0, false, 'bare'))).sort()) === J(['protectedHabitat', 'slope', 'surface', 'wetness']), 'a cell must have exactly slope, wetness, protectedHabitat and surface');
  const bad = [
    ['null', null], ['a number', 5], ['an array', []], ['a string', 'grass'],
    ['missing slope', { wetness: 0, protectedHabitat: false, surface: 'grass' }],
    ['missing wetness', { slope: 0, protectedHabitat: false, surface: 'grass' }],
    ['missing protectedHabitat', { slope: 0, wetness: 0, surface: 'grass' }],
    ['missing surface', { slope: 0, wetness: 0, protectedHabitat: false }],
    ['an extra field', Object.assign(cell(0, 0, false), { extra: 1 })],
    ['negative slope', cell(-1, 0, false)], ['slope over 100', cell(101, 0, false)], ['fractional slope', cell(1.5, 0, false)], ['text slope', cell('5', 0, false)], ['NaN slope', cell(NaN, 0, false)],
    ['negative wetness', cell(0, -1, false)], ['wetness 4', cell(0, 4, false)], ['fractional wetness', cell(0, 0.5, false)], ['text wetness', cell(0, '1', false)],
    ['text protectedHabitat', Object.assign(cell(0, 0, false), { protectedHabitat: 'yes' })], ['number protectedHabitat', Object.assign(cell(0, 0, false), { protectedHabitat: 1 })], ['null protectedHabitat', Object.assign(cell(0, 0, false), { protectedHabitat: null })],
    ['unknown surface', cell(0, 0, false, 'mud')], ['numeric surface', { slope: 0, wetness: 0, protectedHabitat: false, surface: 3 }], ['blank surface', { slope: 0, wetness: 0, protectedHabitat: false, surface: '' }]
  ];
  for (const [name, b] of bad) check(throws(() => T.makeCell(b)), 'makeCell must throw for ' + name);
  check(!throws(() => T.makeCell(cell(100, 3, true, 'shingle'))) && !throws(() => T.makeCell(cell(0, 0, false, 'grass'))), 'makeCell must accept slope 0 and 100, wetness 0 and 3');
  pass('makeCell checks every field and returns a copy');
}

// ---------------------------------------------------------------- legality
{
  let n = 0;
  for (const s of SL) for (const w of WE) for (const p of [false, true]) {
    const l = T.legality(cell(s, w, p));
    const exp = [];
    if (p) exp.push('protected habitat');
    if (w >= 2) exp.push('wetland');
    if (s > 15) exp.push('too steep');
    check(J(l.reasons) === J(exp), 'legality of slope ' + s + ' wetness ' + w + (p ? ' protected' : '') + ' must list ' + J(exp) + ' in that order, got ' + J(l.reasons));
    check(l.legal === (exp.length === 0), 'legal must be true exactly when there are no reasons (slope ' + s + ' wetness ' + w + ')');
    check(l.reason === exp.join(', '), 'reason must be the reasons joined with a comma and a space, got "' + l.reason + '"');
    check(T.isLegal(cell(s, w, p)) === l.legal, 'isLegal must agree with legality');
    n++;
  }
  check(n === 56, 'the table must cover every combination');
  check(T.legality(cell(15, 1, false)).legal === true, 'slope 15 and damp ground are legal');
  check(T.legality(cell(16, 0, false)).legal === false, 'slope 16 must be too steep');
  check(T.legality(cell(0, 2, false)).reason === 'wetland', 'wetness 2 must read exactly wetland');
  check(T.legality(cell(0, 0, true)).reason === 'protected habitat', 'a protected cell must read exactly protected habitat');
  check(T.legality(cell(30, 0, false)).reason === 'too steep', 'a steep cell must read exactly too steep');
  for (const sf of SF) check(T.isLegal(cell(0, 0, false, sf)), 'every surface can be legal: ' + sf);
  check(T.legality(cell(0, 0, false)).reason === '' && T.legality(cell(0, 0, false)).reasons.length === 0, 'a legal cell has no reason');
  check(throws(() => T.legality(null)) && throws(() => T.legality({ slope: 1 })) && throws(() => T.isLegal(cell(0, 9, false))), 'legality and isLegal must throw for a malformed cell');
  const frozen = Object.freeze(cell(0, 0, false));
  check(T.legality(frozen).legal === true, 'legality must work on a frozen cell');
  pass('legality: protected habitat, wetland and too steep, in a fixed order, exactly at the limits');
}

// ---------------------------------------------------------------- base cost
{
  const exp = (s, sf) => ({ grass: 4, sand: 5, bare: 3, shingle: 3 }[sf] + Math.floor(s / 5));
  for (const sf of SF) for (const s of [0, 4, 5, 9, 10, 14, 15, 16, 20, 100]) {
    check(T.baseCost(cell(s, 0, false, sf)) === exp(s, sf), 'baseCost of ' + sf + ' at slope ' + s + ' must be ' + exp(s, sf) + ', got ' + T.baseCost(cell(s, 0, false, sf)));
  }
  check(T.baseCost(cell(0, 3, true, 'sand')) === 5, 'baseCost must not depend on wetness or habitat');
  check(throws(() => T.baseCost({})), 'baseCost must throw for a malformed cell');
  for (const s of SL) for (const w of WE) for (const p of [false, true]) for (const sf of SF) {
    const c = cell(s, w, p, sf);
    if (T.isLegal(c)) check(T.baseCost(c) > T.FINISHED_COST, 'a finished cell must always be cheaper than any legal unfinished cell');
  }
  pass('baseCost: surface cost plus one per five percent of slope; a finished cell is always cheaper');
}

// ---------------------------------------------------------------- grids
const plain = (w, h, f) => { const cells = []; for (let i = 0; i < w * h; i++) cells.push(f ? f(i) : cell(0, 0, false)); return { w, h, cells }; };
{
  const g = T.makeGrid(plain(3, 2));
  check(g.w === 3 && g.h === 2 && g.cells.length === 6 && J(Object.keys(g).sort()) === J(['cells', 'h', 'w']), 'makeGrid must return exactly w, h and cells');
  check(!throws(() => T.makeGrid(plain(1, 1))) && !throws(() => T.makeGrid(plain(16, 16))) && !throws(() => T.makeGrid(plain(16, 1))) && !throws(() => T.makeGrid(plain(1, 16))), 'grids from 1 x 1 to 16 x 16 must be accepted');
  for (const [name, a] of [['width 0', plain(0, 2)], ['height 0', plain(2, 0)], ['width 17', plain(17, 1)], ['height 17', plain(1, 17)], ['negative width', { w: -1, h: 1, cells: [] }], ['fractional width', { w: 1.5, h: 1, cells: [cell(0, 0, false)] }], ['text width', { w: '2', h: 1, cells: plain(2, 1).cells }], ['too few cells', { w: 2, h: 2, cells: plain(2, 1).cells }], ['too many cells', { w: 1, h: 1, cells: plain(2, 1).cells }], ['cells not a list', { w: 1, h: 1, cells: {} }], ['no cells', { w: 1, h: 1 }], ['a bad cell', { w: 1, h: 1, cells: [{ slope: 1 }] }], ['null', null], ['a number', 3]]) {
    check(throws(() => T.makeGrid(a)), 'makeGrid must throw for ' + name);
  }
  const src = plain(2, 2);
  const g2 = T.makeGrid(src);
  g2.cells[0].slope = 77;
  check(src.cells[0].slope === 0, 'changing a grid returned by makeGrid must not change the input');
  src.cells[1].wetness = 3;
  check(g2.cells[1].wetness === 0, 'changing the input after makeGrid must not change the grid');
  check(T.validateGrid(g2) === true, 'validateGrid must return true for a good grid');
  for (const [name, b] of [['null', null], ['no w', { h: 1, cells: [cell(0, 0, false)] }], ['an extra field', Object.assign(plain(1, 1), { x: 1 })], ['a wrong cell count', { w: 2, h: 1, cells: [cell(0, 0, false)] }], ['a bad cell', { w: 1, h: 1, cells: [cell(0, 9, false)] }], ['size 17', plain(17, 1)]]) {
    check(throws(() => T.validateGrid(b)), 'validateGrid must throw for ' + name);
  }
  pass('makeGrid and validateGrid: sizes 1 to 16, exact cell count, copies in and out');
}

// ---------------------------------------------------------------- coordinates and neighbours
{
  const g = T.makeGrid(plain(5, 3));
  check(T.indexOf(g, 0, 0) === 0 && T.indexOf(g, 4, 0) === 4 && T.indexOf(g, 0, 1) === 5 && T.indexOf(g, 2, 2) === 12 && T.indexOf(g, 4, 2) === 14, 'indexOf must number cells row by row from the top left');
  for (let i = 0; i < 15; i++) { const c = T.coordsOf(g, i); check(c.x === i % 5 && c.y === Math.floor(i / 5) && T.indexOf(g, c.x, c.y) === i, 'coordsOf and indexOf must agree for cell ' + i); }
  check(J(T.coordsOf(g, 7)) === J({ x: 2, y: 1 }), 'coordsOf(7) on a 5 wide grid must be x 2, y 1');
  for (const [x, y] of [[5, 0], [0, 3], [-1, 0], [0, -1], [1.5, 0], ['1', 1]]) check(throws(() => T.indexOf(g, x, y)), 'indexOf must throw for (' + x + ',' + y + ')');
  for (const i of [-1, 15, 1.5, '3']) check(throws(() => T.coordsOf(g, i)) && throws(() => T.neighbours(g, i)), 'coordsOf and neighbours must throw for cell ' + J(i));
  check(J(T.neighbours(g, 0)) === J([1, 5]), 'the corner 0 must have neighbours 1 and 5');
  check(J(T.neighbours(g, 4)) === J([3, 9]), 'the corner 4 must have neighbours 3 and 9 and must not wrap to the next row');
  check(J(T.neighbours(g, 5)) === J([0, 6, 10]), 'cell 5 (left edge) must have neighbours 0, 6, 10 and must not wrap to the row above');
  check(J(T.neighbours(g, 6)) === J([1, 5, 7, 11]), 'an inner cell must have four neighbours in ascending order');
  check(J(T.neighbours(g, 14)) === J([9, 13]) && J(T.neighbours(g, 12)) === J([7, 11, 13]), 'bottom row neighbours must be right');
  check(J(T.neighbours(T.makeGrid(plain(1, 1)), 0)) === J([]), 'a 1 x 1 grid has no neighbours');
  check(J(T.neighbours(T.makeGrid(plain(1, 3)), 1)) === J([0, 2]) && J(T.neighbours(T.makeGrid(plain(3, 1)), 1)) === J([0, 2]), 'a single column or row must have two neighbours in the middle');
  const big = T.makeGrid(plain(16, 16));
  let edges = 0;
  for (let i = 0; i < 256; i++) {
    const nb = T.neighbours(big, i);
    check(nb.every((j, k) => j >= 0 && j < 256 && (k === 0 || nb[k - 1] < j)), 'neighbours must be in range and ascending');
    for (const j of nb) { check(T.neighbours(big, j).indexOf(i) >= 0, 'neighbour links must be mutual: ' + i + ' and ' + j); check(T.areNeighbours(big, i, j), 'areNeighbours must agree'); edges++; }
  }
  check(edges === 2 * (15 * 16 + 16 * 15), 'a 16 x 16 grid has 480 neighbour pairs, listed both ways');
  check(!T.areNeighbours(big, 0, 17) && !T.areNeighbours(big, 15, 16) && !T.areNeighbours(big, 5, 5) && !T.areNeighbours(big, 0, 256) && !T.areNeighbours(big, -1, 0), 'diagonals, row wraps, the same cell and cells outside are not neighbours');
  check(J(T.neighbours(g, 6)) === J(T.neighbours(g, 6)), 'neighbours must give the same answer every time');
  const adj = T.adjacency(big);
  check(Array.isArray(adj) && adj.length === 256 && adj.every((l, i) => J(l) === J(T.neighbours(big, i))), 'adjacency must list the neighbours of every cell, the same as neighbours');
  check(J(T.adjacency(T.makeGrid(plain(1, 1)))) === J([[]]) && throws(() => T.adjacency({ w: 2 })), 'adjacency of a 1 x 1 grid is one empty list, and a bad grid throws');
  adj[0].push(99);
  check(J(T.adjacency(big)[0]) === J([1, 16]), 'changing the lists adjacency returned must not change the next answer');
  pass('indexOf, coordsOf, neighbours: row by row, four-way, ascending, no wrapping');
}

// ---------------------------------------------------------------- legal map and chains
{
  const cs = [cell(0, 0, false), cell(0, 0, true), cell(0, 2, false), cell(20, 0, false), cell(15, 1, false), cell(0, 0, false)];
  const g = T.makeGrid({ w: 3, h: 2, cells: cs });
  check(J(T.legalMap(g)) === J([true, false, false, false, true, true]), 'legalMap must be true exactly for legal cells');
  check(throws(() => T.legalMap({ w: 1 })), 'legalMap must throw for a bad grid');

  // 3 x 3: 0 1 2 / 3 4 5 / 6 7 8 with 4 protected, 5 wet, 7 steep, 8 protected and wet
  const gg = T.makeGrid(plain(3, 3, (i) => ({ 4: cell(0, 0, true), 5: cell(0, 2, false), 7: cell(30, 0, false), 8: cell(0, 3, true) }[i] || cell(0, 0, false))));
  const ok = (cells) => T.chainLegality(gg, cells);
  check(J(ok([0, 1, 2])) === J({ ok: true, reason: '', badCell: null }), 'a legal chain must give ok true, an empty reason and badCell null');
  check(ok([3]).ok && ok([0]).ok, 'a single legal cell is a chain');
  check(ok([0, 1, 2, 5]).ok === false && ok([0, 1, 2, 5]).reason === 'cell 5 is wetland' && ok([0, 1, 2, 5]).badCell === 5, 'a wet cell must read "cell 5 is wetland"');
  check(ok([3, 4]).reason === 'cell 4 is protected habitat' && ok([3, 4]).badCell === 4, 'a protected cell must read "cell 4 is protected habitat"');
  check(ok([6, 7]).reason === 'cell 7 is too steep', 'a steep cell must read "cell 7 is too steep"');
  check(ok([5, 8]).reason === 'cell 5 is wetland', 'the first bad cell is reported, cell 5 before cell 8');
  check(ok([2, 5, 8]).badCell === 5, 'the first bad cell is reported, not the last');
  check(T.chainLegality(gg, [8]).reason === 'cell 8 is protected habitat, wetland', 'several reasons must be listed in the fixed order');
  check(ok([0, 1, 0]).ok === false && ok([0, 1, 0]).reason === 'cell 0 is used twice' && ok([0, 1, 0]).badCell === 0, 'a repeated cell must read "cell 0 is used twice"');
  check(ok([0, 0]).reason === 'cell 0 is used twice', 'the same cell twice in a row is used twice, not a neighbour step');
  check(ok([0, 4]).ok === false && ok([0, 4]).reason === 'cell 0 and cell 4 are not neighbours', 'a diagonal step is not a neighbour step, and that is reported before the cell itself being protected');
  check(ok([2, 3]).reason === 'cell 2 and cell 3 are not neighbours', 'the end of one row and the start of the next are not neighbours');
  check(ok([0, 2]).reason === 'cell 0 and cell 2 are not neighbours', 'a gap is not a neighbour step');
  check(ok([0, 9]).reason === 'cell 9 is outside the grid' && ok([0, 9]).badCell === 9, 'a cell past the end must read "cell 9 is outside the grid"');
  check(ok([-1]).reason === 'cell -1 is outside the grid' && ok([1.5]).ok === false && ok(['0']).ok === false && ok([null]).ok === false, 'bad cell numbers are outside the grid');
  check(ok([]).ok === false && ok([]).reason === 'the chain has no cells' && ok([]).badCell === null, 'an empty chain must read "the chain has no cells"');
  check(ok(null).ok === false && ok('012').ok === false && ok({}).ok === false, 'a chain that is not a list is refused');
  check(throws(() => T.chainLegality({ w: 2 }, [0])), 'chainLegality must throw for a bad grid');
  const chain = [0, 1, 2];
  ok(chain);
  check(J(chain) === J([0, 1, 2]), 'chainLegality must not change the chain');
  const fz = Object.freeze({ w: 3, h: 3, cells: Object.freeze(gg.cells.map((c) => Object.freeze(Object.assign({}, c)))) });
  check(T.chainLegality(fz, [0, 1]).ok, 'chainLegality must work on a frozen grid');
  // a long snake across a 16 x 16 grid with one bad cell
  const big = T.makeGrid(plain(16, 16, (i) => (i === 200 ? cell(0, 0, true) : cell(2, 0, false))));
  const snake = []; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) snake.push(y * 16 + (y % 2 ? 15 - x : x));
  check(T.chainLegality(big, snake).badCell === 200 && T.chainLegality(big, snake.slice(0, snake.indexOf(200))).ok, 'a long chain must be checked all the way to its last cell');
  pass('legalMap and chainLegality: first problem reported in cell order, with the exact words');
}

console.log('PASS: ' + groups + ' test groups passed');

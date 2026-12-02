/* Build card validator for The Gift's build pack. Pure JavaScript, no files, no network.
   A card describes one structure: its exact parts, how raw finds are refined into parts, the robot fittings
   it needs, its build stages, size budget, picture and rails. validateCard(card) -> { ok, errors[] }.
   validatePack(cards) -> { ok, errors[] } (also checks the cards against each other). */
(function () {
  const STOCKS = ['plank', 'rope', 'glass', 'metal'];
  const FINDS = ['float', 'rope_coil', 'grey_plank', 'buoy', 'tin_lid', 'shell', 'fish_box', 'net'];
  const MADE = ['sawn_timber', 'tin_sheet', 'metal_pipe', 'glass_pane', 'turbine_wheel', 'pulley_block', 'binoculars'];
  const PARTS = STOCKS.concat(FINDS, MADE);
  const FITTINGS = ['timber_sling', 'winding_drum', 'glass_cradle', 'tow_skid'];
  const OUTCOMES = ['power', 'visitors', 'workshop', 'wildlife'];
  /* which fitting a robot needs to move a part (null = a bare claw can do it) */
  const NEEDS = { plank: 'timber_sling', grey_plank: 'timber_sling', sawn_timber: 'timber_sling', fish_box: null,
    rope: 'winding_drum', rope_coil: 'winding_drum', net: 'winding_drum',
    glass: 'glass_cradle', float: 'glass_cradle', glass_pane: 'glass_cradle',
    metal: 'tow_skid', tin_lid: null, tin_sheet: 'tow_skid', metal_pipe: 'tow_skid',
    buoy: null, shell: null, turbine_wheel: null, pulley_block: null, binoculars: null };
  const BANNED = ['blood', 'gore', 'kill', 'corpse', 'death', 'dead', 'murder', 'gun', 'torture'];
  const isInt = (n) => Number.isInteger(n);
  const isStr = (s) => typeof s === 'string' && s.trim().length > 0;
  function partsToMap(list, errors, where) {
    const m = {};
    if (!Array.isArray(list) || list.length === 0) { errors.push(where + ' must be a non-empty list of { part, count }'); return m; }
    list.forEach((p, i) => {
      if (!p || !PARTS.includes(p.part)) { errors.push(where + '[' + i + '] has an unknown part: ' + (p && p.part)); return; }
      if (!isInt(p.count) || p.count < 1) { errors.push(where + '[' + i + '] count must be a whole number of 1 or more'); return; }
      m[p.part] = (m[p.part] || 0) + p.count;
    });
    return m;
  }
  function validateCard(c) {
    const e = [];
    if (!c || typeof c !== 'object') return { ok: false, errors: ['card must be an object'] };
    if (!isStr(c.id) || !/^[a-z][a-z0-9_]*$/.test(c.id)) e.push('id must be lower-case words joined by underscores');
    if (!isStr(c.name)) e.push('name is required');
    if (!OUTCOMES.includes(c.outcome)) e.push('outcome must be one of ' + OUTCOMES.join(', '));
    if (!isInt(c.level) || c.level < 1) e.push('level must be a whole number of 1 or more');
    const parts = partsToMap(c.parts, e, 'parts');
    const total = Object.values(parts).reduce((a, b) => a + b, 0);
    if (total > 24) e.push('a card may use at most 24 pieces in total (a tablet player has to carry them), this one uses ' + total);
    // stages
    if (!Array.isArray(c.stages) || c.stages.length < 3 || c.stages.length > 4) e.push('stages must be a list of 3 or 4 stages');
    else {
      const sum = {};
      c.stages.forEach((s, i) => {
        if (!s || !isStr(s.name)) { e.push('stage ' + (i + 1) + ' needs a name'); return; }
        const m = partsToMap(s.parts, e, 'stage ' + (i + 1) + ' parts');
        Object.keys(m).forEach((k) => { sum[k] = (sum[k] || 0) + m[k]; });
      });
      const keys = new Set(Object.keys(parts).concat(Object.keys(sum)));
      keys.forEach((k) => { if ((parts[k] || 0) !== (sum[k] || 0)) e.push('the stages must add up to the parts exactly: ' + k + ' is ' + (parts[k] || 0) + ' in parts but ' + (sum[k] || 0) + ' across the stages'); });
    }
    // refining
    const refine = c.refine === undefined ? [] : c.refine;
    const refTo = {};
    if (!Array.isArray(refine)) e.push('refine must be a list');
    else refine.forEach((r, i) => {
      if (!r || !FINDS.concat(MADE, STOCKS).includes(r.from)) e.push('refine[' + i + '] has an unknown from: ' + (r && r.from));
      if (!r || !PARTS.includes(r.to)) e.push('refine[' + i + '] has an unknown to: ' + (r && r.to));
      else {
        if (!parts[r.to]) e.push('refine[' + i + '] makes ' + r.to + ' but the card does not use it');
        refTo[r.to] = true;
      }
      if (!r || !isInt(r.count) || r.count < 1) e.push('refine[' + i + '] count must be a whole number of 1 or more');
      if (!r || !(r.needs === 'bare_claw' || FITTINGS.includes(r.needs))) e.push('refine[' + i + '] needs must be bare_claw or one of the four fittings');
      if (r && r.from === r.to) e.push('refine[' + i + '] cannot turn a part into itself');
    });
    // fittings: exactly what the parts need
    const need = new Set();
    Object.keys(parts).forEach((p) => { if (NEEDS[p]) need.add(NEEDS[p]); });
    refine.forEach((r) => { if (r && FITTINGS.includes(r.needs)) need.add(r.needs); });
    const have = Array.isArray(c.fittings) ? c.fittings : null;
    if (!have || have.some((f) => !FITTINGS.includes(f))) e.push('fittings must be a list using only: ' + FITTINGS.join(', '));
    else {
      need.forEach((f) => { if (!have.includes(f)) e.push('the card needs the fitting ' + f + ' to move its parts but does not list it'); });
      have.forEach((f) => { if (!need.has(f)) e.push('the card lists the fitting ' + f + ' but nothing in it needs it'); });
      if (new Set(have).size !== have.length) e.push('fittings must not repeat');
    }
    // reachability: every part is a stock, a find, refined, ordered by ship, or a lucky find
    const ship = new Set(Array.isArray(c.ship_order) ? c.ship_order : []);
    const lucky = new Set(Array.isArray(c.lucky_find) ? c.lucky_find : []);
    Object.keys(parts).forEach((p) => {
      if (!(STOCKS.includes(p) || FINDS.includes(p) || refTo[p] || ship.has(p) || lucky.has(p))) e.push('the part ' + p + ' cannot be reached: it is not a stock or a find, and is not refined, ordered by ship or marked as a lucky find');
    });
    ship.forEach((p) => { if (!parts[p]) e.push('ship_order lists ' + p + ' but the card does not use it'); });
    lucky.forEach((p) => { if (!parts[p]) e.push('lucky_find lists ' + p + ' but the card does not use it'); });
    // size
    const sz = c.size;
    if (!sz || !Array.isArray(sz.footprint_m) || sz.footprint_m.length !== 2 || sz.footprint_m.some((n) => typeof n !== 'number' || n <= 0 || n > 30)) e.push('size.footprint_m must be [width, depth] in metres, each above 0 and at most 30');
    if (!sz || !isInt(sz.live_triangles) || sz.live_triangles < 300 || sz.live_triangles > 4000) e.push('size.live_triangles must be a whole number from 300 to 4000 (the tablet budget)');
    // picture, clue, rails, story, earns
    if (!isStr(c.image) || !/^[A-Za-z0-9_\-]+\.(jpg|jpeg|png)$/.test(c.image)) e.push('image must be a plain file name ending .jpg, .jpeg or .png (no spaces, no folders)');
    if (!c.clue || !isStr(c.clue.colour) || !isStr(c.clue.mark)) e.push('clue needs a colour and a mark (a clue is colour and marks, never writing)');
    if (!c.rails || c.rails.lettering !== false || c.rails.danger_shown !== false) e.push('rails must say lettering false and danger_shown false');
    if (!isStr(c.story) || c.story.length > 200) e.push('story is required and must be 200 characters or fewer');
    else {
      const low = c.story.toLowerCase();
      BANNED.forEach((w) => { if (new RegExp('\\b' + w + '\\b').test(low)) e.push('story uses a word we do not use: ' + w); });
      if (/@|https?:|www\./.test(low)) e.push('story must not contain addresses or links');
    }
    if (!c.earns || typeof c.earns !== 'object' || !((typeof c.earns.cash_per_day === 'number' && c.earns.cash_per_day >= 0) || isStr(c.earns.protects))) e.push('earns needs cash_per_day (a number, 0 or more) or protects (a sentence)');
    return { ok: e.length === 0, errors: e };
  }
  function validatePack(cards) {
    const e = [];
    if (!Array.isArray(cards) || cards.length === 0) return { ok: false, errors: ['a pack must be a non-empty list of cards'] };
    const ids = new Set(), imgs = new Set();
    cards.forEach((c, i) => {
      const r = validateCard(c);
      r.errors.forEach((m) => e.push('card ' + (c && c.id ? c.id : '#' + (i + 1)) + ': ' + m));
      if (c && c.id) { if (ids.has(c.id)) e.push('duplicate card id ' + c.id); ids.add(c.id); }
      if (c && c.image) { if (imgs.has(c.image)) e.push('two cards use the same picture ' + c.image); imgs.add(c.image); }
    });
    return { ok: e.length === 0, errors: e };
  }
  const api = { validateCard, validatePack, STOCKS, FINDS, MADE, PARTS, FITTINGS, OUTCOMES, NEEDS };
  if (typeof module !== 'undefined') module.exports = api; else { window.LI_BUILDCARD = api; }
})();

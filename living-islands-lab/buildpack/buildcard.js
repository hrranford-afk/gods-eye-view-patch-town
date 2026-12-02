/* Build card validator for The Gift's build pack. Pure JavaScript, no files, no network.
   A card describes one structure: its exact parts, the recipes that make any part that is not simply gathered,
   the robot tools it needs (the owner's engineering pack vocabulary), its build stages, size budget, picture and rails.
   validateCard(card) -> { ok, errors[] }.  validatePack(cards) -> { ok, errors[] } (also checks the cards against each other).
   Vocabulary sources: gift_day.js STOCKS and FINDS (the game's own ids) and the owner's engineering parts.json (tools, mounts, findTools). */
(function () {
  /* the game's ids (gift_day.js at origin/citylab/cloud-islands) */
  const STOCKS = ['planks', 'rope', 'glass', 'metal'];
  const FINDS = ['float', 'rope', 'plank', 'buoy', 'tin', 'shell', 'crate', 'net'];
  /* made parts: a card may use one only if a recipe on the card makes it, or it is a tender order */
  const MADE = ['sawn_timber', 'tin_sheet', 'metal_pipe', 'glass_pane', 'turbine_wheel', 'pulley_block', 'binoculars'];
  const PARTS = Array.from(new Set(STOCKS.concat(FINDS, MADE)));
  /* ids we used before the game's ids were checked: the error says what the game calls it */
  const OLD_IDS = { rope_coil: 'rope', grey_plank: 'plank', tin_lid: 'tin', fish_box: 'crate' };
  /* keys the old card format had; each now gets a plain error saying what replaced it */
  const OLD_KEYS = { refine: 'recipes', fittings: 'tools', ship_order: 'tender_order', lucky_find: 'tender_order (an item is only found if it is a real find id)' };
  const OUTCOMES = ['power', 'visitors', 'workshop', 'wildlife'];
  /* tools and mounts, copied from the engineering pack parts.json (PROPOSED game rules, no verified numbers) */
  const MOUNTS = { W1: 'small wrist', W2: 'large wrist (takes W1 tools only through a reducer)', F1: 'small front rail', F2: 'heavy front rail', D1: 'small deck rail', D2: 'heavy deck rail', H1: 'tow hitch', B1: 'small drive bay', B2: 'heavy drive bay' };
  const TOOLS = {
    jaw: { name: 'Padded fingers', mount: 'W1' }, grapple: { name: 'Timber grapple', mount: 'W1' }, suction: { name: 'Twin suction yoke', mount: 'W1' },
    magnet: { name: 'Magnetic pickup', mount: 'W1' }, hook: { name: 'Rounded hook comb', mount: 'W1' }, planter: { name: 'Dibber and plug cup', mount: 'W1' },
    watering: { name: 'Watering rose', mount: 'W1' }, inspect: { name: 'Survey probe', mount: 'W1' }, blade: { name: 'Small blade', mount: 'F1' },
    scoop: { name: 'Small scoop', mount: 'F1' }, tamper: { name: 'Small tamper', mount: 'F1' }, heavy_blade: { name: 'Wide blade', mount: 'F2' },
    heavy_scoop: { name: 'Wide scoop', mount: 'F2' }, heavy_tamper: { name: 'Roller tamper', mount: 'F2' }, fork: { name: 'Fork saddle', mount: 'D2' },
    gantry: { name: 'Crane boom', mount: 'D2' }, basket: { name: 'Padded basket', mount: 'D1' }, tank: { name: 'Water tank', mount: 'D1' },
    cradle: { name: 'Pane cradle', mount: 'D1' }, saddle: { name: 'Timber saddle', mount: 'D1' }, trailer: { name: 'Low trailer', mount: 'H1' },
    winch: { name: 'Winch module', mount: 'D2' } };
  /* parts.json findTools: which tools can move each find. Any ONE of them is enough. */
  const FIND_TOOLS = { float: ['jaw', 'basket'], rope: ['jaw', 'hook', 'basket'], plank: ['grapple', 'saddle', 'fork'], buoy: ['jaw', 'basket', 'hook'],
    tin: ['jaw', 'magnet'], shell: ['jaw', 'basket'], crate: ['fork', 'basket'], net: ['hook', 'basket'], pane: ['suction', 'cradle'] };
  /* A stock or made part is moved like the nearest real find. OUR ASSUMPTION: parts.json has no entry for these.
     planks like a plank, rope like rope, glass (bottles) like a float, metal like a tin, a pane like the pack's pane. */
  const MOVES_LIKE = { planks: 'plank', rope: 'rope', glass: 'float', metal: 'tin', sawn_timber: 'plank', tin_sheet: 'tin', metal_pipe: 'tin',
    glass_pane: 'pane', turbine_wheel: 'crate', pulley_block: 'shell', binoculars: 'shell' };
  /* the one rack a recipe may use besides a listed tool (physical contract: stationary rack, empty load, power off) */
  const RACK = 'workshop_rack';
  const toolsFor = (part) => FIND_TOOLS[FINDS.includes(part) ? part : MOVES_LIKE[part]] || [];
  const mountsOf = (card) => Array.from(new Set((card && Array.isArray(card.tools) ? card.tools : []).filter((t) => TOOLS[t]).map((t) => TOOLS[t].mount)));
  const BANNED = ['blood', 'gore', 'kill', 'corpse', 'death', 'dead', 'murder', 'gun', 'torture'];
  const isInt = (n) => Number.isInteger(n);
  const isStr = (s) => typeof s === 'string' && s.trim().length > 0;
  const unknownPart = (id) => 'an unknown part: ' + id + (OLD_IDS[id] ? ' (the game calls it ' + OLD_IDS[id] + ')' : '');
  function partsToMap(list, errors, where) {
    const m = {};
    if (!Array.isArray(list) || list.length === 0) { errors.push(where + ' must be a non-empty list of { part, count }'); return m; }
    list.forEach((p, i) => {
      if (!p || !PARTS.includes(p.part)) { errors.push(where + '[' + i + '] has ' + unknownPart(p && p.part)); return; }
      if (!isInt(p.count) || p.count < 1) { errors.push(where + '[' + i + '] count must be a whole number of 1 or more'); return; }
      m[p.part] = (m[p.part] || 0) + p.count;
    });
    return m;
  }
  /* Conservation units rule (TUNING): every piece, of any part, counts as 1 unit. A recipe must account for every unit:
     units in = units out + waste. More out than in would make mass from nothing; fewer would lose it without saying. */
  function checkRecipes(c, parts, e) {
    const recipes = c.recipes === undefined ? [] : c.recipes;
    const made = {}, ids = new Set(), valid = [];
    if (!Array.isArray(recipes)) { e.push('recipes must be a list'); return { recipes: [], made, ok: false }; }
    recipes.forEach((r, i) => {
      const w = 'recipes[' + i + ']'; let good = true; const bad = (m) => { e.push(w + ' ' + m); good = false; };
      if (!r || typeof r !== 'object') { e.push(w + ' must be an object'); return; }
      if (!isStr(r.id) || !/^[a-z][a-z0-9_]*$/.test(r.id)) bad('needs an id in lower-case words joined by underscores');
      else { if (ids.has(r.id)) bad('has the same id as another recipe: ' + r.id); ids.add(r.id); }
      const inp = partsToMap(r.inputs, e, w + ' inputs'); if (!Array.isArray(r.inputs) || !r.inputs.length) good = false;
      const inTotal = Object.values(inp).reduce((a, b) => a + b, 0);
      if (!r.output || !PARTS.includes(r.output.part)) bad('has ' + unknownPart(r.output && r.output.part) + ' as its output');
      else if (!MADE.includes(r.output.part)) bad('makes ' + r.output.part + ' but only made parts (' + MADE.join(', ') + ') can be made; stocks and finds are gathered');
      else if (inp[r.output.part]) bad('cannot use ' + r.output.part + ' to make itself');
      if (!r.output || !isInt(r.output.count) || r.output.count < 1) bad('output count must be a whole number of 1 or more');
      if (!isInt(r.time) || r.time < 1) bad('time must be a whole number of game minutes, 1 or more');
      if (typeof r.energy !== 'number' || !(r.energy > 0)) bad('energy must be a number above 0 (abstract units)');
      if (!isInt(r.waste) || r.waste < 0) bad('waste must be a whole number of units, 0 or more (what is left over or lost)');
      if (!(r.by === RACK || TOOLS[r.by])) bad('by must be one of the tools or ' + RACK + ', got: ' + r.by);
      else if (r.by !== RACK && !(Array.isArray(c.tools) && c.tools.includes(r.by))) bad('is done by ' + r.by + ' but the card does not list that tool');
      if (good && inTotal > 0) {
        if (r.output.count + r.waste > inTotal) bad('makes mass from nothing: ' + inTotal + ' units in but ' + r.output.count + ' out and ' + r.waste + ' waste');
        else if (r.output.count + r.waste < inTotal) bad('does not account for every unit: ' + inTotal + ' in but only ' + (r.output.count + r.waste) + ' out plus waste (say what is left over)');
      }
      if (good) { valid.push({ id: r.id, inp, out: r.output.part, n: r.output.count }); }
    });
    return { recipes: valid, made, ok: valid.length === recipes.length };
  }
  function validateCard(c) {
    const e = [];
    if (!c || typeof c !== 'object') return { ok: false, errors: ['card must be an object'] };
    Object.keys(OLD_KEYS).forEach((k) => { if (c[k] !== undefined) e.push(k + ' is not used any more: use ' + OLD_KEYS[k]); });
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
    // tools: from the pack vocabulary, and every part's tool set covered by at least one listed tool
    const tools = Array.isArray(c.tools) && c.tools.length ? c.tools : null;
    if (!tools || tools.some((t) => !TOOLS[t])) e.push('tools must be a non-empty list using only the pack tools: ' + Object.keys(TOOLS).join(', '));
    else if (new Set(tools).size !== tools.length) e.push('tools must not repeat');
    const listed = tools ? tools.filter((t) => TOOLS[t]) : [];
    // recipes
    const rc = checkRecipes(c, parts, e);
    const recipes = Array.isArray(c.recipes) ? c.recipes : [];
    // tender orders
    const tender = new Set();
    if (c.tender_order !== undefined && !Array.isArray(c.tender_order)) e.push('tender_order must be a list of part ids');
    else (c.tender_order || []).forEach((p) => {
      if (!PARTS.includes(p)) e.push('tender_order has ' + unknownPart(p));
      else if (tender.has(p)) e.push('tender_order lists ' + p + ' twice');
      else tender.add(p);
    });
    // reachability: every part is gathered (stock or find), made by a recipe whose inputs are reachable, or ordered by tender
    const reach = new Set(STOCKS.concat(FINDS, Array.from(tender)));
    for (let moved = true; moved;) { moved = false; rc.recipes.forEach((r) => { if (!reach.has(r.out) && Object.keys(r.inp).every((k) => reach.has(k))) { reach.add(r.out); moved = true; } }); }
    Object.keys(parts).forEach((p) => {
      if (!reach.has(p)) e.push('the part ' + p + ' cannot be reached: it is not a stock or a find, no recipe on the card makes it from reachable inputs, and it is not a tender order');
    });
    rc.recipes.forEach((r) => {
      Object.keys(r.inp).forEach((k) => { if (!reach.has(k)) e.push('recipe ' + r.id + ' needs ' + k + ' which cannot be reached'); });
      const used = parts[r.out] || rc.recipes.some((o) => o !== r && o.inp[r.out]);
      if (!used) e.push('recipe ' + r.id + ' makes ' + r.out + ' but the card does not use it');
    });
    tender.forEach((p) => { if (!parts[p] && !rc.recipes.some((r) => r.inp[p])) e.push('tender_order lists ' + p + ' but the card does not use it'); });
    // conservation of the made parts the card uses: a made part may not be both ordered and made (one clear origin)
    tender.forEach((p) => { if (rc.recipes.some((r) => r.out === p)) e.push(p + ' is both a tender order and made by a recipe: pick one origin'); });
    // tool cover
    if (tools && !tools.some((t) => !TOOLS[t])) {
      Object.keys(parts).forEach((p) => {
        const ok = toolsFor(p);
        if (!ok.some((t) => listed.includes(t))) e.push('no listed tool can move ' + p + ': it needs one of ' + ok.join(', '));
      });
      rc.recipes.forEach((r) => Object.keys(r.inp).forEach((p) => {
        if (!toolsFor(p).some((t) => listed.includes(t))) e.push('no listed tool can move ' + p + ' (an input of recipe ' + r.id + '): it needs one of ' + toolsFor(p).join(', '));
      }));
      listed.forEach((t) => {
        const moves = Object.keys(parts).concat(...rc.recipes.map((r) => Object.keys(r.inp))).some((p) => toolsFor(p).includes(t));
        const does = recipes.some((r) => r && r.by === t);
        if (!moves && !does) e.push('the card lists the tool ' + t + ' but nothing in it needs it');
      });
    }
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
    if (c.level_reason !== undefined && !isStr(c.level_reason)) e.push('level_reason must be a sentence if present');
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
  const api = { validateCard, validatePack, STOCKS, FINDS, MADE, PARTS, TOOLS, MOUNTS, FIND_TOOLS, MOVES_LIKE, RACK, OUTCOMES, toolsFor, mountsOf };
  if (typeof module !== 'undefined') module.exports = api; else { window.LI_BUILDCARD = api; }
})();

// STORY ENGINE for The Gift (Living Islands).
// Pure logic: which letter or event is due, in what order, fired once, logged, saved and restored.
// No page, no 3D, no clock, no built-in random (a seeded hash is used), no network.
// The engine never changes stock, money or items: it NAMES an effect and the caller applies it
// through the game's own ledgers, then tells the engine (markApplied) so it is recorded exactly once.
(function () {
  'use strict';
  const VERSION = 1;
  // ---- calendar (the same table as gift_day.js CAL_*): 360-day year, twelve 30-day months, day 1 = 1 May
  const CAL_MONTHS = ['May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March', 'April'];
  const CAL_YEAR = 360, CAL_MONTH = 30;
  const CAL_SEASONS = [['spring', 1, 30], ['summer', 31, 120], ['autumn', 121, 210], ['winter', 211, 300], ['spring', 301, 360]];
  // ---- the Great Wash (storm.js GW_DAY0 and GW_END): once, from day 842 to the end of year three
  const GW_FROM = 842, GW_TO = 1080;
  const GW_FLAGS = ['wash_signs', 'great_wash_done'];
  const FIRST_STORM_MAX_UNITS = 35; // a small storm: about 35 units, no hulk (storm.js NHEAP_SMALL)
  const DRAW_RATE = 0.62, SECOND_RATE = 0.12, DRAWN_PER_DAY = 2, FAR_FACTOR = 0.55, LEAN_FACTOR = 1.5;
  const FAR = ['hoard', 'woods', 'reef', 'seals', 'rock', 'skerry_east', 'sea'];
  const ATT = ['trust', 'distrust', 'investigate', 'share'];
  const EFFECT_KEYS = ['stock', 'flags_set', 'flags_clear', 'attitude', 'credit_delta', 'cash_delta', 'counts', 'food_days', 'delivery_delay_days'];
  const ENGINE_KEYS = ['flags_set', 'flags_clear', 'attitude']; // soft story state the engine keeps itself
  const MAX_TEXT = 260, MAX_LETTER = 330, MAX_PRELUDE = 700, MIN_TEXT = 25;
  const NUM_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const ID = /^[A-Za-z0-9_]+$/;
  const RELATION_OK = /someone who has always thought of you as family/gi;

  const words = (a) => new RegExp('(^|[^A-Za-z])(' + a.join('|') + ')(?![A-Za-z])', 'i');
  const BAN = {
    ai: words(['ai', 'a\\.i\\.', 'artificial', 'intelligence', 'chatbot', 'language model', 'algorithm', 'neural', 'gpt', 'machine learning', 'sentient', 'software', 'computer program']),
    relation: words(['relative', 'relatives', 'family', 'families', 'uncle', 'aunt', 'mother', 'father', 'mum', 'mom', 'dad', 'brother', 'sister', 'parent', 'parents', 'cousin', 'grandfather', 'grandmother', 'grandparent', 'nephew', 'niece', 'son', 'daughter', 'kin', 'heir', 'related']),
    brand: words(['google', 'amazon', 'apple', 'microsoft', 'facebook', 'tesla', 'disney', 'nike', 'lego', 'ikea', 'walmart', 'starbucks', 'netflix', 'samsung', 'sony', 'toyota', 'roomba', 'ebay', 'twitter', 'instagram', 'coca-cola', 'pepsi', 'mcdonald', 'youtube', 'iphone', 'android', 'wikipedia', 'kleenex', 'velcro', 'tupperware', 'post-it', 'whatsapp', 'tiktok', 'uber', 'ford', 'bmw', 'volvo', 'ikea', 'nokia']),
    place: words(['london', 'paris', 'britain', 'british', 'england', 'english', 'scotland', 'scottish', 'ireland', 'irish', 'france', 'french', 'american', 'america', 'canada', 'canadian', 'iceland', 'norway', 'europe', 'african', 'africa', 'asia', 'atlantic', 'pacific', 'cornwall', 'wales', 'devon', 'brittany', 'japan', 'china', 'india', 'germany', 'spain', 'italy', 'new york', 'california', 'alaska', 'hebrides', 'orkney', 'shetland', 'greenland', 'north sea', 'mediterranean', 'baltic', 'australia', 'mexico', 'brazil']),
    gore: words(['blood', 'bloody', 'bleed', 'bleeding', 'corpse', 'gore', 'gory', 'severed', 'entrails', 'mutilated', 'dismember', 'decapitated', 'stabbed', 'maggot', 'maggots', 'skull', 'murder', 'killed', 'kill', 'suicide']),
    despair: words(['hopeless', 'doomed', 'despair', 'die', 'died', 'dying', 'death', 'dead', 'drowned', 'drown']),
    money: words(['reward', 'bonus', 'prize', 'payment', 'earn', 'earned', 'pounds', 'cash', 'profit']),
    speech: words(['humanity', 'mankind', 'the world', 'the future', 'mission', 'purpose', 'destiny', 'saving', 'save the', 'save us']),
    markup: /[<>]/,
    helperSlip: words(['office', 'uncle', 'inheritance'])
  };
  // '£' and '$' are not word characters: match them directly as well
  BAN.money = new RegExp(BAN.money.source + '|[£$]', 'i');

  const cp = (o) => JSON.parse(JSON.stringify(o));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const isInt = (n) => typeof n === 'number' && isFinite(n) && Math.floor(n) === n;
  const isNum = (n) => typeof n === 'number' && isFinite(n);
  const isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
  const isStr = (s) => typeof s === 'string';
  const fail = (m) => { throw new Error(m); };
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

  // ---- seeded hash: a pure function of (seed, key). No state, so repeated calls agree.
  function fnv(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }
  function rand(seed, key) {
    let h = fnv((seed >>> 0) + '|' + key);
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  // ---- calendar helpers
  function calOf(day) {
    if (!isInt(day) || day < 0) fail('calendar: day must be a whole number, 0 or more');
    if (day === 0) return { day: 0, year: 0, yearDay: 0, month: 0, monthName: 'prelude', dom: 0, season: 'any', label: 'prelude' };
    const year = Math.floor((day - 1) / CAL_YEAR) + 1, yd = (day - 1) % CAL_YEAR + 1;
    const mi = Math.floor((yd - 1) / CAL_MONTH), dom = (yd - 1) % CAL_MONTH + 1;
    const se = CAL_SEASONS.find((q) => yd >= q[1] && yd <= q[2]);
    return { day, year, yearDay: yd, month: mi + 1, monthName: CAL_MONTHS[mi], dom, season: se[0], label: dom + ' ' + CAL_MONTHS[mi] };
  }
  const seasonOf = (day) => calOf(day).season;
  const yearOf = (day) => calOf(day).year;
  const actOf = (day) => (day === 0 ? 0 : Math.min(4, calOf(day).year));
  function dayOf(year, month, dom) {
    if (!isInt(year) || year < 1 || !isInt(month) || month < 1 || month > 12 || !isInt(dom) || dom < 1 || dom > CAL_MONTH) fail('calendar: bad year, month or day of month');
    return (year - 1) * CAL_YEAR + (month - 1) * CAL_MONTH + dom;
  }
  // first game day of a season in a year (spring means the one that opens the year, days 1 to 30)
  function seasonStart(year, season) {
    const q = CAL_SEASONS.find((s) => s[0] === season);
    if (!q || !isInt(year) || year < 1) fail('calendar: bad year or season');
    return (year - 1) * CAL_YEAR + q[1];
  }
  // ---- the Great Wash gate: a pure function of the day and whether it has already happened
  function greatWashGate(day, done) {
    if (!isInt(day) || day < 0) fail('great wash: day must be a whole number');
    if (done === true) return { eligible: false, state: 'done', reason: 'the Great Wash has already happened; it comes once' };
    if (day < GW_FROM) return { eligible: false, state: 'early', reason: 'day ' + day + ' is before day ' + GW_FROM };
    if (day > GW_TO) return { eligible: false, state: 'closed', reason: 'day ' + day + ' is after the end of year three (day ' + GW_TO + ')' };
    return { eligible: true, state: 'open', reason: 'day ' + day + ' is inside days ' + GW_FROM + ' to ' + GW_TO };
  }

  // ---- deck validation
  function textProblems(text, ctx) {
    const out = [], t = String(text);
    const where = ctx.where;
    if (BAN.markup.test(t)) out.push(where + ': angle brackets are not allowed (letters are plain paper)');
    if (BAN.brand.test(t)) out.push(where + ': names a real brand');
    if (BAN.place.test(t)) out.push(where + ': names a real place');
    if (BAN.gore.test(t)) out.push(where + ': violent or gory words');
    if (BAN.despair.test(t)) out.push(where + ': hopeless or deathly wording (the tone is hopeful)');
    if (ctx.act <= 1 && BAN.ai.test(t)) out.push(where + ': names the helper as an AI in act one');
    if (ctx.voice === 'helper' || ctx.voice === 'office') {
      if (BAN.relation.test(t.replace(RELATION_OK, ' '))) out.push(where + ': an official voice states a family relation');
    }
    if (ctx.voice === 'helper') {
      if (BAN.helperSlip.test(t)) out.push(where + ': the helper speaks of the office, an uncle or the inheritance');
      if (BAN.speech.test(t)) out.push(where + ': a speech about saving the world (the helper behaves like a neighbour)');
      if (ctx.letter && BAN.money.test(t)) out.push(where + ': a letter mentions money as a reward');
      if (ctx.letter && t.indexOf('?') >= 0) out.push(where + ': a letter asks the player something');
    }
    return out;
  }
  function checkEffects(ef, where, reg, flagInfo, errs) {
    if (!isObj(ef)) { errs.push(where + ': effects must be an object'); return; }
    for (const k of Object.keys(ef)) {
      if (EFFECT_KEYS.indexOf(k) < 0) { errs.push(where + ': unknown effect ' + k); continue; }
      const v = ef[k];
      if (k === 'stock' || k === 'counts') {
        const allowed = k === 'stock' ? reg.stock : reg.counts;
        if (!isObj(v)) { errs.push(where + ': ' + k + ' must be an object'); continue; }
        for (const kk of Object.keys(v)) {
          if (!Array.isArray(allowed) || allowed.indexOf(kk) < 0) errs.push(where + ': ' + k + ' names an unregistered kind ' + kk);
          else if (!isInt(v[kk])) errs.push(where + ': ' + k + '.' + kk + ' must be a whole number');
        }
      } else if (k === 'flags_set' || k === 'flags_clear') {
        if (!Array.isArray(v)) { errs.push(where + ': ' + k + ' must be a list'); continue; }
        for (const f of v) {
          const info = flagInfo[f];
          if (!info) errs.push(where + ': ' + k + ' names an unregistered flag ' + f);
          else if (info.set_by !== 'deck') errs.push(where + ': ' + k + ' touches the ' + info.set_by + ' flag ' + f + ' (only deck flags may be set by an event)');
        }
      } else if (k === 'attitude') {
        if (!isObj(v)) { errs.push(where + ': attitude must be an object'); continue; }
        for (const a of Object.keys(v)) { if (ATT.indexOf(a) < 0) errs.push(where + ': unknown attitude ' + a); else if (!isInt(v[a])) errs.push(where + ': attitude ' + a + ' must be a whole number'); }
      } else if (!isNum(v)) errs.push(where + ': ' + k + ' must be a number');
    }
  }
  function checkTrigger(tr, where, e, reg, flagInfo, errs) {
    if (!isObj(tr)) { errs.push(where + ': trigger must be an object'); return; }
    const range = reg.acts && reg.acts[String(e.act)];
    if (!isInt(tr.day_min) || !isInt(tr.day_max) || tr.day_min > tr.day_max) errs.push(where + ': day_min and day_max must be whole numbers with min not above max');
    else if (range && (tr.day_min < range[0] || tr.day_max > range[1])) errs.push(where + ': days ' + tr.day_min + ' to ' + tr.day_max + ' are outside act ' + e.act);
    if (has(tr, 'tide') && !has(reg.tide, tr.tide)) errs.push(where + ': unregistered tide ' + tr.tide);
    if (has(tr, 'time') && reg.time.indexOf(tr.time) < 0) errs.push(where + ': unregistered time ' + tr.time);
    if (has(tr, 'location') && !has(reg.locations, tr.location)) errs.push(where + ': unregistered location ' + tr.location);
    if (has(tr, 'weather') && !(Array.isArray(tr.weather) && tr.weather.every((w) => reg.weather.indexOf(w) >= 0))) errs.push(where + ': unregistered weather');
    for (const k of ['flags_all', 'flags_any', 'flags_none']) {
      if (!has(tr, k)) continue;
      if (!Array.isArray(tr[k])) { errs.push(where + ': ' + k + ' must be a list'); continue; }
      for (const f of tr[k]) if (!flagInfo[f]) errs.push(where + ': ' + k + ' names an unregistered flag ' + f);
    }
    for (const k of ['credit_level_min', 'credit_level_max']) if (has(tr, k) && !(isInt(tr[k]) && tr[k] >= 0 && tr[k] <= 4)) errs.push(where + ': ' + k + ' must be 0 to 4');
    if (has(tr, 'credit_level_min') && has(tr, 'credit_level_max') && tr.credit_level_min > tr.credit_level_max) errs.push(where + ': credit_level_min is above credit_level_max');
    for (const k of ['stock_min', 'stock_max']) {
      if (!has(tr, k)) continue;
      if (!isObj(tr[k])) { errs.push(where + ': ' + k + ' must be an object'); continue; }
      for (const s of Object.keys(tr[k])) if (reg.stock.indexOf(s) < 0 || !isNum(tr[k][s])) errs.push(where + ': bad ' + k + ' entry ' + s);
    }
    if (has(tr, 'cash_min') && !isNum(tr.cash_min)) errs.push(where + ': cash_min must be a number');
    if (has(tr, 'robots_min') && !(isInt(tr.robots_min) && tr.robots_min >= 0)) errs.push(where + ': robots_min must be a whole number');
    for (const k of ['since_storm_days_min', 'since_storm_days_max']) if (has(tr, k) && !isNum(tr[k])) errs.push(where + ': ' + k + ' must be a number');
    if (has(tr, 'wait_days') && !(isInt(tr.wait_days) && tr.wait_days >= 0)) errs.push(where + ': wait_days must be a whole number');
    if (has(tr, 'after') && !(Array.isArray(tr.after) && tr.after.every(isStr))) errs.push(where + ': after must be a list of ids');
  }
  // validateDeck(data) -> { errors: [plain reasons], warnings: [plain notes] }. Never throws.
  function validateDeck(data) {
    const errors = [], warnings = [];
    if (!isObj(data)) return { errors: ['the deck is not an object'], warnings };
    if (data.schema_version !== 1) errors.push('schema_version must be 1');
    const reg = data.registries;
    if (!isObj(reg)) return { errors: errors.concat('registries are missing'), warnings };
    for (const k of ['kinds', 'weather', 'time', 'seasons', 'stock', 'counts', 'voices']) if (!Array.isArray(reg[k])) errors.push('registries.' + k + ' must be a list');
    for (const k of ['locations', 'tide', 'flags', 'acts']) if (!isObj(reg[k])) errors.push('registries.' + k + ' must be an object');
    if (!Array.isArray(data.events) || data.events.length === 0) errors.push('events must be a non-empty list');
    if (errors.length) return { errors, warnings };
    const flagInfo = reg.flags, ids = new Set();
    for (const e of data.events) {
      if (!isObj(e)) { errors.push('an event is not an object'); continue; }
      const id = e.id, w = isStr(id) ? id : '(no id)';
      if (!isStr(id) || !ID.test(id)) { errors.push(w + ': bad or missing id'); continue; }
      if (ids.has(id)) errors.push(id + ': duplicate id');
      ids.add(id);
      if (!isInt(e.act) || e.act < 0 || e.act > 4) errors.push(id + ': act must be 0 to 4');
      else if (id.indexOf(e.act === 0 ? 'p0_' : 'a' + e.act + '_') !== 0) errors.push(id + ': id must start with ' + (e.act === 0 ? 'p0_' : 'a' + e.act + '_'));
      if (reg.kinds.indexOf(e.kind) < 0) errors.push(id + ': unregistered kind ' + e.kind);
      if (reg.voices.indexOf(e.voice) < 0) errors.push(id + ': unregistered voice ' + e.voice);
      if (!Array.isArray(e.season) || e.season.length === 0 || !e.season.every((s) => s === 'any' || reg.seasons.indexOf(s) >= 0)) errors.push(id + ': bad season list');
      if (e.repeat !== 'once' && e.repeat !== 'repeatable') errors.push(id + ': repeat must be once or repeatable');
      else if (e.repeat === 'repeatable' && !(isInt(e.cooldown_days) && e.cooldown_days >= 1)) errors.push(id + ': a repeatable event needs a cooldown of at least one day');
      if (typeof e.force !== 'boolean') errors.push(id + ': force must be true or false');
      if (!isNum(e.weight) || e.weight <= 0) errors.push(id + ': weight must be above zero');
      if (!isStr(e.cause) || !e.cause.trim()) errors.push(id + ': a visible cause is required');
      const isLetter = e.kind === 'letter' && e.voice === 'helper';
      if (!isStr(e.text)) errors.push(id + ': text is missing');
      else {
        const max = e.act === 0 ? MAX_PRELUDE : isLetter ? MAX_LETTER : MAX_TEXT;
        if (e.text.length < MIN_TEXT) errors.push(id + ': text is shorter than ' + MIN_TEXT + ' characters');
        if (e.text.length > max) errors.push(id + ': text is longer than ' + max + ' characters');
        for (const r of textProblems(e.text, { where: id + ' text', act: e.act, voice: e.voice, letter: isLetter })) errors.push(r);
      }
      if (isStr(e.cause)) for (const r of textProblems(e.cause, { where: id + ' cause', act: e.act, voice: 'narration' })) errors.push(r);
      if (has(e, 'variants') && e.variants !== null) {
        if (!isObj(e.variants)) errors.push(id + ': variants must be an object');
        else for (const a of Object.keys(e.variants)) {
          if (ATT.indexOf(a) < 0) errors.push(id + ': variant for unknown attitude ' + a);
          else if (!isStr(e.variants[a])) errors.push(id + ': variant ' + a + ' is not text');
          else for (const r of textProblems(e.variants[a], { where: id + ' variant ' + a, act: e.act, voice: e.voice, letter: isLetter })) errors.push(r);
        }
      }
      checkTrigger(e.trigger, id + ' trigger', e, reg, flagInfo, errors);
      checkEffects(e.effects, id + ' effects', reg, flagInfo, errors);
      if (has(e, 'choices')) {
        if (!Array.isArray(e.choices) || e.choices.length === 0) errors.push(id + ': choices must be a non-empty list');
        else {
          const cid = new Set();
          for (const c of e.choices) {
            if (!isObj(c) || !isStr(c.id) || !ID.test(c.id) || !isStr(c.label) || !c.label.trim()) { errors.push(id + ': a choice needs an id and a label'); continue; }
            if (cid.has(c.id)) errors.push(id + ': duplicate choice id ' + c.id);
            cid.add(c.id);
            for (const r of textProblems(c.label, { where: id + ' choice ' + c.id, act: e.act, voice: 'narration' })) errors.push(r);
            checkEffects(c.effects || {}, id + ' choice ' + c.id + ' effects', reg, flagInfo, errors);
          }
        }
      }
      // letters
      const lm = /_L(\d+)_/.exec(id);
      if (lm && e.kind === 'letter') {
        if (e.voice !== 'helper' || e.force !== true || e.repeat !== 'once') errors.push(id + ': a letter is a forced, once-only line in the helper voice');
      }
      // the Great Wash, first storm
      const gw = isObj(e.effects) && Array.isArray(e.effects.flags_set) && e.effects.flags_set.some((f) => GW_FLAGS.indexOf(f) >= 0);
      if (gw && isObj(e.trigger) && isInt(e.trigger.day_min)) {
        if (e.repeat !== 'once') errors.push(id + ': a Great Wash event fires once');
        if (e.trigger.day_max > GW_TO) errors.push(id + ': a Great Wash event runs past the end of year three (day ' + GW_TO + ')');
        if (e.trigger.day_min < GW_FROM) warnings.push(id + ': day_min ' + e.trigger.day_min + ' is before the Great Wash gate (day ' + GW_FROM + '); the engine clamps it to ' + GW_FROM);
      }
      if (e.kind === 'storm' && !gw) {
        let u = 0;
        if (isObj(e.effects) && isObj(e.effects.stock)) for (const k of Object.keys(e.effects.stock)) if (e.effects.stock[k] > 0) u += e.effects.stock[k];
        if (u > FIRST_STORM_MAX_UNITS) errors.push(id + ': a small storm hauls at most ' + FIRST_STORM_MAX_UNITS + ' units; this one names ' + u);
        if (e.act === 1 && /hulk/i.test(String(e.text))) errors.push(id + ': no hulk before the Great Wash');
      }
    }
    // after-references and cycles
    const byId = new Map(data.events.filter((x) => isObj(x) && isStr(x.id)).map((x) => [x.id, x]));
    for (const e of byId.values()) {
      const a = isObj(e.trigger) && Array.isArray(e.trigger.after) ? e.trigger.after : [];
      for (const r of a) if (!byId.has(r)) errors.push(e.id + ': waits for an unknown event ' + r);
    }
    const state = new Map();
    const visit = (id, stack) => {
      if (state.get(id) === 2) return;
      if (state.get(id) === 1) { errors.push('events wait on each other in a circle: ' + stack.concat(id).join(' > ')); return; }
      state.set(id, 1);
      const e = byId.get(id), a = e && isObj(e.trigger) && Array.isArray(e.trigger.after) ? e.trigger.after : [];
      for (const r of a) if (byId.has(r)) visit(r, stack.concat(id));
      state.set(id, 2);
    };
    for (const id of byId.keys()) visit(id, []);
    return { errors, warnings };
  }

  // ---- the deck object
  function loadDeck(data) {
    const v = validateDeck(data);
    if (v.errors.length) { const er = new Error('deck rejected: ' + v.errors.slice(0, 12).join('; ') + (v.errors.length > 12 ? ' (and ' + (v.errors.length - 12) + ' more)' : '')); er.reasons = v.errors; throw er; }
    const events = cp(data.events), reg = cp(data.registries), byId = new Map(), gwIds = new Set();
    for (const e of events) {
      byId.set(e.id, e);
      if (isObj(e.effects) && Array.isArray(e.effects.flags_set) && e.effects.flags_set.some((f) => GW_FLAGS.indexOf(f) >= 0)) gwIds.add(e.id);
    }
    const sig = fnv(JSON.stringify(events)).toString(16) + ':' + events.length;
    return { events, registries: reg, byId, gwIds, sig, warnings: v.warnings.slice() };
  }

  // ---- state checks (the caller supplies the recorded game state; the engine never reads a clock)
  const def = (o, k) => o[k] !== undefined;
  function checkState(st, reg) {
    if (!isObj(st)) fail('state must be an object');
    if (!isInt(st.day) || st.day < 0) fail('state.day must be a whole number, 0 or more');
    if (def(st, 'season') && st.season !== calOf(st.day).season) fail('state.season ' + st.season + ' disagrees with the calendar day ' + st.day + ' (' + calOf(st.day).season + ')');
    if (def(st, 'time') && reg.time.indexOf(st.time) < 0) fail('state.time is not a registered time');
    if (def(st, 'tide') && !has(reg.tide, st.tide)) fail('state.tide is not a registered tide');
    if (def(st, 'weather') && reg.weather.indexOf(st.weather) < 0) fail('state.weather is not a registered weather');
    if (def(st, 'location') && !has(reg.locations, st.location)) fail('state.location is not a registered location');
    if (def(st, 'credit_level') && !(isInt(st.credit_level) && st.credit_level >= 0 && st.credit_level <= 4)) fail('state.credit_level must be 0 to 4');
    if (def(st, 'cash') && !isNum(st.cash)) fail('state.cash must be a number');
    if (def(st, 'robots') && !(isInt(st.robots) && st.robots >= 0)) fail('state.robots must be a whole number');
    if (def(st, 'since_storm_days') && st.since_storm_days !== null && !isNum(st.since_storm_days)) fail('state.since_storm_days must be a number or null');
    if (def(st, 'stock') && !isObj(st.stock)) fail('state.stock must be an object');
    if (def(st, 'flags')) {
      if (Array.isArray(st.flags)) { if (!st.flags.every(isStr)) fail('state.flags must be names'); } else if (!isObj(st.flags)) fail('state.flags must be a list or an object');
    }
  }
  function callerFlags(st) {
    const out = new Set();
    if (Array.isArray(st.flags)) st.flags.forEach((f) => out.add(f));
    else if (isObj(st.flags)) for (const k of Object.keys(st.flags)) if (st.flags[k] === true) out.add(k);
    return out;
  }
  const callerPart = (ef) => { const o = {}; for (const k of Object.keys(ef || {})) if (ENGINE_KEYS.indexOf(k) < 0) o[k] = ef[k]; return o; };
  const hasEffects = (o) => Object.keys(o).length > 0;

  // ---- the story
  function build(deck, seed, entries) {
    if (!deck || !deck.byId) fail('story: a loaded deck is required (use loadDeck)');
    if (!isInt(seed)) fail('story: seed must be a whole number');
    const reg = deck.registries;
    const log = [], fires = new Map(), lastFire = new Map(), fireOf = new Map(), chosen = new Map(), pend = new Map(), drawnOn = new Map();
    const flags = new Set(), att = { trust: 0, distrust: 0, investigate: 0, share: 0 };
    const gw = { signs: 0, done: 0 };
    let lastDay = 0;

    const winOf = (e) => {
      // a Great Wash event never opens before the gate, whatever the deck says (loadDeck already refuses one that runs past year three)
      return [deck.gwIds.has(e.id) ? Math.max(e.trigger.day_min, GW_FROM) : e.trigger.day_min, e.trigger.day_max];
    };
    const countOf = (id) => (fires.get(id) || []).length;
    const firedToday = (id, day) => lastFire.get(id) === day;

    function effFlags(st) {
      const f = new Set(flags);
      callerFlags(st).forEach((x) => f.add(x));
      let stamps = 0; f.forEach((x) => { if (x.indexOf('stamp_') === 0) stamps++; });
      for (const a of ATT) if (att[a] >= 3) f.add('att_' + a);
      if (stamps >= 3) f.add('stamps_seen_3');
      return f;
    }
    // the reasons an event is NOT eligible right now (empty list = eligible), ignoring the draw
    function blockers(e, st, fl) {
      const tr = e.trigger, why = [], day = st.day;
      if (e.repeat === 'once' && countOf(e.id) > 0) why.push('already fired (once only)');
      if (e.repeat === 'repeatable' && lastFire.has(e.id)) {
        if (lastFire.get(e.id) === day) why.push('already fired today');
        else if (lastFire.get(e.id) + e.cooldown_days > day) why.push('cooling down until day ' + (lastFire.get(e.id) + e.cooldown_days));
      }
      const w = winOf(e);
      if (day < w[0] || day > w[1]) why.push('day ' + day + ' is outside ' + w[0] + ' to ' + w[1]);
      if (deck.gwIds.has(e.id)) {
        const g = greatWashGate(day, gw.done > 0);
        if (!g.eligible) why.push('Great Wash gate: ' + g.reason);
      }
      if (e.season.indexOf('any') < 0 && e.season.indexOf(calOf(day).season) < 0) why.push('season ' + calOf(day).season + ' is not one of ' + e.season.join('/'));
      if (tr.tide && tr.tide !== 'any') {
        const t = st.tide, ok = t === tr.tide || (tr.tide === 'low' && t === 'spring_low') || (tr.tide === 'high' && t === 'spring_high');
        if (!ok) why.push('tide is ' + (t || 'unknown') + ', needs ' + tr.tide);
      }
      if (tr.time && tr.time !== 'any' && st.time !== tr.time) why.push('time is ' + (st.time || 'unknown') + ', needs ' + tr.time);
      if (tr.weather && tr.weather.length && tr.weather.indexOf(st.weather) < 0) why.push('weather is ' + (st.weather || 'unknown') + ', needs ' + tr.weather.join('/'));
      if (tr.location && tr.location !== 'any' && st.location !== tr.location) why.push('location is ' + (st.location || 'unknown') + ', needs ' + tr.location);
      for (const f of tr.flags_all || []) if (!fl.has(f)) why.push('flag ' + f + ' is not set');
      if (tr.flags_any && tr.flags_any.length && !tr.flags_any.some((f) => fl.has(f))) why.push('none of the flags ' + tr.flags_any.join('/') + ' is set');
      for (const f of tr.flags_none || []) if (fl.has(f)) why.push('flag ' + f + ' is set');
      for (const k of Object.keys(tr.stock_min || {})) if (!(st.stock && isNum(st.stock[k]) && st.stock[k] >= tr.stock_min[k])) why.push('stock of ' + k + ' is below ' + tr.stock_min[k]);
      for (const k of Object.keys(tr.stock_max || {})) if (!(st.stock && isNum(st.stock[k]) && st.stock[k] <= tr.stock_max[k])) why.push('stock of ' + k + ' is above ' + tr.stock_max[k]);
      if (has(tr, 'credit_level_min') && !(isInt(st.credit_level) && st.credit_level >= tr.credit_level_min)) why.push('credit level is below ' + tr.credit_level_min);
      if (has(tr, 'credit_level_max') && !(isInt(st.credit_level) && st.credit_level <= tr.credit_level_max)) why.push('credit level is above ' + tr.credit_level_max);
      if (has(tr, 'cash_min') && !(isNum(st.cash) && st.cash >= tr.cash_min)) why.push('cash is below ' + tr.cash_min);
      if (has(tr, 'robots_min') && !(isInt(st.robots) && st.robots >= tr.robots_min)) why.push('fewer than ' + tr.robots_min + ' robots');
      if (has(tr, 'since_storm_days_min') && !(isNum(st.since_storm_days) && st.since_storm_days >= tr.since_storm_days_min)) why.push('fewer than ' + tr.since_storm_days_min + ' days since the storm');
      if (has(tr, 'since_storm_days_max') && !(isNum(st.since_storm_days) && st.since_storm_days <= tr.since_storm_days_max)) why.push('more than ' + tr.since_storm_days_max + ' days since the storm');
      for (const a of tr.after || []) {
        const fl0 = fires.get(a);
        if (!fl0 || !fl0.length) why.push('waits for ' + a);
        else if (has(tr, 'wait_days') && fireOf.get(fl0[0]).day + tr.wait_days > day) why.push('waits ' + tr.wait_days + ' days after ' + a);
      }
      return why;
    }
    function reasonOf(e, st) {
      const tr = e.trigger, p = ['day ' + st.day + ' is inside ' + winOf(e).join(' to ')];
      if (e.season.indexOf('any') < 0) p.push('season ' + calOf(st.day).season);
      if (tr.time && tr.time !== 'any') p.push('time ' + tr.time);
      if (tr.location && tr.location !== 'any') p.push('at ' + tr.location);
      if (tr.flags_all && tr.flags_all.length) p.push('flags ' + tr.flags_all.join(', '));
      if (tr.after && tr.after.length) p.push('after ' + tr.after.join(', '));
      return p.join('; ');
    }
    const forcedKey = (e) => [e.kind === 'letter' ? 0 : 1, e.trigger.day_min];
    function forcedOrder(a, b) {
      const ka = forcedKey(a), kb = forcedKey(b);
      for (let i = 0; i < 2; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i];
      return cmp(a.id, b.id);
    }
    function pickWeighted(cands, fl, r) {
      const wts = cands.map((e) => {
        let w = e.weight;
        if (e.trigger.location && FAR.indexOf(e.trigger.location) >= 0) w *= FAR_FACTOR;
        const tags = (e.tags && e.tags.attitude) || [];
        if (tags.some((a) => fl.has('att_' + a))) w *= LEAN_FACTOR;
        return w;
      });
      const total = wts.reduce((s, x) => s + x, 0);
      let x = r * total;
      for (let i = 0; i < cands.length; i++) { x -= wts[i]; if (x < 0) return i; }
      return cands.length - 1;
    }
    // what is due now, in a fixed order: forced events first (letters before the rest), then the seeded draw
    function due(st) {
      checkState(st, reg);
      const fl = effFlags(st), forced = [], drawn = [];
      for (const e of deck.events) {
        const bl = blockers(e, st, fl);
        const real = e.force ? bl : bl.filter((r) => !(firedToday(e.id, st.day) && (r === 'already fired today' || r === 'already fired (once only)')));
        if (real.length) continue;
        if (e.force) forced.push(e); else drawn.push(e);
      }
      forced.sort(forcedOrder);
      drawn.sort((a, b) => cmp(a.id, b.id));
      const items = forced.map((e, i) => ({ id: e.id, kind: e.kind, force: true, slot: 'forced', order: i + 1, reason: 'forced: ' + reasonOf(e, st) }));
      const quota = rand(seed, 'draw:' + st.day) < DRAW_RATE ? (rand(seed, 'second:' + st.day) < SECOND_RATE ? 2 : 1) : 0;
      const room = quota - (drawnOn.get(st.day) || 0);
      if (drawn.length) {
        const i1 = pickWeighted(drawn, fl, rand(seed, 'pick1:' + st.day)), first = drawn[i1];
        const plan = [{ e: first, slot: 'draw1' }];
        const rest = drawn.filter((_, i) => i !== i1);
        if (quota === 2 && rest.length) plan.push({ e: rest[pickWeighted(rest, fl, rand(seed, 'pick2:' + st.day))], slot: 'draw2' });
        let offered = 0;
        for (const p of plan) {
          if (firedToday(p.e.id, st.day) || offered >= room) continue;
          offered++;
          items.push({ id: p.e.id, kind: p.e.kind, force: false, slot: p.slot, order: items.length + 1, reason: 'drawn (' + p.slot + '): ' + reasonOf(p.e, st) });
        }
      }
      return { day: st.day, items };
    }
    function explain(id, st) {
      checkState(st, reg);
      const e = deck.byId.get(id); if (!e) fail('explain: unknown event ' + id);
      const why = blockers(e, st, effFlags(st));
      if (why.length) return { due: false, reasons: why };
      const d = due(st).items.find((x) => x.id === id);
      return d ? { due: true, reasons: [d.reason] } : { due: false, reasons: ['eligible, but not drawn today'] };
    }

    // ---- the one place where the story changes: validate everything, then change
    function checkEntry(en) {
      if (!isObj(en)) return 'log entry is not an object';
      if (en.n !== log.length + 1) return 'log entry number ' + en.n + ' breaks the gapless count (expected ' + (log.length + 1) + ')';
      if (en.type !== 'fire' && en.type !== 'choose' && en.type !== 'apply') return 'log entry ' + en.n + ' has an unknown type';
      if (!isInt(en.day) || en.day < 0) return 'log entry ' + en.n + ' has a bad day';
      if (en.day < lastDay) return 'log entry ' + en.n + ' runs backwards in time (day ' + en.day + ' after day ' + lastDay + ')';
      if (!isStr(en.cause) || !en.cause.trim()) return 'log entry ' + en.n + ' has no cause';
      if (en.type === 'fire') {
        const e = deck.byId.get(en.id); if (!e) return 'log entry ' + en.n + ' fires an unknown event ' + en.id;
        if (e.repeat === 'once' && countOf(e.id) > 0) return e.id + ' fires once only and has already fired';
        if (e.repeat === 'repeatable' && lastFire.has(e.id)) {
          if (lastFire.get(e.id) === en.day) return e.id + ' has already fired today';
          if (lastFire.get(e.id) + e.cooldown_days > en.day) return e.id + ' is still cooling down';
        }
        const w = winOf(e);
        if (en.day < w[0] || en.day > w[1]) return e.id + ' fired on day ' + en.day + ', outside its window ' + w[0] + ' to ' + w[1];
        if (e.season.indexOf('any') < 0 && e.season.indexOf(calOf(en.day).season) < 0) return e.id + ' fired out of season';
        for (const a of e.trigger.after || []) {
          const f0 = fires.get(a);
          if (!f0 || !f0.length) return e.id + ' fired before ' + a;
          if (has(e.trigger, 'wait_days') && fireOf.get(f0[0]).day + e.trigger.wait_days > en.day) return e.id + ' fired before its wait after ' + a;
        }
        if (deck.gwIds.has(e.id)) {
          const g = greatWashGate(en.day, gw.done > 0); if (!g.eligible) return 'Great Wash gate: ' + g.reason;
        }
        if (!e.force && (drawnOn.get(en.day) || 0) >= DRAWN_PER_DAY) return 'more than ' + DRAWN_PER_DAY + ' drawn events on day ' + en.day;
      } else if (en.type === 'choose') {
        const f = fireOf.get(en.fire);
        if (!f || f.type !== 'fire') return 'log entry ' + en.n + ' answers a fire that does not exist';
        const e = deck.byId.get(f.id);
        if (!e.choices || !e.choices.some((c) => c.id === en.choice)) return 'log entry ' + en.n + ' picks a choice the event does not offer';
        if (chosen.has(en.fire)) return 'fire ' + en.fire + ' already has a choice';
      } else {
        const f = fireOf.get(en.fire);
        if (!f || f.type !== 'fire') return 'log entry ' + en.n + ' applies a fire that does not exist';
        if (en.what !== 'event' && en.what !== 'choice') return 'log entry ' + en.n + ' applies an unknown part';
        const p = pend.get(en.fire + ':' + en.what);
        if (!p) return 'log entry ' + en.n + ' applies an effect that was never named';
        if (p.applied) return 'the ' + en.what + ' effect of fire ' + en.fire + ' was already applied';
      }
      return '';
    }
    function applyEffects(ef) {
      for (const f of ef.flags_set || []) flags.add(f);
      for (const f of ef.flags_clear || []) flags.delete(f);
      for (const a of Object.keys(ef.attitude || {})) att[a] += ef.attitude[a];
    }
    function commit(en) {
      const err = checkEntry(en); if (err) fail(err);
      const e = cp(en); log.push(e); fireOf.set(e.n, e); lastDay = e.day;
      if (e.type === 'fire') {
        const ev = deck.byId.get(e.id);
        if (!fires.has(e.id)) fires.set(e.id, []);
        fires.get(e.id).push(e.n); lastFire.set(e.id, e.day);
        applyEffects(ev.effects);
        if (deck.gwIds.has(e.id)) {
          const fs = ev.effects.flags_set || [];
          if (fs.indexOf('great_wash_done') >= 0) gw.done = e.day || 1;
          if (fs.indexOf('wash_signs') >= 0) gw.signs = e.day || 1;
        }
        if (!ev.force) drawnOn.set(e.day, (drawnOn.get(e.day) || 0) + 1);
        const c = callerPart(ev.effects);
        if (hasEffects(c)) pend.set(e.n + ':event', { fire: e.n, id: ev.id, what: 'event', effects: c, applied: false });
      } else if (e.type === 'choose') {
        const ev = deck.byId.get(fireOf.get(e.fire).id), ch = ev.choices.find((c) => c.id === e.choice);
        chosen.set(e.fire, e.choice);
        applyEffects(ch.effects || {});
        const c = callerPart(ch.effects);
        if (hasEffects(c)) pend.set(e.fire + ':choice', { fire: e.fire, id: ev.id, what: 'choice', effects: c, applied: false });
      } else {
        pend.get(e.fire + ':' + e.what).applied = true;
      }
      return e;
    }
    const nextN = () => log.length + 1;
    const panelOf = (e, st) => {
      let text = e.text;
      if (e.variants && st) {
        const fl = effFlags(st), a = ATT.find((x) => has(e.variants, x) && fl.has('att_' + x));
        if (a) text = e.variants[a];
      }
      const lm = /_L(\d+)_/.exec(e.id), isLet = e.kind === 'letter';
      const title = lm ? 'Letter ' + (NUM_WORDS[+lm[1]] || lm[1]) : isLet ? 'A letter' : e.voice === 'office' ? 'From the office' : '';
      return { id: e.id, title, lines: text.split('\n'), plain: true };
    };

    function fire(id, cause, st) {
      const e = deck.byId.get(id); if (!e) fail('fire: unknown event ' + id);
      if (!isStr(cause) || !cause.trim()) fail('fire: a named cause is required (what visibly happened)');
      checkState(st, reg);
      // idempotent: a once event that has fired, or a repeatable one that fired today, answers with the original entry
      if (e.repeat === 'once' && countOf(id) > 0) return { ok: true, replayed: true, entry: cp(fireOf.get(fires.get(id)[0])) };
      if (e.repeat === 'repeatable' && firedToday(id, st.day)) return { ok: true, replayed: true, entry: cp(fireOf.get(fires.get(id)[fires.get(id).length - 1])) };
      if (st.day < lastDay) fail('fire: day ' + st.day + ' is before the last logged day ' + lastDay + '; time does not run backwards');
      const ex = explain(id, st);
      if (!ex.due) fail('fire: ' + id + ' is not due: ' + ex.reasons.join('; '));
      const entry = commit({ n: nextN(), type: 'fire', id, day: st.day, cause: cause.trim() });
      return { ok: true, replayed: false, entry: cp(entry), panel: panelOf(e, st), choices: cp(e.choices || []), effects: cp(callerPart(e.effects)) };
    }
    function choose(fireN, choiceId, cause, day) {
      if (!isStr(cause) || !cause.trim()) fail('choose: a named cause is required');
      const f = fireOf.get(fireN);
      if (!f || f.type !== 'fire') fail('choose: unknown fire number ' + fireN);
      if (chosen.has(fireN)) { if (chosen.get(fireN) === choiceId) return { ok: true, replayed: true }; fail('choose: fire ' + fireN + ' already has the choice ' + chosen.get(fireN)); }
      const entry = commit({ n: nextN(), type: 'choose', fire: fireN, choice: choiceId, day: day, cause: cause.trim() });
      const ev = deck.byId.get(f.id), ch = ev.choices.find((c) => c.id === choiceId);
      return { ok: true, replayed: false, entry: cp(entry), effects: cp(callerPart(ch.effects)) };
    }
    function markApplied(fireN, what, cause, day) {
      if (!isStr(cause) || !cause.trim()) fail('markApplied: a named cause is required (which ledger entry applied it)');
      const p = pend.get(fireN + ':' + what);
      if (!p) fail('markApplied: fire ' + fireN + ' has no ' + what + ' effect waiting');
      if (p.applied) return { ok: true, replayed: true };
      const entry = commit({ n: nextN(), type: 'apply', fire: fireN, what, day, cause: cause.trim() });
      return { ok: true, replayed: false, entry: cp(entry) };
    }
    function summary() {
      const fired = {}; for (const [k, v] of fires) fired[k] = v.length;
      const applied = Array.from(pend.values()).filter((p) => p.applied).map((p) => p.fire + ':' + p.what).sort();
      return { flags: Array.from(flags).sort(), attitude: cp(att), fired, applied, chosen: Array.from(chosen.entries()).map((x) => x[0] + ':' + x[1]).sort(), greatWash: cp(gw) };
    }
    const api = {
      due, explain, fire, choose, markApplied,
      pending: () => Array.from(pend.values()).filter((p) => !p.applied).sort((a, b) => a.fire - b.fire || cmp(a.what, b.what)).map(cp),
      flags: () => Array.from(flags).sort(),
      attitude: () => cp(att),
      fired: (id) => countOf(id),
      firedOn: (id) => (fires.get(id) || []).map((n) => fireOf.get(n).day),
      log: () => log.map(cp),
      lastDay: () => lastDay,
      seed: () => seed,
      greatWash: (day) => { const g = greatWashGate(day === undefined ? lastDay : day, gw.done > 0); return { state: g.state, doneDay: gw.done, signsDay: gw.signs }; },
      panel: (id, st) => { const e = deck.byId.get(id); if (!e) fail('panel: unknown event ' + id); if (st) checkState(st, reg); return panelOf(e, st); },
      schedule: () => schedule(deck),
      summary,
      snapshot() { return { version: VERSION, seed, deckSig: deck.sig, log: log.map(cp), summary: summary() }; },
      audit() { return audit(api, deck); }
    };
    for (const en of entries || []) commit(en);
    return api;
  }
  function createStory(deck, opts) {
    const seed = opts && has(opts, 'seed') ? opts.seed : 1;
    return build(deck, seed, []);
  }
  function restoreStory(deck, snap) {
    if (!isObj(snap) || snap.version !== VERSION) fail('bad snapshot: version');
    if (!isInt(snap.seed)) fail('bad snapshot: seed');
    if (snap.deckSig !== deck.sig) fail('bad snapshot: it was saved with a different deck');
    if (!Array.isArray(snap.log)) fail('bad snapshot: log');
    if (!isObj(snap.summary)) fail('bad snapshot: summary');
    const s = build(deck, snap.seed, snap.log);
    if (JSON.stringify(s.summary()) !== JSON.stringify(snap.summary)) fail('bad snapshot: the saved summary does not match its log');
    return s;
  }
  // audit any story (anything with snapshot()): the rules that hold across the whole log, then a save and restore round trip
  function audit(story, deck) {
    const snap = story.snapshot();
    const seenOnce = new Set(), seenApply = new Set(); let gwDone = 0, prev = 0;
    snap.log.forEach((en, i) => {
      if (en.n !== i + 1) fail('audit: the log is not gapless at ' + (i + 1));
      if (en.day < prev) fail('audit: the log runs backwards at ' + en.n);
      prev = en.day;
      if (en.type === 'fire') {
        const ev = deck.byId.get(en.id);
        if (!ev) fail('audit: entry ' + en.n + ' fires an unknown event');
        if (ev.repeat === 'once') { if (seenOnce.has(en.id)) fail('audit: ' + en.id + ' fired twice'); seenOnce.add(en.id); }
        if (deck.gwIds.has(en.id)) {
          if (en.day < GW_FROM || en.day > GW_TO) fail('audit: a Great Wash event fired outside the gate');
          if ((ev.effects.flags_set || []).indexOf('great_wash_done') >= 0) gwDone++;
        }
      } else if (en.type === 'apply') {
        const k = en.fire + ':' + en.what;
        if (seenApply.has(k)) fail('audit: an effect was applied twice');
        seenApply.add(k);
        if (!snap.log.some((x) => x.type === 'fire' && x.n === en.fire)) fail('audit: an effect was applied for a fire that never happened');
      }
    });
    if (gwDone > 1) fail('audit: the Great Wash fired more than once');
    const back = restoreStory(deck, cp(snap));
    if (JSON.stringify(back.snapshot()) !== JSON.stringify(snap)) fail('audit: the story does not survive save and restore');
    return true;
  }
  // the planned calendar of letters and the Great Wash, straight from the deck
  function schedule(deck) {
    const out = [];
    for (const e of deck.events) {
      const lm = /_L(\d+)_/.exec(e.id);
      if (!(e.kind === 'letter' || deck.gwIds.has(e.id) || /^p0_P\d+$/.test(e.id))) continue;
      const lo = deck.gwIds.has(e.id) ? Math.max(e.trigger.day_min, GW_FROM) : e.trigger.day_min;
      out.push({ id: e.id, letter: lm ? 'L' + lm[1] : e.id.indexOf('p0_P') === 0 ? e.id.slice(3) : null, act: e.act, from: lo, to: e.trigger.day_max, force: e.force, needs: (e.trigger.flags_all || []).slice(), after: (e.trigger.after || []).slice() });
    }
    out.sort((a, b) => a.from - b.from || cmp(a.id, b.id));
    return out;
  }

  const api = {
    VERSION, GW_FROM, GW_TO, CAL_YEAR, CAL_MONTH, CAL_MONTHS, CAL_SEASONS, FIRST_STORM_MAX_UNITS, DRAW_RATE, SECOND_RATE, DRAWN_PER_DAY,
    calOf, seasonOf, yearOf, actOf, dayOf, seasonStart, greatWashGate, rand,
    validateDeck, loadDeck, createStory, restoreStory,
    audit
  };
  if (typeof module !== 'undefined') module.exports = api; else { window.LivingIslands = window.LivingIslands || {}; window.LivingIslands.story = api; }
})();

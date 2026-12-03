/* THE STORY GLUE (switch: islands_look.html?game=gift&story=1). See STORY_GLUE.md.
   Plugs the standalone story engine (story/story.js, deck gift/events.json) into the playable Gift page.
   One classic script, two halves (the same shape as gift_day.js):
   PART A  the pure glue (no DOM, no clock, no random): which deck events the page may show, the game facts turned into the engine's state,
           one deterministic step (what is due, fired once, logged), the save shape. Tested in tests/story-glue-test.js.
   PART B  the page layer (only when the page asks for it): a poll on the game's own day clock, the paper card, the toast, the Notebook rows, the save key.
   Step one is READ-ONLY: letters and notes of act 0 and act 1. An event that names stock, cash, counts, food or a delivery delay is NOT shown (see exclusion()).
   The glue sets only the engine's own soft flags. It never calls addStockUnits and never touches the ledger, the custody ledger or the physical layer. */
(function (root) {
'use strict';
/* ====================================================================== PART A: the pure glue ====================================================================== */
const VERSION = 1;
const SAVE_KEY_NAME = 'story';                        /* the one extra key in the gift save, present only when the switch is on */
const GW_FROM = 842, GW_TO = 1080;                    /* the Great Wash gate (storm.js GW_DAY0 and GW_END); the engine enforces it, the glue checks it again */
const CALLER_EFFECTS = ['stock', 'credit_delta', 'cash_delta', 'counts', 'food_days', 'delivery_delay_days'];   /* the effects the engine only names; step one shows none of them */
const SHOWN_ACTS = [0, 1];
/* events whose words the page already has in its own code: showing the deck copy as well would say it twice */
const BUILT_ELSEWHERE = {
  a1_L1_key: 'letter one is LETTER1 in gift_day.js (the page reads its own words)',
  a1_L2_evening: 'letter two is LETTER2 in gift_day.js',
  a1_L3_storm: 'letter three belongs to the storm layer (storm.js L3, opened from the crate)',
  a1_first_storm: 'the first storm is storm.js: it starts itself on day 2 and hauls its own heaps'
};
/* events whose text states a thing the page does not draw */
const NOT_DRAWN = {
  a1_cairns_noticed: 'it says five cairns stand on the west skerry; the page draws none',
  a1_lamp_oil_low: 'it says the headland lamp goes dark for a night; the page keeps the lamp lit'
};
const WASH_FLAGS = ['wash_signs', 'great_wash_done'];
const isWash = e => !!(e.effects && Array.isArray(e.effects.flags_set) && e.effects.flags_set.some(f => WASH_FLAGS.indexOf(f) >= 0));
const hasCallerEffect = ef => !!ef && Object.keys(ef).some(k => CALLER_EFFECTS.indexOf(k) >= 0);
/* '' when the page may show the event in step one, else the plain reason it is left out */
function exclusion(e) {
  if (SHOWN_ACTS.indexOf(e.act) < 0) return 'act ' + e.act + ' is not in step one (acts 0 and 1 only)';
  if (e.kind === 'storm') return 'a storm event: the first storm and every storm belong to storm.js';
  if (e.kind === 'bottle') return 'a bottle: the page chooses its own bottle by seed';
  if (isWash(e)) return 'a Great Wash event: not before day ' + GW_FROM + ', and storm.js owns it';
  if (Object.prototype.hasOwnProperty.call(BUILT_ELSEWHERE, e.id)) return BUILT_ELSEWHERE[e.id];
  if (Object.prototype.hasOwnProperty.call(NOT_DRAWN, e.id)) return NOT_DRAWN[e.id];
  if (Array.isArray(e.choices) && e.choices.length) return 'it offers a choice: step one has no choice screen';
  if (hasCallerEffect(e.effects)) return 'it names an effect on stock, money, counts, food or a delivery (' + Object.keys(e.effects).filter(k => CALLER_EFFECTS.indexOf(k) >= 0).join(', ') + '): step one is read-only';
  if (e.choices && hasCallerEffect(e.choices.effects)) return 'a choice names a ledger effect';
  return '';
}
/* the deck the page gives the engine: the real deck data with every excluded event removed, then every event that waited for a removed one.
   (The draw picks among ALL eligible events, so an event the page would not show must not be in the deck at all, or it would take a day's draw.) */
function pickDeck(data) {
  const out = JSON.parse(JSON.stringify(data)), excluded = {};
  out.events = out.events.filter(e => { const why = exclusion(e); if (why) { excluded[e.id] = why; return false; } return true; });
  for (let again = true; again;) {
    again = false; const ids = new Set(out.events.map(e => e.id));
    out.events = out.events.filter(e => { const a = (e.trigger && e.trigger.after) || []; const miss = a.filter(x => !ids.has(x)); if (miss.length) { excluded[e.id] = 'it waits for ' + miss.join(', ') + ', which step one does not show'; again = true; return false; } return true; });
  }
  return { data: out, excluded };
}
/* ---- the game's facts -> the engine's state. Every field is read from the page's own records; nothing is invented. */
const hourOf = gh => ((gh % 24) + 24) % 24;
const dayOfGh = gh => Math.floor(gh / 24) + 1;                                   /* the page's dayNo() */
const timeOf = gh => { const h = hourOf(gh); return h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 17 ? 'day' : h >= 17 && h < 21 ? 'dusk' : 'night'; };
const WEATHER = ['storm', 'fog', 'rain', 'showers', 'overcast', 'fair', 'clear', 'goldenhour'];
const tideOf = h => (typeof h !== 'number' || !isFinite(h) ? undefined : h <= -0.74 ? 'spring_low' : h >= 0.9 ? 'spring_high' : h <= -0.3 ? 'low' : h >= 0.3 ? 'high' : undefined);
/* where the player is looking: the camera target against the named places of the home island (the page has no walking figure) */
function placeOf(cam, sp) {
  if (!cam || !sp || !(cam.dist <= 90) || !isFinite(cam.tx) || !isFinite(cam.tz)) return undefined;
  const cands = [['hut', sp.hut, 9], ['home_yard', sp.fire, 12], ['jetty', sp.jetty, 12], ['home_beach', sp.shore, 14], ['lamp', sp.lamp, 14]];
  let best = null, bk = 9;
  for (const c of cands) { if (!c[1] || !isFinite(c[1].x) || !isFinite(c[1].z)) continue; const k = Math.hypot(cam.tx - c[1].x, cam.tz - c[1].z) / c[2]; if (k <= 1 && k < bk) { bk = k; best = c[0]; } }
  return best || undefined;
}
/* facts: { gh, stage, letter1, robots:[bool], water, cash, stock, weather, tideH, place, storm:{n,phase,endGh} } */
function stateOf(f) {
  const gh = typeof f.gh === 'number' && isFinite(f.gh) ? Math.max(0, f.gh) : 5, st = f.storm || {}, flags = [];
  if (f.letter1) flags.push('has_key');                                         /* the brass key came with letter one */
  const robots = (f.robots || []).filter(Boolean).length;
  if (robots > 0) flags.push('robot_started');                                  /* a carrier has been started */
  if (f.water) flags.push('barrel_up');                                         /* the rain barrel stands (the page's s.water) */
  const o = { day: dayOfGh(gh), time: timeOf(gh), flags, robots };
  if (WEATHER.indexOf(f.weather) >= 0) o.weather = f.weather;
  const t = tideOf(f.tideH); if (t) o.tide = t;
  if (f.place) o.location = f.place;
  if (f.stock && typeof f.stock === 'object') o.stock = Object.assign({}, f.stock);
  if (typeof f.cash === 'number' && isFinite(f.cash)) o.cash = f.cash;
  o.since_storm_days = st.n > 0 && st.phase === 'none' ? Math.max(0, (gh - (st.endGh || 0)) / 24) : null;
  return o;
}
/* the plain refusal reasons that stop the story for now (empty = go) */
function holdReason(f) {
  if (f.stage === 'dock') return 'the arrival is still running';
  const st = f.storm || {};
  if (st.phase && st.phase !== 'none') return 'a storm is running or its haul is open';
  return '';
}
/* the glue's own check on top of the engine's (belt and braces): the first-storm rule and the Great Wash gate */
function guard(e, st, facts) {
  if (isWash(e)) return st.day >= GW_FROM && st.day <= GW_TO ? 'the Great Wash is never shown in step one (storm.js owns it)' : 'the Great Wash gate: day ' + st.day + ' is outside days ' + GW_FROM + ' to ' + GW_TO;
  if (exclusion(e)) return 'not an event step one shows';
  const firstStormDone = !!(facts.storm && facts.storm.n > 0 && facts.storm.phase === 'none');
  if (!firstStormDone && /storm|gale|wrack/i.test(e.text + ' ' + e.cause)) return 'it speaks of a storm before the first storm has happened';
  return '';
}
const isLetterEv = e => e.kind === 'letter' && e.act >= 1;                       /* these open as a paper card; a note is a toast and a Notebook line */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const titleOf = (e, panelTitle) => (panelTitle || (e.kind === 'letter' ? 'A letter' : 'A note'));
/* ONE deterministic step: what is due on the game's own day clock, fired once each through story.fire, newest state each time.
   Returns { fired: [{ id, n, day, kind, letter, title, lines }], held: reason, errors: [] }. It changes nothing but the engine's own log. */
function step(story, deck, facts) {
  const out = { fired: [], held: '', errors: [] };
  const hold = holdReason(facts); if (hold) { out.held = hold; return out; }
  const st = stateOf(facts);
  if (st.day < story.lastDay()) { out.held = 'the game day (' + st.day + ') is before the last story day (' + story.lastDay() + '): a skip back, nothing fires'; return out; }
  const run = (state, label) => {
    for (let round = 0; round < 6; round++) {
      let n = 0;
      const items = story.due(state).items.slice(); if (state.day === 0) items.sort((a, b) => (a.id < b.id ? -1 : 1));   /* the cover letter (P1) before the letter it encloses (P2) */
      for (const it of items) {
        const e = deck.byId.get(it.id); if (!e) continue;
        const g = guard(e, state, facts); if (g) { out.errors.push(it.id + ': ' + g); continue; }
        try {
          const r = story.fire(it.id, e.cause + ' (' + label + ')', state);
          if (r.replayed) continue;
          n++; out.fired.push({ id: it.id, n: r.entry.n, day: state.day, kind: e.kind, letter: isLetterEv(e), title: titleOf(e, r.panel.title), lines: r.panel.lines.slice() });
        } catch (er) { out.errors.push(it.id + ': ' + er.message); }
      }
      if (!n) break;
    }
  };
  if (story.lastDay() === 0 && story.fired('p0_P1') === 0 && story.fired('p0_P2') === 0) run(Object.assign({}, st, { day: 0 }), 'the papers in the satchel, before the first day');
  run(st, 'day ' + st.day + (facts.place ? ', looking at ' + facts.place : ''));
  return out;
}
/* the save shape: only a plain object with the engine's own fields is let through; the engine's restore does the real checking */
const isInt = n => typeof n === 'number' && isFinite(n) && Math.floor(n) === n;
function sanitize(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  if (o.version !== 1 || !isInt(o.seed) || typeof o.deckSig !== 'string' || !Array.isArray(o.log) || o.log.length > 4000 || !o.summary || typeof o.summary !== 'object') return null;
  if (!o.log.every(en => en && typeof en === 'object' && !Array.isArray(en))) return null;
  return JSON.parse(JSON.stringify({ version: o.version, seed: o.seed, deckSig: o.deckSig, log: o.log, summary: o.summary }));
}
/* a story for this game: restored from the save when the save is whole, else new (and the note says why) */
function openStory(S, deckData, seed, saved) {
  const picked = pickDeck(deckData), deck = S.loadDeck(picked.data), s0 = sanitize(saved);
  if (s0) { try { return { story: S.restoreStory(deck, s0), deck, picked, restored: true, note: '' }; } catch (e) { return { story: S.createStory(deck, { seed: seed >>> 0 }), deck, picked, restored: false, note: 'the saved story was refused (' + e.message + '); a new story was started' }; } }
  return { story: S.createStory(deck, { seed: seed >>> 0 }), deck, picked, restored: false, note: saved ? 'the saved story had the wrong shape; a new story was started' : '' };
}
/* the Papers list of the Notebook: every shown event in the log, newest first */
function papers(story, deck) {
  const out = [];
  for (const en of story.log()) { if (en.type !== 'fire') continue; const e = deck.byId.get(en.id); if (!e) continue; const p = story.panel(en.id); out.push({ id: en.id, n: en.n, day: en.day, letter: isLetterEv(e), title: titleOf(e, p.title), lines: p.lines }); }
  return out.reverse();
}
const CORE = { VERSION, SAVE_KEY_NAME, GW_FROM, GW_TO, CALLER_EFFECTS, SHOWN_ACTS, BUILT_ELSEWHERE, NOT_DRAWN, exclusion, pickDeck, titleOf, hourOf, dayOfGh, timeOf, tideOf, placeOf, stateOf, holdReason, guard, isLetterEv, esc, step, sanitize, openStory, papers, WEATHER };
root.LI_STORY_GLUE = root.LI_STORY_GLUE || {}; root.LI_STORY_GLUE.core = CORE; root.LI_STORY_GLUE.sanitize = sanitize;

/* ====================================================================== PART B: the page layer ====================================================================== */
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const Q = new URLSearchParams(location.search);
if (!(Q.get('game') === 'gift' && Q.get('story') === '1')) return;   /* absent switch = nothing attaches (the page does not even load this file) */
const P = { A: null, story: null, deck: null, picked: null, restored: false, ready: false, t: 0, acc: 0, noteUntil: 0, queue: [], shown: 0, err: [], last: null, polls: 0 };
const STORY = () => root.LivingIslands && root.LivingIslands.story;
const facts = () => {
  const A = P.A, s = A.S(), sp = A.spots() || {}, S0 = sp.S || {};
  return { gh: s.gh, stage: A.stage(), letter1: !!s.letter1, robots: s.robots || [], water: !!s.water, cash: s.ledger && s.ledger.cash, stock: s.stock, weather: A.weather(), tideH: A.tide(),
    storm: s.storm || null, place: placeOf(A.cam(), { hut: sp.hut, fire: S0.f, jetty: sp.tender && sp.tender.drop, shore: sp.shore, lamp: sp.stump }) };
};
function paperHtml(p, withMark) { return '<h2>' + esc(p.title) + '</h2>' + p.lines.map(l => '<p>' + esc(l) + '</p>').join('') + (withMark ? '<div class="sig">' + P.A.mark(30) + '</div>' : ''); }
function openPaper(p) {   /* the page's own paper card (gd-paper), the same one the letters use */
  const A = P.A, c = A.card('story', paperHtml(p, p.letter), 'gd-paper');
  c.appendChild(A.row(A.btn('Keep it', A.closeCard, 'pri'))); return c;
}
function drainQueue() {   /* one thing at a time: a letter takes the card the moment it is free (it does not wait behind notes), a note waits for the last toast to finish */
  const A = P.A; if (!P.queue.length) return;
  const li = P.queue.findIndex(q => q.letter);
  if (li >= 0 && !A.cardOpen()) { const f = P.queue.splice(li, 1)[0]; P.shown++; openPaper({ id: f.id, title: f.title, lines: f.lines, letter: true }); return; }
  const ni = P.queue.findIndex(q => !q.letter);
  if (ni >= 0 && P.t >= P.noteUntil) { const f = P.queue.splice(ni, 1)[0]; P.shown++; P.noteUntil = P.t + 9.5; A.toast(f.lines.join(' '), 9000); }
}
function poll() {
  P.polls++; const A = P.A;
  try {
    const f = facts(), r = step(P.story, P.deck, f); P.last = { held: r.held, errors: r.errors, fired: r.fired.map(x => x.id), day: dayOfGh(f.gh), place: f.place || null };
    if (r.errors.length) for (const e of r.errors) if (P.err.length < 20) P.err.push('story ' + e);
    if (r.fired.length) {
      const pre = r.fired.filter(x => x.day === 0);   /* the two prelude papers are not pushed on the player at the dock: one line points to the Notebook */
      if (pre.length) P.queue.push({ id: 'prelude', letter: false, title: '', lines: ['The papers from the satchel are in the Notebook. Read them when you like.'] });
      for (const x of r.fired) if (x.day !== 0) P.queue.push(x);
      A.save();
    }   /* saved at once: a reload cannot fire them again */
  } catch (e) { if (P.err.length < 20) P.err.push('story poll ' + e.message); }
  drainQueue();
}
function tick(dt) {
  if (!P.ready) return; P.t += dt; P.acc += dt; if (P.acc < 1.2) return; P.acc = 0; poll();
}
function snapshot() { return P.story ? P.story.snapshot() : null; }
function reset() { P.queue = []; try { const o = openStory(STORY(), root.LI_STORY_DECK, P.A.S().seed, null); P.story = o.story; P.deck = o.deck; } catch (e) { P.err.push('story reset ' + e.message); } }
function notebook(c) {   /* Notebook rows: the Papers, newest first, each a Read button; the page's own gd-item rows and buttons */
  const A = P.A, list = papers(P.story, P.deck); if (!list.length) return;
  const head = document.createElement('p'); head.innerHTML = '<b>Papers</b> <small>(' + list.length + ')</small>'; c.appendChild(head);
  list.slice(0, 8).forEach(p => {
    const d = document.createElement('div'); d.className = 'gd-item'; d.innerHTML = '<div><b>' + esc(p.title) + '</b><small>' + (p.day === 0 ? 'Before the first day' : 'Day ' + p.day) + '. ' + esc(p.lines[0].slice(0, 70)) + (p.lines[0].length > 70 ? '...' : '') + '</small></div>';
    d.appendChild(A.btn('Read', () => openPaper(p))); c.appendChild(d);
  });
}
function attach(a) {
  if (P.A) return api; const S = STORY(), D = root.LI_STORY_DECK;
  if (!S || !D) { P.err.push('story: the engine or the deck did not load'); return null; }
  P.A = a;
  try { const o = openStory(S, D, a.S().seed, a.S().story); P.story = o.story; P.deck = o.deck; P.picked = o.picked; P.restored = o.restored; if (o.note) P.err.push('story ' + o.note); } catch (e) { P.A = null; P.err.push('story attach ' + e.message); return null; }
  P.ready = true; return api;
}
const api = {
  ready: () => P.ready, restored: () => P.restored, log: () => (P.story ? P.story.log() : []), fired: id => (P.story ? P.story.fired(id) : 0), papers: () => (P.story ? papers(P.story, P.deck) : []),
  err: () => P.err.slice(), last: () => P.last, polls: () => P.polls, shown: () => P.shown, queue: () => P.queue.map(q => q.id), poll, facts: () => facts(), state: () => stateOf(facts()),
  excluded: () => Object.assign({}, P.picked && P.picked.excluded), deckSize: () => (P.deck ? P.deck.events.length : 0), audit: () => root.LivingIslands.story.audit(P.story, P.deck),
  openPaper: id => { const p = papers(P.story, P.deck).find(q => q.id === id); if (!p) return false; openPaper(p); return true; }
};
root.LI_STORY_GLUE.attach = attach;
root.LI_STORY_GLUE.page = { tick, snapshot, reset, notebook, attach, poll };
root.__story = api;
})(typeof window !== 'undefined' ? window : globalThis);

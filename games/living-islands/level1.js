/* LEVEL ONE (&game=gift&level=1). See LEVEL1.md.
   ONE switch that joins finished pieces. Loaded only with that flag (islands_look.html has one loader line, placed BEFORE gift_day.js so every later loader line and every module reads the
   finished URL). No flag = this file is never fetched and nothing changes: the default look page keeps hash 8d962c0c and 88,790 triangles, and ?game=gift is as before.
   What it does:
     1  SWITCHES  the page behaves as if crew=1, menu=1, drones=1, spotter=1, polish=1, gfx=1 and moods=1 were on the link. A switch that IS on the link always wins (&crew=0 keeps the crew off).
     2  ROBOTS    six camp robots of six kinds (tortoise, scout, snail, walker, roller, crab) instead of three, plus the lookout: seven machines of seven kinds. The water (pontoon) robot stays out.
                  Every graphics tier keeps all of them (the default game drops to two on Low).
     3  ROLES     the clearing crew is the three robots the day's own jobs do not use (walker and roller haul, the crab sorts). The two carriers and the tutorial robot stay with the first day.
     4  SCALE     one display scale for every camp robot and the lookout (camp_start's 1.6 times robotMul). physical.js sets it once; polish_robots.js steps aside (it used to fight for it).
     5  DRONES    the first goal on the NEXT GOAL chip, in daylight, is 'Send the drones up': one tap on the chip orders the island sweep through the drone model's own order() (it can refuse, and says why).
     6  SCREEN    the cards of the joined pieces are laid out so that none covers another's buttons at 820 x 1180 and 1180 x 820, and text is 18 px or more.
   The hooks in other files are small and all test window.LI_LEVEL1: islands_look.html (loader line, camp bays, tier, cast), camp_start.js (env.maxBays), physical.js (the scale), polish_robots.js (steps aside),
   crew.js (chooseRoles). Everything else here reads the other modules' own public handles (__gift, __crew, __drones, __spotter, LI_MENU.hooks). */
(function (root) {
'use strict';
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const Q = new URLSearchParams(location.search);
if (Q.get('game') !== 'gift' || Q.get('level') !== '1') return;

/* ---------------------------------------------------------------- 1. the switches ---------------------------------------------------------------- */
const SWITCHES = ['crew', 'menu', 'drones', 'spotter', 'polish', 'gfx', 'moods'];
const set = [];
for (const k of SWITCHES) if (!Q.has(k)) { Q.set(k, '1'); set.push(k); }
if (!Q.has('crewcam')) { Q.set('crewcam', '0'); set.push('crewcam'); }   /* the crew does not take the camera: the day opens with the player rowing in, and the camera is the boat's */
if (set.length) { try { history.replaceState(null, '', location.pathname + '?' + Q.toString() + location.hash); } catch (e) { /* the page still runs on the switches the link has */ } }

/* ---------------------------------------------------------------- 2. the cast ---------------------------------------------------------------- */
/* recipes of assets/collector/world_robots (camp_start.js DEFAULT_RECIPES), in bay order. Bays 0 and 1 are the day's two carriers, bay 2 is the tutorial robot (flat battery), bays 3 to 5 are the clearing crew. */
const CAST = [
  { recipe_hash: '4dbef7cdea', kind: 'family' }, { recipe_hash: 'bf19c298c7', kind: 'scout' }, { recipe_hash: '4905097b64', kind: 'snail' },
  { recipe_hash: '32f3f6f8c2', kind: 'walker' }, { recipe_hash: 'bb1ec8a239', kind: 'crab' }, { recipe_hash: '4a928af14b', kind: 'roller' }];   /* the sorter's bay is between the two haulers' bays: side by side, the haulers crossed through each other on their way out to the first long timber */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const NBOTS = clamp(parseInt(Q.get('l1bots') || '6', 10) || 6, 3, CAST.length);
const S = { t: 0, errs: [], asked: false, askedAt: 0, refused: '', wrapped: false, chipBound: null, lookoutScaled: 0, css: false, ticks: 0, floored: 0, mo: null };
const SOFT = (f, tag) => { try { return f(); } catch (e) { if (S.errs.length < 30) S.errs.push(tag + ' ' + e.message); return undefined; } };

const L = root.LI_LEVEL1 = {
  on: true, switches: set.slice(), bots: NBOTS, robotMul: 1.3, cast: () => CAST.slice(0, NBOTS).map(c => Object.assign({}, c)),
  /* the camp plan: one bay per robot (camp_start.js plan() reads env.bots, and env.maxBays lifts its limit of four) */
  campEnv(env) { env.bots = NBOTS; env.maxBays = NBOTS; return env; },
  /* every tier keeps every robot and its bay (the pieces and the shore sites still follow the tier) */
  forTier(LC, plan, tier) { const p = LC.forTier(plan, tier); return Object.assign(p, { nBays: plan.nBays, yard: Object.assign({}, p.yard, { nBays: plan.nBays }) }); },
  /* the robots in bay order: camp_start's own recipe sites (model file, lamp colours, role by kind), picked by hash in the cast's order */
  pickBots(LC, seed, n) { const all = LC.pickBots(seed, null, LC.DEFAULT_RECIPES.length), out = []; for (const c of CAST) { const s = all.find(a => a.recipe_hash === c.recipe_hash); if (s && out.length < n) out.push(s); } return out; },
  /* the crew: the robots the first day does not use (not switched on by the game, no fault to mend), at least three, at most four: haulers by kind first, one sorter. Fewer than three free = the crew's own rule. */
  crewRoles(sim) {
    let gs = null; try { gs = root.__gift.state(); } catch (e) { gs = null; } if (!gs) return null;
    const used = i => !!((gs.robots || [])[i] || (gs.fault || [])[i]);
    const free = sim.robots.map((r, i) => ({ i, kind: r.kind, role: r.role })).filter(q => !used(q.i));
    if (free.length < 3) return null;
    const rank = q => q.role === 'sorter' ? 0 : q.role === 'hauler' ? 2 : 1;
    const sorter = free.slice().sort((a, b) => rank(a) - rank(b) || (a.kind === 'crab' ? -1 : b.kind === 'crab' ? 1 : 0) || a.i - b.i)[0];
    const haul = free.filter(q => q !== sorter).sort((a, b) => rank(b) - rank(a) || a.i - b.i).slice(0, 3);
    const crew = haul.map(q => Object.assign({}, q, { crew: 'hauler' })).concat([Object.assign({}, sorter, { crew: 'sorter' })]).sort((a, b) => a.i - b.i);
    /* the level's own start: the crew's batteries are full. (The game holds a robot it has not switched on at 30 percent; a crew of those would spend its first minutes on the charging posts.) */
    if (crew.every(q => sim.robots[q.i].state === 'bay' && !sim.robots[q.i].load)) crew.forEach(q => { const r = sim.robots[q.i]; if (r.charge < .95) r.charge = .95; });
    return crew;
  }
};

/* ---------------------------------------------------------------- 4. the lookout's scale ---------------------------------------------------------------- */
function lookoutScale() {
  const sp = root.__spotter, n = sp && sp.node && sp.node(), LC = root.LI_CAMP; if (!n || !LC) return;
  const want = LC.E_ROBOT * L.robotMul; if (Math.abs(n.scale.x - want) > 1e-6 || Math.abs(n.scale.y - want) > 1e-6) { n.scale.setScalar(want); S.lookoutScaled++; }
}

/* ---------------------------------------------------------------- 5. the drones' first goal ---------------------------------------------------------------- */
const DR = () => (root.__drones && root.__drones.ready && root.__drones.ready() ? root.__drones : null);
function droneFirst() {
  if (S.asked || Q.get('l1drones') === '0') return null; const D = DR(); if (!D) return null;
  const f = D.f(), e = D.env(); if (e.dark || e.rain || e.wind > 8) return null;
  if (f.coverage().any > 0 || f.drones().some(d => d.phase !== 'pad') || f.progress()) { S.asked = true; return null; }   /* a sweep was ordered some other way (the map, a saved fleet): the first goal is done */
  return { id: 'L1D', text: 'Send the drones up. Tap here.' };
}
function sendDrones() {
  const D = DR(); if (!D) return { ok: false, why: 'The drones are not ready yet.' };
  const r = D.f().order({ kind: 'island', purpose: 'routes', env: D.env() }) || { ok: false, why: 'The drones did not answer.' };
  if (r.ok) { S.asked = true; S.askedAt = S.t; S.refused = ''; SOFT(() => root.__giftUi.toast('Two drones lift off the pad to look at the island. Open Build, then MAP, to see what they find.', 7000), 'toast'); SOFT(() => D.save(), 'save'); }
  else { S.refused = r.why || 'Not now.'; SOFT(() => root.__giftUi.toast('The drones stay down. ' + S.refused, 5000), 'toast'); }
  SOFT(() => root.__menu.tick(), 'chip'); return r;
}
function wrapGoal() {
  const M = root.LI_MENU; if (!M || S.wrapped) return; M.hooks = M.hooks || {}; const prev = M.hooks.goal || null;
  if (!prev && !root.__drones && S.t < 6) return;   /* give drones_map.js its turn to set its own hook first */
  M.hooks.goal = function (s, x) { const g = SOFT(droneFirst, 'goal'); return g || (prev ? prev(s, x) : null); }; S.wrapped = true;
}
function bindChip() {
  const chip = document.getElementById('mn-goal'); if (!chip || S.chipBound === chip) return; S.chipBound = chip;
  chip.addEventListener('click', ev => { if (chip.dataset.rule !== 'L1D') return; ev.stopPropagation(); sendDrones(); });
}

/* ---------------------------------------------------------------- 6. the screen ---------------------------------------------------------------- */
/* One owner per place, as the game's own clean HUD has it. The joined pieces each put a card where another already was (the goal chip over the jetty line, the crew line over the toast and the menu,
   the drone map under the sound chip). Here: the TOP LEFT is one column (day strip, NEXT GOAL, the build line, the crew line), never wider than 290 px, so the menu and the map (from 300 px in landscape)
   and the toast (from 310 px) are clear of it. In portrait the menu card starts under the goal chip, so the one goal stays in sight. Text is never under 18 px and no button under 50 px. */
const FLOOR = 18, COL = 290;
const CSS = `
body.l1 #mn-goal[data-rule="L1D"]{pointer-events:auto;cursor:pointer;touch-action:manipulation;box-shadow:0 0 0 4px rgba(122,91,0,.25)}
body.l1 #mn-goal{max-width:min(${COL}px,calc(100vw - 200px));min-height:56px}
body.l1.gd-clean #gd-strip{max-width:min(${COL}px,calc(100vw - 196px))}
body.l1 #gd-phys{max-width:min(${COL}px,60vw)!important}
body.l1 #crew-hud{left:10px!important;transform:none!important;text-align:left!important;max-width:min(${COL}px,60vw)!important;z-index:1!important;padding:8px 12px!important}
body.l1 #crew-hud #crew-who{display:none}
body.l1 #gd .gd-btn,body.l1 #gd .gd-x,body.l1 #gd .gd-sel,body.l1 #gd button{min-height:50px;min-width:50px}
body.l1 #gd input[type=range]{min-height:50px}
body.l1.gd-clean #gd-left{max-width:min(${COL - 10}px,45vw)}
body.l1 #bd-cam{bottom:104px}
@media (orientation:landscape) and (min-width:900px){body.l1 #gd .gd-card.mn-card,body.l1 #gd .gd-card.mn-card.dm-wide{left:300px;width:calc(100vw - 464px);max-width:1000px}}
body.l1.l1-pm #gd-phys,body.l1.l1-pm #crew-hud{visibility:hidden}
`;
function css() { if (S.css || !document.body) return; S.css = true; const st = document.createElement('style'); st.id = 'l1-css'; st.textContent = CSS; document.head.appendChild(st); document.body.classList.add('l1'); watchText(); }
/* the top left column, top to bottom; and in portrait the menu card under the goal chip */
const shownEl = e => !!e && e.offsetHeight > 0 && getComputedStyle(e).display !== 'none';
function restack() {
  const gd = document.getElementById('gd'); if (!gd) return; const strip = document.getElementById('gd-strip');
  let y = shownEl(strip) ? strip.offsetTop + strip.offsetHeight + 8 : 10, chipEnd = 0;
  for (const id of ['mn-goal', 'gd-phys', 'crew-hud']) { const e = document.getElementById(id); if (!shownEl(e)) continue; const t = y + 'px'; if (e.style.top !== t) e.style.top = t; y += e.offsetHeight + 8; if (id === 'mn-goal') chipEnd = y; }
  const card = gd.querySelector('.gd-card.mn-card');
  const portrait = innerHeight > innerWidth, pm = !!card && portrait; if (document.body.classList.contains('l1-pm') !== pm) document.body.classList.toggle('l1-pm', pm);   /* portrait: the menu card is as wide as the screen, so the two status lines under the goal step aside while it is open */
  if (card) { if (portrait) { const top = Math.max(156, chipEnd), left = document.getElementById('gd-left'), floor = shownEl(left) ? left.offsetTop - 8 : innerHeight - 110;   /* from under the goal chip down to the stock button: the card covers neither */
      const t = top + 'px', mh = Math.max(240, Math.min(floor, innerHeight - 110) - top) + 'px'; if (card.style.top !== t) card.style.top = t; if (card.style.maxHeight !== mh) card.style.maxHeight = mh; }
    else if (card.style.top || card.style.maxHeight) { card.style.top = ''; card.style.maxHeight = ''; } }
}
/* text is never under 18 px: every element that holds text is checked when it is added or its text changes (the game redraws its HUD in pieces), and raised if its own computed size is smaller */
const SKIP = /^(top|bar|info|gpuInfo|bench|boot|stepnote)$/;
function floorEl(e) {
  if (!e || e.nodeType !== 1 || e.namespaceURI !== 'http://www.w3.org/1999/xhtml' || /^(SCRIPT|STYLE|CANVAS|OPTION)$/.test(e.tagName)) return;
  for (let n = e; n && n !== document.body; n = n.parentElement) if (SKIP.test(n.id || '')) return;
  if (parseFloat(getComputedStyle(e).fontSize) < FLOOR - .05) { e.style.setProperty('font-size', FLOOR + 'px', 'important'); S.floored++; }
}
function floorTree(el) { if (!el || el.nodeType !== 1) return; const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n, last = null; while ((n = tw.nextNode())) { if (!n.textContent.trim()) continue; const pe = n.parentElement; if (pe !== last) { floorEl(pe); last = pe; } } if (/^(INPUT|SELECT|BUTTON)$/.test(el.tagName)) floorEl(el); if (el.querySelectorAll) el.querySelectorAll('select,input').forEach(floorEl); }
function watchText() {
  if (S.mo || !root.MutationObserver) return; floorTree(document.body);
  S.mo = new MutationObserver(list => { for (const m of list) { if (m.type !== 'childList') continue; m.addedNodes.forEach(n => { if (n.nodeType === 1) SOFT(() => floorTree(n), 'floor'); else if (n.nodeType === 3) SOFT(() => floorEl(m.target), 'floor'); }); } SOFT(restack, 'stack'); });   /* and the column is restacked in the same turn, before the browser paints */
  S.mo.observe(document.body, { childList: true, subtree: true });
}

/* ---------------------------------------------------------------- the frame ---------------------------------------------------------------- */
let last = 0;
function frame(ts) {
  root.requestAnimationFrame(frame); const dt = clamp((ts - last) / 1000, 0, .25); last = ts; S.t += dt; S.ticks++;
  css(); SOFT(lookoutScale, 'lookout'); SOFT(restack, 'stack'); if ((S.ticks & 7) === 0) { SOFT(wrapGoal, 'wrap'); SOFT(bindChip, 'chip'); } if ((S.ticks & 63) === 0) SOFT(() => floorTree(document.getElementById('gd')), 'floor');
}
root.requestAnimationFrame(frame);

L.sendDrones = sendDrones;
L.state = () => ({ t: S.t, switches: set.slice(), bots: NBOTS, asked: S.asked, refused: S.refused, wrapped: S.wrapped, lookoutScaled: S.lookoutScaled, floored: S.floored, errs: S.errs.slice() });
root.__level1 = L;
})(typeof window !== 'undefined' ? window : globalThis);

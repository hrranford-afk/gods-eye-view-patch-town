/* THE PARTS LIST (&game=gift&level=1; &parts=0 switches it off): a plain side panel that lists every part on the island. PLAIN SKELETON: plain boxes in the HUD's own fonts and colours, no styling pass yet.
   The logic is the pure model parts/parts_model.js (unit tested). This file is the page half:
     1  SNAPSHOT  every time the list is rebuilt, a read-only copy of what the crew model (crew.js, J.pieces) and the game (gift_day.js, through LI_GIFT.partsHook) already say. Nothing here keeps its own idea of where a piece is.
     2  PANEL     a handle on the screen edge (right; &partsside=left flips it) and a sliding panel with two tabs: Key parts (what progress waits on) and Washed up (the shore pieces by kind, tap a group to open it).
               The panel is closed by default, opens and closes with one tap, rows are at least 48 px, and its top and bottom are placed from the measured boxes of the day box, the top-right buttons and the hint line, so it never covers them.
     3  FOUND     a piece is found once it has stood inside the picture (on screen, not behind the HUD, within 45 m of the camera) for a second, or a robot has touched it. A few pieces are tested a frame (round robin). The found list is part of the game's save (G.s.found).
     4  TAP       a found row: the level camera glides to the piece and a ring marks it for a few seconds. A not-found row: a one-line clue (side of the island and the nearest named place, never coordinates) and the camera turns toward the area, stopping short of the piece.
               The camera uses the level's own path (focus + the hook's look); the player's touch or drag on the island ends it and the camera is theirs. */
(function (root) {
'use strict';
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const Q = new URLSearchParams(location.search);
if (Q.get('game') !== 'gift' || Q.get('level') !== '1' || Q.get('parts') === '0') return;
const MD = root.LI_PARTS_MODEL; if (!MD) return;
const SIDE = Q.get('partsside') === 'left' ? 'left' : 'right';
const RING_MS = 6000, REFRESH_MS = 500, BATCH = 4, GAP = 8;
const SINGULAR = { planks: 'Plank', rope: 'Rope', glass: 'Glass', metal: 'Metal' };
const S = { hook: null, el: null, open: false, tab: 'key', openGroups: {}, sel: null, clue: '', sig: '', rows: {}, rebuilds: 0, errs: [], keyN: 0, cursor: 0, rec: {}, unfound: [], pieces: {}, hud: [], cat: null, kn: null, world: null,
  ring: { mesh: null, until: 0, id: null, x: 0, z: 0 }, frames: 0, lastLayout: '' };
const SOFT = (f, tag) => { try { return f(); } catch (e) { if (S.errs.length < 20) S.errs.push(tag + ' ' + e.message); return undefined; } };
const esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const crewPage = () => root.LI_CREW && root.LI_CREW.page && root.LI_CREW.page.started && root.LI_CREW.page.started() ? root.LI_CREW.page : null;

/* ---------------------------------------------------------------- the snapshot ---------------------------------------------------------------- */
function snapshot() {
  const H = S.hook, g = H.game(), cp = crewPage(), J = cp ? cp.model() : null, nd = H.needs();
  if (!S.cat) S.cat = H.catalogue(); if (!S.kn) S.kn = H.kindNames(); if (!S.world || !S.world.places.length) S.world = H.world();
  const crew = J ? { pieces: J.pieces.map(p => ({ id: p.id, kind: p.kind, x: p.x, z: p.z, place: p.place, unreach: p.unreach || null, out: !!p.out })), robots: J.robots.map(r => ({ id: r.id, role: r.role })), teams: (J.teams || []).map(t => ({ id: t.id, front: t.front, rear: t.rear })) } : null;
  return { crew, game: g, boatIn: H.boatIn(), catalogue: S.cat, needs: nd.needs, buildNames: nd.names, nextBuild: H.nextBuild(), kindNames: S.kn, pos: H.pos(), world: S.world, found: g.found };
}

/* ---------------------------------------------------------------- the DOM ---------------------------------------------------------------- */
const CSS = `
#pl{position:absolute;top:150px;bottom:60px;width:min(300px,46vw);display:flex;flex-direction:column;padding:6px;transition:transform .25s ease;pointer-events:none;border-radius:14px}
#pl.pl-r{right:0;transform:translateX(100%)}
#pl.pl-l{left:0;transform:translateX(-100%)}
#pl.pl-open{transform:none}
#pl.pl-open{pointer-events:auto}
#pl-handle{position:absolute;top:8px;width:46px;height:104px;padding:4px 0;pointer-events:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-size:15px;line-height:1.1}
#pl.pl-r #pl-handle{left:-50px}
#pl.pl-l #pl-handle{right:-50px}
#pl-handle span.pl-lbl{writing-mode:vertical-rl}
#pl-handle b{display:none;min-width:22px;height:22px;line-height:22px;border-radius:11px;background:#2f6fe6;color:#fff;font-size:13px;text-align:center}
#pl-handle b.on{display:block}
#pl-tabs{display:flex;gap:6px;flex:none}
#pl-tabs .gd-btn{flex:1;min-height:48px;padding:6px 4px;font-size:15px;line-height:1.15}
#pl-tabs .gd-btn.pl-on{background:#2f6fe6;border-color:#2f6fe6;color:#fff}
#pl-clue{flex:none;margin:6px 0 0;padding:6px 8px;border:2px solid #d9a21c;border-radius:10px;background:#fff7dc;font-size:15px;font-weight:700;display:none}
#pl-body{flex:1;min-height:0;overflow-y:auto;margin-top:6px;-webkit-overflow-scrolling:touch;touch-action:pan-y;overscroll-behavior:contain}
#pl:not(.pl-open) #pl-body,#pl:not(.pl-open) #pl-tabs,#pl:not(.pl-open) #pl-clue{visibility:hidden}
#pl .pl-row{display:flex;flex-wrap:wrap;gap:2px 8px;align-items:baseline;justify-content:space-between;width:100%;min-height:52px;margin:0 0 6px;padding:8px 10px;text-align:left;font-size:15px;line-height:1.25}
#pl .pl-row small{flex-basis:100%;font-weight:400;opacity:.8;font-size:13px}
#pl .pl-row .pl-st{font-size:13px;font-weight:700;padding:2px 8px;border-radius:10px;background:#efe6d3;color:#5a4a30;white-space:nowrap}
#pl .pl-row.pl-sub{width:calc(100% - 14px);margin-left:14px;min-height:48px;padding:6px 10px}
#pl .pl-row.pl-sel{border-color:#d9a21c;background:#fff7dc}
#pl .pl-row.pl-nf .pl-st{background:#e8e2d6;color:#6b6252}
#pl .pl-row.pl-need .pl-st{background:#ffe9a8;color:#6a4a00}
#pl .pl-empty{padding:10px;font-size:14px;opacity:.8}
`;
function build() {
  const H = S.hook, root0 = H.root(); if (document.getElementById('pl')) return;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'pl'; el.className = 'gd-pill pl-' + (SIDE === 'left' ? 'l' : 'r'); el.setAttribute('role', 'complementary'); el.setAttribute('aria-label', 'Parts list');
  el.innerHTML = '<button id="pl-handle" class="gd-btn" type="button" aria-label="Parts list" aria-expanded="false"><span class="pl-lbl">Parts</span><b id="pl-count"></b></button>' +
    '<div id="pl-tabs"><button class="gd-btn pl-on" type="button" data-tab="key">Key parts</button><button class="gd-btn" type="button" data-tab="washed">Washed up</button></div><div id="pl-clue" aria-live="polite"></div><div id="pl-body"></div>';
  const layer = H.layer(); if (layer && layer.parentNode === root0) root0.insertBefore(el, layer); else root0.appendChild(el);
  S.el = el;
  ['wheel', 'touchstart', 'touchmove'].forEach(n => el.addEventListener(n, e => e.stopPropagation(), { passive: true }));
  /* a tap is acted on at pointer-up by the row's key, so a list that is rebuilt under the finger cannot lose it; no rebuild runs while a finger is down. The click that follows is ignored (it stays for a keyboard). */
  el.addEventListener('pointerdown', e => { S.skipClick = false; const t = e.target.closest('#pl-handle,[data-tab],[data-r]'); S.down = t ? { key: t.id === 'pl-handle' ? '#h' : t.dataset.tab ? 't:' + t.dataset.tab : t.dataset.r, x: e.clientX, y: e.clientY } : null; });
  el.addEventListener('pointercancel', () => { S.down = null; });
  el.addEventListener('pointerup', e => { const d = S.down; S.down = null; if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) return; S.skipClick = true; act(d.key); });
  el.addEventListener('click', e => { if (S.skipClick) { S.skipClick = false; return; } const t = e.target.closest('#pl-handle,[data-tab],[data-r]'); if (t) act(t.id === 'pl-handle' ? '#h' : t.dataset.tab ? 't:' + t.dataset.tab : t.dataset.r); });
  layout(); setTimeout(layout, 0); addEventListener('resize', layout);
}
const zoomOf = () => { try { return parseFloat(getComputedStyle(S.hook.root()).zoom) || 1; } catch (e) { return 1; } };
const visibleRect = e => { if (!e) return null; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < .05) return null; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 ? r : null; };
/* the panel stays clear of the day box, the top-right buttons, the left stock stack, the compass chip and the hint line: those that overlap its columns decide its top and bottom */
function layout() {
  const el = S.el; if (!el) return; const z = zoomOf(), vw = innerWidth, vh = innerHeight, w = Math.min(300, vw * .46) * z;
  const x0 = SIDE === 'left' ? 0 : vw - w, x1 = x0 + w; let top = 8 * z, bottom = vh - 8 * z;
  for (const id of ['gd-strip', 'gd-right', 'gd-left', 'gd-compass', 'gd-hint', 'gd-plankhint', 'gd-phys', 'rpHud', 'bd-main', 'bd-info']) {
    const r = visibleRect(document.getElementById(id)); if (!r || r.right <= x0 + 1 || r.left >= x1 - 1) continue;
    if (r.top + r.height / 2 < vh * .5) top = Math.max(top, r.bottom + GAP * z); else bottom = Math.min(bottom, r.top - GAP * z);
  }
  top = Math.min(top, vh - 160 * z); bottom = Math.max(bottom, top + 140 * z);
  const sig = Math.round(top) + ':' + Math.round(bottom) + ':' + vw; if (sig === S.lastLayout) return; S.lastLayout = sig;
  el.style.top = Math.round(top / z) + 'px'; el.style.bottom = Math.round((vh - bottom) / z) + 'px';
}
function setOpen(v) {
  S.open = !!v; if (!S.el) return; S.el.classList.toggle('pl-open', S.open); document.getElementById('pl-handle').setAttribute('aria-expanded', S.open ? 'true' : 'false');
  if (S.open) { layout(); S.sig = ''; rebuild(); }
}
function setTab(t) { S.tab = t; S.sel = null; S.clue = ''; S.sig = ''; rebuild(); }

/* ---------------------------------------------------------------- rows ---------------------------------------------------------------- */
function rebuild() {
  if (!S.open || !S.el || S.down) return; const sn = snapshot(), out = MD.build(sn); S.last = { sn, out };
  S.keyN = out.keyWaiting;
  const tabs = S.el.querySelectorAll('#pl-tabs .gd-btn'); tabs.forEach(b => b.classList.toggle('pl-on', b.dataset.tab === S.tab));
  tabs[1].textContent = 'Washed up ' + out.washed.found + '/' + out.washed.total; tabs[0].textContent = 'Key parts' + (out.key.length ? ' ' + out.key.length : '');
  const clue = document.getElementById('pl-clue'); clue.style.display = S.clue ? 'block' : 'none'; if (clue.textContent !== S.clue) clue.textContent = S.clue;
  const rows = {}, html = [];
  if (S.tab === 'key') {
    if (!out.key.length) html.push('<div class="pl-empty">Nothing is waiting on you right now.</div>');
    out.key.forEach(r => { rows['k:' + r.id] = r; html.push('<button type="button" class="gd-btn pl-row' + (r.need ? ' pl-need' : '') + (S.sel === 'k:' + r.id ? ' pl-sel' : '') + '" data-r="k:' + esc(r.id) + '"><b>' + esc(r.title) + '</b><span class="pl-st">' + esc(r.state) + '</span><small>' + esc(r.detail) + '</small></button>'); });
  } else {
    if (!out.washed.groups.length) html.push('<div class="pl-empty">' + (sn.crew ? 'Nothing has washed up.' : 'The crew has not started yet.') + '</div>');
    out.washed.groups.forEach(g => {
      const open = !!S.openGroups[g.kind]; rows['g:' + g.kind] = g;
      html.push('<button type="button" class="gd-btn pl-row" data-r="g:' + g.kind + '" aria-expanded="' + open + '"><b>' + esc(g.text) + '</b><span class="pl-st">' + (open ? 'close' : 'open') + '</span></button>');
      if (open) g.rows.forEach((r, i) => { rows['p:' + r.id] = r; html.push('<button type="button" class="gd-btn pl-row pl-sub' + (r.found ? '' : ' pl-nf') + (S.sel === 'p:' + r.id ? ' pl-sel' : '') + '" data-r="p:' + esc(r.id) + '"><b>' + esc(SINGULAR[g.kind] || g.name) + ' ' + (i + 1) + '</b><span class="pl-st">' + esc(r.word) + '</span>' + (r.detail ? '<small>' + esc(r.detail) + '</small>' : '') + '</button>'); });
    });
  }
  const sig = S.tab + '|' + S.sel + '|' + S.clue + '|' + tabs[0].textContent + tabs[1].textContent + '|' + html.join('');
  S.rows = rows; if (sig === S.sig) return; S.sig = sig;
  const body = document.getElementById('pl-body'), keep = body.scrollTop; body.innerHTML = html.join(''); body.scrollTop = keep; S.rebuilds++;
}
function act(key) {
  if (key === '#h') { setOpen(!S.open); return; }
  if (key.startsWith('t:')) { setTab(key.slice(2)); return; }
  const r = S.rows[key]; if (!r) return;
  if (key.startsWith('g:')) { S.openGroups[r.kind] = !S.openGroups[r.kind]; S.sig = ''; rebuild(); return; }
  S.sel = key; S.clue = '';
  if (key.startsWith('k:')) { if (r.at) goTo(r.at.x, r.at.z, 'key:' + r.id); else S.clue = r.detail; }
  else tapPiece(r);
  S.sig = ''; rebuild();
}
/* a found piece: the camera goes to it and it is ringed. A piece not found: a clue, and the camera turns toward the area (the exact spot stays off the middle of the picture). */
function currentPiece(id) { const cp = crewPage(); const J = cp && cp.model(); return J ? J.pieces.find(p => p.id === id) : null; }
function tapPiece(r) {
  const H = S.hook, p = currentPiece(r.id) || r;
  if (r.found) { goTo(p.x, p.z, r.id, 16); return; }
  const sn = S.last.sn, cam = H.cam(); S.clue = 'Clue: ' + MD.clue(p, sn.world);
  const a = MD.aimToward(p, { x: cam.tx, z: cam.tz }, sn.world); H.look(a.x, a.z, 28, a.theta); S.ring.until = 0;
}
function goTo(x, z, id, dist) { S.hook.look(x, z, dist || 18); showRing(id, x, z); }

/* ---------------------------------------------------------------- the ring (made on first use: a page that never taps a row draws nothing extra) ---------------------------------------------------------------- */
function showRing(id, x, z) {
  const H = S.hook, R = S.ring, T = H.THREE();
  if (!R.mesh) { const g = new T.RingGeometry(1.1, 1.5, 32); g.rotateX(-Math.PI / 2); R.mesh = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: .95, depthTest: false, depthWrite: false, side: T.DoubleSide })); R.mesh.renderOrder = 999; R.mesh.frustumCulled = false; R.mesh.name = 'parts_ring'; H.group().add(R.mesh); }
  R.id = id; R.x = x; R.z = z; R.until = performance.now() + RING_MS; R.mesh.visible = true;
}
function ringTick() {
  const R = S.ring; if (!R.mesh) return; const now = performance.now();
  if (now > R.until) { if (R.mesh.visible) R.mesh.visible = false; return; }
  if (R.id && R.id.indexOf('key:') !== 0) { const p = currentPiece(R.id); if (p) { R.x = p.x; R.z = p.z; } }
  const k = 1 + .14 * Math.sin(now / 160); R.mesh.position.set(R.x, S.hook.groundY(R.x, R.z) + .35, R.z); R.mesh.scale.set(k, 1, k);
}

/* ---------------------------------------------------------------- found by looking ---------------------------------------------------------------- */
function hudRects() {
  const out = []; for (const id of ['gd-strip', 'gd-left', 'gd-right', 'gd-hint', 'gd-compass', 'gd-phys', 'bd-main', 'pl-handle']) { const r = visibleRect(document.getElementById(id)); if (r) out.push(r); }
  if (S.open) { const r = visibleRect(S.el); if (r) out.push(r); } return out;
}
function onScreen(x, z) {
  const H = S.hook, cam = H.camera(); if (!cam) return false;
  const y = H.groundY(x, z) + .3, d = Math.hypot(cam.position.x - x, cam.position.y - y, cam.position.z - z); if (d > MD.SEE_RANGE) return false;
  const sc = H.screenOf(x, y, z); if (!sc) return false; const cv = H.canvas().getBoundingClientRect(), mx = cv.width * .03, my = cv.height * .03;
  if (sc.x < cv.left + mx || sc.x > cv.right - mx || sc.y < cv.top + my || sc.y > cv.bottom - my) return false;
  for (const r of S.hud) if (sc.x >= r.left && sc.x <= r.right && sc.y >= r.top && sc.y <= r.bottom) return false; return true;
}
function frame() {
  requestAnimationFrame(frame); if (document.hidden || !S.hook) return; S.frames++;
  SOFT(ringTick, 'ring');
  if (!S.unfound.length) return; const now = performance.now() / 1000, b = MD.pickBatch(S.unfound, S.cursor, BATCH), got = []; S.cursor = b.cursor;
  for (const id of b.ids) { const p = S.pieces[id]; if (!p) continue; const r = MD.seeStep(S.rec[id], onScreen(p.x, p.z), now); S.rec[id] = r.rec; if (r.found) got.push(id); }
  if (got.length) { S.hook.setFound(got); S.unfound = S.unfound.filter(i => got.indexOf(i) < 0); }
}
/* twice a second: what a robot has touched is found, who is still unfound, the HUD boxes, the handle's count, the rows (only while open) */
function refresh() {
  SOFT(() => {
    const H = S.hook; if (!H.ready()) return; const sn = snapshot(), auto = MD.autoFound(sn); if (auto.length) { H.setFound(auto); sn.found = sn.found.concat(auto); }
    const F = MD.foundSet(sn); S.pieces = {}; S.unfound = []; for (const p of (sn.crew && sn.crew.pieces) || []) { S.pieces[p.id] = p; if (!F.has(p.id)) S.unfound.push(p.id); }
    S.hud = hudRects(); layout();
    if (S.open) rebuild(); else { S.keyN = MD.keyRows(sn).filter(r => r.need).length; }
    const c = document.getElementById('pl-count'); if (c) { c.textContent = S.keyN > 9 ? '9+' : String(S.keyN); c.classList.toggle('on', S.keyN > 0); }
  }, 'refresh');
}

/* ---------------------------------------------------------------- start ---------------------------------------------------------------- */
function boot() {
  const H = root.LI_GIFT && root.LI_GIFT.partsHook; if (!H || !H.ready()) return false;
  S.hook = H; build(); refresh(); setInterval(refresh, REFRESH_MS); requestAnimationFrame(frame); return true;
}
const t = setInterval(() => { if (SOFT(boot, 'boot') || S.errs.length > 5) clearInterval(t); }, 300);
/* test and picture hook: read-only views and the same taps a finger makes */
root.__parts = { open: () => setOpen(true), close: () => setOpen(false), toggle: () => setOpen(!S.open), isOpen: () => S.open, tab: setTab, group: k => { S.openGroups[k] = !S.openGroups[k]; S.sig = ''; rebuild(); }, errs: () => S.errs.slice(), rebuilds: () => S.rebuilds, side: SIDE, snapshot: () => S.hook && snapshot(), built: () => S.hook ? MD.build(snapshot()) : null,
  ring: () => ({ on: !!(S.ring.mesh && S.ring.mesh.visible), id: S.ring.id, x: S.ring.x, z: S.ring.z }), count: () => S.keyN, unfound: () => S.unfound.slice(), clue: () => S.clue, frames: () => S.frames, layout, hudRects };
})(typeof window !== 'undefined' ? window : globalThis);

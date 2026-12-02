/* graphics_menu.js: the player's Graphics setting in the Gift Menu (&gfx=1 only; the page loads this file only then).
   Auto, Low, High, Ultra (Ultra only where the page's own ultraOk() allows it), live through the page's own setQuality (no reload),
   remembered on the device ('li.quality' as the page already does, plus 'li.gfx' to remember "Auto" itself). Auto is graphics_auto.js (pure logic) fed here with real frame times.
   Also shows the polish switches (Cinematic look, Camera) when polish.js is loaded. Nothing here runs without &gfx=1. */
(function (root) {
  'use strict';
  const Q = new URLSearchParams(location.search);
  if (Q.get('gfx') !== '1') return;
  const KG = 'li.gfx';
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
  const A = root.LI_GFX_AUTO ? root.LI_GFX_AUTO.create() : null;
  const M = { env: null, mode: 'auto', open: false, el: null, fps: 0, ms: 0, p95: 0, busyNow: false, down: 0, t0: 0, last: 0, buf: [], lastDecide: 0, lastDraw: 0, note: '', err: [] };
  const now = () => (root.performance && performance.now ? performance.now() : Date.now()) / 1000;
  const TXT = {
    auto: ['Auto', 'Starts on High. Goes up or down by itself if your device needs it.'],
    low: ['Low', 'Smoothest. Simpler shadows and water. Best for an older tablet.'],
    high: ['High', 'The normal picture.'],
    ultra: ['Ultra', 'Sharpest, but heavier. Needs a strong device.']
  };
  const tier = () => { try { return M.env.tierName(); } catch (e) { return 'high'; } };
  const ultraOk = () => { try { return !!M.env.ultraOk(); } catch (e) { return false; } };
  const upOk = () => { try { return !(navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 700); } catch (e) { return true; } };   /* the device class: no automatic climb on a phone-sized touch screen (the player can still choose Ultra) */
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  /* the one place the page's own switch is called. user=true writes the page's own 'li.quality' (a manual choice). */
  function apply(q, user) {
    try { M.env.setQuality(q, !!user); } catch (e) { M.err.push('setQuality: ' + e.message); }
    const got = tier();
    if (A && got !== q) A.note(now(), got);   /* ultra refused: the record follows the page */
    M.buf = []; draw(true); return got;
  }
  function busy() {
    if (M.down > 0) return true;                                         /* a finger or button is down: a hold, a drag, a manoeuvre */
    try { const P = root.LI_PHYS && root.LI_PHYS.page; if (P && P.holdStatus && P.holdStatus()) return true; } catch (e) { /* none */ }   /* the build holds (physical.js) */
    try { const B = root.__boat && root.__boat.state && root.__boat.state(); if (B && B.ready && (B.mode === 'docking' || B.mode === 'errand')) return true; } catch (e) { /* none */ }   /* a berth manoeuvre */
    return false;
  }
  function choose(what) {
    const t = now();
    if (what === 'ultra' && !ultraOk()) return;
    if (A) A.choose(t, what);
    M.mode = what === 'auto' ? 'auto' : 'manual'; lsSet(KG, what);
    if (what === 'auto') apply('high', true); else apply(what, true);
    draw(true);
  }
  function label() {
    const t = tier(), name = cap(t);
    return (M.mode === 'auto' ? 'Auto (' + name + ')' : name);
  }
  function fpsText() { return M.fps > 0 ? Math.round(M.fps) + ' fps' : 'measuring'; }
  function css() {
    if (document.getElementById('gfx-css')) return;
    const s = document.createElement('style'); s.id = 'gfx-css';
    s.textContent = '#gfx-panel{display:flex;flex-direction:column;gap:8px}#gd-menu{max-height:calc(100vh - 250px);max-height:calc(100dvh - 250px);overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;box-sizing:border-box}#gd-menu>*{flex:none}#gd-menu .gd-btn,#gd-menu select,#gd-menu #gd-skip{min-height:52px;height:auto}@media (max-width:760px){#gd-menu{max-height:calc(100vh - 350px);max-height:calc(100dvh - 350px)}}' +
      '#gfx-panel .gfx-row{display:flex;gap:8px}#gfx-panel .gfx-row>.gd-btn:first-child{flex:1;text-align:left}' +
      '#gfx-panel .gfx-opt{display:block;width:100%;text-align:left;min-height:56px}#gfx-panel .gfx-opt small{display:block;font-weight:600;font-size:12px;opacity:.75;white-space:normal;line-height:1.25;margin-top:2px}' +
      '#gfx-panel .gfx-opt.on{background:#2f6fe6;border-color:#2f6fe6;color:#fff}#gfx-panel .gfx-opt.on small{opacity:.9}' +
      '#gfx-panel .gd-btn{min-height:56px}#gfx-panel .gfx-live{font-size:13px;font-weight:700;opacity:.85;padding:2px 4px}' +
      '#gfx-panel #gfx-toggle small{display:block;font-weight:600;font-size:12px;opacity:.75;margin-top:2px;white-space:nowrap}#gfx-panel .gfx-low{min-width:64px;flex:none}#gfx-panel .gfx-sep{height:1px;background:#cdbb98;opacity:.6}';
    document.head.appendChild(s);
  }
  function build() {
    css();
    const d = document.createElement('div'); d.id = 'gfx-panel'; d.className = 'gd-pill';
    d.innerHTML = '<div class="gfx-row"><button type="button" class="gd-btn" id="gfx-toggle"></button><button type="button" class="gd-btn gfx-low" id="gfx-low" aria-label="Go back to Low graphics">Low</button></div><div id="gfx-body" style="display:none"></div>';
    d.addEventListener('click', e => e.stopPropagation());
    d.querySelector('#gfx-toggle').addEventListener('click', e => { e.stopPropagation(); M.open = !M.open; draw(true); });
    d.querySelector('#gfx-low').addEventListener('click', e => { e.stopPropagation(); choose('low'); });
    M.el = d; return d;
  }
  function draw(force) {
    const el = M.el; if (!el) return;
    const tg = el.querySelector('#gfx-toggle'); if (!tg) return;
    tg.innerHTML = 'Graphics<small>' + label() + ' \u00b7 ' + fpsText() + '</small>';
    const lw = el.querySelector('#gfx-low'); lw.style.display = (tier() === 'low' && M.mode === 'manual') ? 'none' : '';
    const body = el.querySelector('#gfx-body'); body.style.display = M.open ? 'block' : 'none';
    if (!M.open) return;
    const sig = [M.mode, tier(), ultraOk(), root.LI_POLISH && root.LI_POLISH.get ? JSON.stringify(root.LI_POLISH.get()) : ''].join('|');
    if (force || sig !== M.sig) {
      M.sig = sig; body.innerHTML = '';
      const mk = (id) => {
        const on = id === 'auto' ? M.mode === 'auto' : (M.mode === 'manual' && tier() === id);
        const b = document.createElement('button'); b.type = 'button'; b.className = 'gd-btn gfx-opt' + (on ? ' on' : ''); b.id = 'gfx-' + id; b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.innerHTML = TXT[id][0] + (on ? ' (chosen)' : '') + '<small>' + TXT[id][1] + '</small>'; b.addEventListener('click', e => { e.stopPropagation(); choose(id); }); return b;
      };
      const wrap = document.createElement('div'); wrap.style.cssText = 'display:flex;flex-direction:column;gap:8px';
      ['auto', 'low', 'high'].concat(ultraOk() ? ['ultra'] : []).forEach(id => wrap.appendChild(mk(id)));
      const live = document.createElement('div'); live.className = 'gfx-live'; live.id = 'gfx-live'; wrap.appendChild(live);
      const P = root.LI_POLISH;
      if (P && P.get) {
        const st = P.get(); const sep = document.createElement('div'); sep.className = 'gfx-sep'; wrap.appendChild(sep);
        const cb = document.createElement('button'); cb.type = 'button'; cb.id = 'gfx-cinema'; cb.className = 'gd-btn gfx-opt' + (st.cinema ? ' on' : ''); cb.setAttribute('aria-pressed', st.cinema ? 'true' : 'false');
        cb.innerHTML = 'Cinematic look: ' + (st.cinema ? 'On' : 'Off') + '<small>Warmer colours, less blur, thinner smoke. Free on most devices.</small>'; cb.addEventListener('click', e => { e.stopPropagation(); P.set({ cinema: !P.get().cinema }); draw(true); }); wrap.appendChild(cb);
        const kb = document.createElement('button'); kb.type = 'button'; kb.id = 'gfx-camera'; kb.className = 'gd-btn gfx-opt'; kb.disabled = !st.cinema; kb.style.opacity = st.cinema ? '' : '.5';
        kb.innerHTML = 'Camera: ' + (st.cam === 'low' ? 'Low' : 'Overview') + '<small>' + (st.cinema ? 'Tap to switch between the overview and a low, eye-level view.' : 'Turn on Cinematic look to use the low camera.') + '</small>'; kb.addEventListener('click', e => { e.stopPropagation(); P.set({ cam: P.get().cam === 'low' ? 'overview' : 'low' }); draw(true); }); wrap.appendChild(kb);
      }
      body.appendChild(wrap);
    }
    const lv = el.querySelector('#gfx-live');
    if (lv) lv.textContent = 'Now: ' + cap(tier()) + ' · ' + fpsText() + (M.ms ? ' · ' + M.ms.toFixed(0) + ' ms a frame' : '') + (M.mode === 'auto' ? ' · ' + (M.busyNow ? 'waiting (you are busy)' : 'Auto is watching') : '');
  }
  /* real frame times from requestAnimationFrame (the display's own interval; Auto compares it with the display's refresh, which it learns from the lowest stable interval seen) */
  function loop(ts) {
    root.requestAnimationFrame(loop);
    const t = ts / 1000; if (M.last) {
      const ms = (t - M.last) * 1000; M.buf.push(ms); if (M.buf.length > 120) M.buf.shift();
      if (A && M.mode === 'auto') A.sample(t, ms);
    }
    M.last = t;
    if (t - M.lastDecide > .25) {
      M.lastDecide = t;
      if (M.buf.length > 8) { const s = M.buf.slice().sort((a, b) => a - b); M.ms = s[(s.length - 1) >> 1]; M.p95 = s[Math.min(s.length - 1, Math.ceil(.95 * s.length) - 1)]; M.fps = 1000 / Math.max(1, M.buf.reduce((a, b) => a + b, 0) / M.buf.length); }
      M.busyNow = busy();
      if (A && M.mode === 'auto' && M.env) {
        const d = A.decide(t, { ultraOk: ultraOk(), upOk: upOk(), busy: M.busyNow });
        if (d.tier) { apply(d.tier, false); M.note = 'Auto moved to ' + cap(tier()) + ': ' + d.reason; }
      }
      if (t - M.lastDraw > .5 && document.body && document.body.classList.contains('gd-menuopen')) { M.lastDraw = t; draw(false); }
    }
  }
  const api = {
    on: true,
    panel: function () { return M.el || build(); },
    attach: function (env) {
      M.env = env; build();
      root.addEventListener('pointerdown', () => { M.down++; }, true);
      const up = () => { M.down = Math.max(0, M.down - 1); };
      root.addEventListener('pointerup', up, true); root.addEventListener('pointercancel', up, true);
      /* what to start on: an explicit &q= wins (manual); else the remembered choice; else Auto at High */
      const asked = Q.get('q'); let g = lsGet(KG);
      if (asked === 'low' || asked === 'high' || asked === 'ultra') g = asked;
      if (g !== 'auto' && g !== 'low' && g !== 'high' && g !== 'ultra') g = 'auto';
      if (g === 'ultra' && !ultraOk()) g = 'high';
      M.mode = g === 'auto' ? 'auto' : 'manual';
      const want = g === 'auto' ? 'high' : g;
      if (A) A.choose(now(), g);
      if (tier() !== want) apply(want, false); else draw(true);
      root.requestAnimationFrame(loop);
    },
    state: () => ({ mode: M.mode, tier: M.env ? tier() : null, fps: M.fps, ms: M.ms, p95: M.p95, busy: M.busyNow, open: M.open, ultraOk: M.env ? ultraOk() : false, stored: lsGet(KG), pageStored: lsGet('li.quality'), auto: A ? A.state() : null, note: M.note, err: M.err.slice() }),
    choose, busy,
    open: v => { M.open = v === undefined ? !M.open : !!v; draw(true); }
  };
  root.LI_GFXMENU = api;
})(typeof window !== 'undefined' ? window : globalThis);

/* polish.js: the Gift look polish (&polish=1, or the Cinematic look switch in the Menu with &gfx=1). Off by default; nothing here runs without the flag.
   It never edits the scene's own code: it reads the handles the page gives it at attach() and, once a frame, nudges the post uniforms and the smoke after the page has set them (pre), and the camera after the page's own applyCam (cam).
   Budget (the audit's rule): at most +4,000 triangles and +10 draw calls, no new real-time lights, no new full-screen pass. Steps so far: (1) no tilt-shift blur for low cameras.
   The pure rules are in LI_POLISH_CORE (tested in node, tests/polish-test.js). */
(function (root) {
  'use strict';
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- pure rules ---------- */
  const CORE = {
    /* (1) tilt-shift: the blur is a diorama effect for a high camera. At eye level it only smears: off below phi .30, fading in to a mild 35 percent by phi .55. */
    tiltBlurK: phi => lerp(0, .35, sstep(.30, .55, phi)),
    BAND: .22,
    /* (3) grade: warmer highlights, teal shadows, less yellow-green in the ground, a gentle S-curve, a little more saturation. uPol = (warm, green cut, saturation, 0); the shader does the same sums as grade() below. */
    GRADE: { warm: .5, greenCut: .055, sat: .06 },   /* about half of the first try; &polwarm= and &polgreen= tune them */
    grade: function (c, G) {
      G = G || CORE.GRADE; const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
      const lum = v => v[0] * .3 + v[1] * .59 + v[2] * .11;
      let l = lum(c); let o = c.map(v => l + (v - l) * (1 + G.sat)); l = lum(o); const k = sm(.1, .8, l), w = G.warm;
      o = [o[0] * (1 + (.06 * w - 0) * k), o[1] * ((1 + .02 * w) + ((1 + .01 * w) - (1 + .02 * w)) * k), o[2] * ((1 + .05 * w) + ((1 - .06 * w) - (1 + .05 * w)) * k)];
      o[1] *= 1 - G.greenCut * (1 - .4 * sm(.2, .9, l));
      return o.map(v => { v = clamp(v, 0, 1); return v + (v * v * (3 - 2 * v) - v) * .22 * w; });
    },
    /* (2) smoke: the page draws 40 big soft points that rise 9.5 m and drift 6 m sideways, a white blob near the camera. Keep 16 of the 40 (two in every five, spaced 2 and 3 apart, so the column stays evenly filled),
       size x .45, alpha x .7, and bend the plume away from the camera so it goes up the line of sight instead of across the picture. */
    SMOKE: { sizeK: .45, alphaK: .7, reach: 5.2, rise: 9.5, wobble: .3, near: 3 },
    /* (4) low eye-level camera: phi .20 to .32 (the page clamps below .2), fov 40, look-at height 1.2 m (clock pages only), distance at most 32 m. Applied after the page's own setView. */
    LOW: { phi: .26, phiMin: .2, phiMax: .32, fov: 40, ty: 1.2, distMax: 32 },
    lowView: function (v) { const L = CORE.LOW; return { phi: clamp(v.phi === undefined ? L.phi : (v.phi > L.phiMax ? L.phi : v.phi), L.phiMin, L.phiMax), dist: (v.dist === undefined || v.dist > L.distMax) ? 24 : v.dist }; },
    /* (6) HUD declutter: a stylesheet string injected only while the polish is on (gift_day.js is not edited). Cards a little see-through, the left stack and the hint quieter,
       and the destination chip ("The outer skerry, 58 m") moved to the free right edge above Bow view, so it can never sit on the barrel and stock cards (it used to float at 38 percent of the height). */
    UI_CSS: 'body.gd-clean #gd .gd-pill{background:rgba(251,246,236,.8)}body.gd-clean #gd-left{opacity:.9}body.gd-clean #gd-hint{font-size:16px;background:rgba(251,246,236,.72)}' +
      'body.gd-clean #gd-compass{top:auto;left:auto;right:10px;bottom:150px}@media (max-width:760px){body.gd-clean #gd-compass{bottom:262px;max-width:min(190px,48vw)}}',
    smokeKeep: i => (i % 5) === 0 || (i % 5) === 2,
    /* where point (phase a 0..1, random rr 0..1) goes: fire f, camera (cx, cz). Returns x, y, z. */
    smokePoint: function (a, rr, f, cx, cz) {
      const K = CORE.SMOKE; let dx = f.x - cx, dz = f.z - cz; const L = Math.hypot(dx, dz);
      if (L < K.near) { dx = 1; dz = 0; } else { dx /= L; dz /= L; }
      return { x: f.x + dx * a * K.reach + Math.sin(a * 5 + rr * 9) * K.wobble * a * 3 + (rr - .5) * .35, y: f.y + 1 + a * K.rise, z: f.z + dz * a * K.reach + Math.cos(a * 4 + rr * 7) * K.wobble * a * 3 + (rr - .4) * .2 * a };
    }
  };
  root.LI_POLISH_CORE = CORE;
  if (typeof location === 'undefined') return;   /* node: only the pure rules */

  const Q = new URLSearchParams(location.search);
  if (Q.get('polish') !== '1' && Q.get('gfx') !== '1') return;
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
  const GFX = Q.get('gfx') === '1';
  { const pw = parseFloat(Q.get('polwarm')), pg = parseFloat(Q.get('polgreen')); if (isFinite(pw)) CORE.GRADE.warm = clamp(pw, 0, 2); if (isFinite(pg)) CORE.GRADE.greenCut = clamp(pg, 0, .3); }   /* tune the grade from the URL, no rebuild */
  const EXTRAS = ['LI_POLISH_PROPS', 'LI_POLISH_ROBOTS', 'LI_POLISH_STORM'];   /* the polish2 files (props, robots, storm look): each is only loaded with &polish=1 and is handed the same handles */
  const S = { cinema: false, cam: 'overview', E: null, tiltWrote: null, tiltBase: 1, frames: 0, last: {} };
  /* the starting state: &polish=1 turns it on; with &gfx=1 the player's remembered switch wins */
  S.cinema = Q.get('polish') === '1';
  if (GFX) { const c = lsGet('li.cinema'); if (c === '1') S.cinema = true; else if (c === '0') S.cinema = false; }
  S.cam = Q.get('camlow') === '1' ? 'low' : 'overview';
  if (GFX && Q.get('camlow') === null) { const c = lsGet('li.camlow'); if (c === '1') S.cam = 'low'; }

  const api = {
    uiCss: function () {
      let el = document.getElementById('polish-ui'); const want = S.cinema;
      if (want && !el) { el = document.createElement('style'); el.id = 'polish-ui'; el.textContent = CORE.UI_CSS; document.head.appendChild(el); } else if (!want && el) el.remove();
    },
    attach: function (E) {
      S.E = E; this.uiCss();
      EXTRAS.forEach(n => { try { root[n] && root[n].attach && root[n].attach(E); } catch (e) { /* an extra never stops the polish */ } });   /* polish_props.js, polish_robots.js, polish_storm.js: only loaded with &polish=1 */
      /* the page's own view handle: after any setView (the opening's frameDock included) the low camera is applied on top */
      const li = E.li && E.li(); if (li && li.setView && !li.setView.__polish) { const orig = li.setView; const w = function (o) { const r = orig.apply(this, arguments); if (S.cinema && S.cam === 'low') api.lowApply(); return r; }; w.__polish = true; li.setView = w; }
      if (S.cinema && S.cam === 'low') api.lowApply();
    },
    lowApply: function () {
      const E = S.E; if (!E) return; const c = E.cam, v = CORE.lowView({ phi: c.phi, dist: c.dist });
      if (!S.prev) S.prev = { phi: c.phi, dist: c.dist, fov: E.CKON ? c.fov : E.camera.fov, ty: c.ty };
      c.phi = v.phi; c.dist = v.dist; if (E.CKON) { c.fov = CORE.LOW.fov; c.ty = CORE.LOW.ty; }
    },
    lowRestore: function () {
      const E = S.E; if (!E || !S.prev) return; const c = E.cam, p = S.prev; S.prev = null; c.phi = p.phi; c.dist = p.dist;
      if (E.CKON) { c.fov = p.fov; c.ty = p.ty || 0; } else if (Math.abs(E.camera.fov - p.fov) > 1e-3) { E.camera.fov = p.fov; E.camera.updateProjectionMatrix(); }
    },
    get: () => ({ cinema: S.cinema, cam: S.cam }),
    set: function (o) {
      const was = S.cinema && S.cam === 'low';
      if (o.cinema !== undefined) { S.cinema = !!o.cinema; if (GFX) lsSet('li.cinema', S.cinema ? '1' : '0'); }
      if (o.cam !== undefined) { S.cam = o.cam === 'low' ? 'low' : 'overview'; if (GFX) lsSet('li.camlow', S.cam === 'low' ? '1' : '0'); }
      this.uiCss();
      const now = S.cinema && S.cam === 'low';
      if (now && !was) this.lowApply(); else if (!now && was) this.lowRestore();
    },
    /* once a frame, after the page set uTilt/uBlur/uBand for this frame */
    pre: function () {
      const E = S.E; if (!E) return; const m = E.postMat(); if (!m) return; const u = m.uniforms; S.frames++;
      EXTRAS.forEach(n => { try { root[n] && root[n].tick && root[n].tick(S.cinema); } catch (e) { /* none */ } });
      if (!S.cinema) { EXTRAS.forEach(n => { try { root[n] && root[n].grade && root[n].grade(u, false); } catch (e) { /* none */ } }); if (u.uPol && u.uPol.value.w !== 0) u.uPol.value.set(0, 0, 0, 0); if (S.tiltWrote !== null) { u.uTilt.value = S.tiltBase; S.tiltWrote = null; } return; }
      const phi = E.cur.phi, k = CORE.tiltBlurK(phi);
      const cur = u.uTilt.value, base = (cur === S.tiltWrote) ? S.tiltBase : cur; S.tiltBase = base; S.tiltWrote = base * (k > 0 ? 1 : 0); u.uTilt.value = S.tiltWrote;
      u.uBlur.value *= k; u.uBand.value = CORE.BAND;
      S.last = { phi, k, tilt: u.uTilt.value, blur: u.uBlur.value, band: u.uBand.value };
      if (u.uPol) u.uPol.value.set(CORE.GRADE.warm, CORE.GRADE.greenCut, CORE.GRADE.sat, 1);
      EXTRAS.forEach(n => { try { root[n] && root[n].grade && root[n].grade(u, true); } catch (e) { /* none */ } });   /* the storm look darkens the grade after the base grade is set */
      this.smoke();
    },
    /* (2) the page's animate() has just written the smoke arrays for this frame; reshape them (they are rewritten whole every frame, so this never accumulates) */
    smoke: function () {
      const E = S.E, sm = E.smoke(), f = E.W && E.W.camp && E.W.camp.fire; if (!sm || !f) return;
      const u = sm.userData, N = u.N, pa = sm.geometry.attributes.position.array, aa = sm.geometry.attributes.aS.array, K = CORE.SMOKE, cp = E.camera.position;
      let shown = 0;
      for (let i = 0; i < N; i++) {
        if (!CORE.smokeKeep(i)) { aa[i * 3 + 1] = 0; continue; }
        const p = CORE.smokePoint(u.ph[i], u.rr[i], f, cp.x, cp.z); pa[i * 3] = p.x; pa[i * 3 + 1] = p.y; pa[i * 3 + 2] = p.z;
        aa[i * 3] *= K.sizeK; aa[i * 3 + 1] *= K.alphaK; shown++;
      }
      sm.geometry.attributes.position.needsUpdate = true; sm.geometry.attributes.aS.needsUpdate = true; S.smokeShown = shown;
    },
    /* every frame after applyCam: the lens of the low camera (a clock page eases cam.fov itself; elsewhere the lens is set here) */
    cam: function (dt) {
      const E = S.E; if (!E || !S.cinema || S.cam !== 'low' || E.CKON) return;
      if (Math.abs(E.camera.fov - CORE.LOW.fov) > 1e-3) { if (S.prev && S.prev.fov === undefined) S.prev.fov = E.camera.fov; E.camera.fov = CORE.LOW.fov; E.camera.updateProjectionMatrix(); }
    },
    uni: () => { const m = S.E && S.E.postMat(); if (!m) return null; const u = m.uniforms, o = {}; ['uTilt', 'uBlur', 'uBand', 'uExp'].forEach(k => { o[k] = u[k].value; }); o.uPol = u.uPol ? u.uPol.value.toArray() : null; return o; },
    smokeInfo: () => { const sm = S.E && S.E.smoke(); const f = S.E && S.E.W && S.E.W.camp && S.E.W.camp.fire; if (!sm || !f) return null; const pa = sm.geometry.attributes.position.array, aa = sm.geometry.attributes.aS.array, N = sm.userData.N, cp = S.E.camera.position; let vis = 0, ms = 0, ma = 0, sx = 0, sz = 0; for (let i = 0; i < N; i++) { if (!(aa[i * 3 + 1] > 0)) continue; vis++; ms = Math.max(ms, aa[i * 3]); ma = Math.max(ma, aa[i * 3 + 1]); sx += pa[i * 3] - f.x; sz += pa[i * 3 + 2] - f.z; } let dx = f.x - cp.x, dz = f.z - cp.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L; const M = Math.hypot(sx, sz) || 1; return { N, visible: vis, maxSize: ms, maxAlpha: ma, awayDot: (sx * dx + sz * dz) / M, camDist: L }; },
    state: () => ({ cinema: S.cinema, cam: S.cam, fov: S.E ? S.E.camera.fov : null, view: S.E ? { phi: S.E.cam.phi, dist: S.E.cam.dist, ty: S.E.cam.ty } : null, grade: CORE.GRADE, frames: S.frames, last: S.last, stored: lsGet('li.cinema') })
  };
  root.LI_POLISH = api;
})(typeof window !== 'undefined' ? window : globalThis);

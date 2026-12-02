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
    BAND: .22
  };
  root.LI_POLISH_CORE = CORE;
  if (typeof location === 'undefined') return;   /* node: only the pure rules */

  const Q = new URLSearchParams(location.search);
  if (Q.get('polish') !== '1' && Q.get('gfx') !== '1') return;
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
  const GFX = Q.get('gfx') === '1';
  const S = { cinema: false, cam: 'overview', E: null, tiltWrote: null, tiltBase: 1, frames: 0, last: {} };
  /* the starting state: &polish=1 turns it on; with &gfx=1 the player's remembered switch wins */
  S.cinema = Q.get('polish') === '1';
  if (GFX) { const c = lsGet('li.cinema'); if (c === '1') S.cinema = true; else if (c === '0') S.cinema = false; }

  const api = {
    attach: function (E) { S.E = E; },
    get: () => ({ cinema: S.cinema, cam: S.cam }),
    set: function (o) {
      if (o.cinema !== undefined) { S.cinema = !!o.cinema; if (GFX) lsSet('li.cinema', S.cinema ? '1' : '0'); }
    },
    /* once a frame, after the page set uTilt/uBlur/uBand for this frame */
    pre: function () {
      const E = S.E; if (!E) return; const m = E.postMat(); if (!m) return; const u = m.uniforms; S.frames++;
      if (!S.cinema) { if (S.tiltWrote !== null) { u.uTilt.value = S.tiltBase; S.tiltWrote = null; } return; }
      const phi = E.cur.phi, k = CORE.tiltBlurK(phi);
      const cur = u.uTilt.value, base = (cur === S.tiltWrote) ? S.tiltBase : cur; S.tiltBase = base; S.tiltWrote = base * (k > 0 ? 1 : 0); u.uTilt.value = S.tiltWrote;
      u.uBlur.value *= k; u.uBand.value = CORE.BAND;
      S.last = { phi, k, tilt: u.uTilt.value, blur: u.uBlur.value, band: u.uBand.value };
    },
    cam: function (dt) { /* the camera mode arrives with step 4 */ },
    uni: () => { const m = S.E && S.E.postMat(); if (!m) return null; const u = m.uniforms, o = {}; ['uTilt', 'uBlur', 'uBand', 'uExp'].forEach(k => { o[k] = u[k].value; }); return o; },
    state: () => ({ cinema: S.cinema, cam: S.cam, frames: S.frames, last: S.last, stored: lsGet('li.cinema') })
  };
  root.LI_POLISH = api;
})(typeof window !== 'undefined' ? window : globalThis);

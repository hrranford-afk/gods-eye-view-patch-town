/* DEVELOPER START for a preview flag (The Gift): shared by the first real road (&road=1, road_lay.js) and the first garden plot (&garden=1, garden_plot.js); also the workbench (&bench=1) and the stone bin (&store=1, store_build.js).
   Owner's rule, 6 December: a preview flag is DEVELOPER MODE; it must never make him play other parts of the game first.
   Loaded only by those flags' loader lines in islands_look.html; with no flag this file is never fetched.
   mendCrew(sim): direct and repeatable. Whatever the saved game or the quality setting says, any robot marked faulty, switched off or never started (in the day's state or on the page) is set working, every frame it is asked.
   No part is used and none is asked for, no fitting card is shown, and the first-day hint ("Open the spares crate") is hidden.
   (gift_day.js PREVIEW_FRESH: with these flags the day is always a fresh one and the player's saved game is neither read nor written.)
   Skipped with &roadcrew=asfound (the tests that prove a broken robot is refused use that). */
(function (root) {
'use strict';
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const AS_FOUND = /[?&]roadcrew=asfound(&|$)/.test(root.location ? root.location.search : '');
const D = { hintOff: false, mended: 0, errs: [] };
/* the first-day hint ("Tap the spares crate on the dock") would send the player hunting for a part the preview does not need: it is hidden from the first moment the page is read, before anything is drawn */
function hideHint() { if (D.hintOff || AS_FOUND) return; D.hintOff = true; const st = document.createElement('style'); st.textContent = '#gd-hint{display:none!important}'; document.documentElement.appendChild(st); }
try { hideHint(); } catch (e) { /* tried again at the first frame */ }
function mendCrew(sim) {
  if (AS_FOUND || !sim || !sim.robots || !root.__giftUi || !root.__gift || !root.__gift.startFit) return false;
  try { hideHint(); } catch (e) { /* no page yet */ }
  try { const st = root.__giftUi.state(); if (!st) return false; const n = Math.max((st.fault || []).length, sim.robots.length); let did = false;
    for (let i = 0; i < n; i++) { const q = sim.robots[i], bad = (st.fault && st.fault[i]) || (q && (q.fault || q.off)) || (q && !(st.robots || [])[i]); if (!bad) continue; did = true;   /* faulty, or never started (held in its bay), or switched off: all count */
      if (st.fault) st.fault[i] = null; st.robots = st.robots || []; while (st.robots.length <= i) st.robots.push(false); st.robots[i] = true;
      st.jobs = st.jobs || []; while (st.jobs.length <= i) st.jobs.push(null); if (!st.jobs[i]) st.jobs[i] = 'rope';
      st.fixed = st.fixed || []; st.fixed[i] = { what: 'Ready for the preview', why: 'Developer preview: the crew starts working.', used: 'no part' };
      if (q) { q.fault = null; q.off = false; if (!(q.charge > .5)) q.charge = .95; if (q.state !== 'bay' && q.timer === undefined) q.timer = .4; } }
    if (did) D.mended++;
    if (did && root.__giftUi.closeCard) { try { root.__giftUi.closeCard(); } catch (e) { /* no card */ } }
    return did;
  } catch (e) { if (D.errs.length < 10) D.errs.push('mend ' + (e && e.message || e)); return false; }
}
root.LI_DEVSTART = { mendCrew, asFound: AS_FOUND, info: () => ({ hintOff: D.hintOff, mended: D.mended, errs: D.errs.slice() }) };
})(typeof window !== 'undefined' ? window : globalThis);

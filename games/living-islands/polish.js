/* polish.js: the Gift look polish (&polish=1, or the Cinematic look switch in the Menu with &gfx=1). Off by default; nothing here runs without the flag.
   Steps are added one commit at a time (GRAPHICS_POLISH.md). */
(function (root) {
  'use strict';
  const Q = new URLSearchParams(location.search);
  if (Q.get('polish') !== '1' && Q.get('gfx') !== '1') return;
  root.LI_POLISH = { attach: function () { /* nothing to polish yet */ } };
})(typeof window !== 'undefined' ? window : globalThis);

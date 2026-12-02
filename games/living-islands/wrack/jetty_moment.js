// THE JETTY MOMENT for The Gift, level 1 story "what the storm left" (part 3).
// The shed is gone, but its bones are in your jetty: when a plank from the boathouse is fitted to the jetty and its
// nail-hole pattern matches the pattern the socket carries, the story event a1_jetty_bones is named, once.
// Uses part 1 (the haul data) and part 2 (the ledger, given as an argument). Pure: no files, no network, no clock.
(function () {
  'use strict';
  const H = (typeof module !== 'undefined') ? require('./story_haul.js') : window.Wrack.haul;
  const fail = (m) => { throw new Error(m); };
  const isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);

  function needLedger(ledger) {
    if (!ledger || ['item', 'getMeta', 'setMeta', 'pockets'].some((f) => typeof ledger[f] !== 'function')) fail('onInstall: a wrack ledger is required');
  }
  // the story events already named, kept in the ledger meta so they survive save and restore
  function fired(ledger) {
    const story = ledger.getMeta().story;
    if (story === undefined) return [];
    if (!isObj(story) || !Array.isArray(story.fired) || story.fired.some((e) => typeof e !== 'string')) fail('meta.story is damaged');
    return story.fired.slice();
  }
  function hasFired(ledger) { needLedger(ledger); return fired(ledger).indexOf(H.JETTY_EVENT) >= 0; }

  // can what the player carries pay for the jetty (4 planks, 2 rope)?
  function canRepair(ledger) { needLedger(ledger); return H.canBuild(H.stockOf(ledger.pockets()), 'jetty'); }

  // Call it right after the piece was used (the ledger holds it in 'used'). Returns the event id the first time, else null.
  function onInstall(ledger, itemId, socket) {
    needLedger(ledger);
    if (typeof itemId !== 'string') fail('onInstall: item id must be a string');
    if (!isObj(socket) || typeof socket.build !== 'string' || H.RECIPES[socket.build] === undefined) fail('onInstall: socket must name a known build');
    if (socket.nailPattern !== null && !(typeof socket.nailPattern === 'string' && H.PATTERN_RE.test(socket.nailPattern))) fail('onInstall: socket nailPattern must be null or a pattern id');
    const it = ledger.item(itemId);
    if (!it) fail('onInstall: unknown item ' + itemId);
    if (it.place !== 'used') fail('onInstall: ' + itemId + ' is in ' + it.place + ', it must be used first');
    const meta = ledger.getMeta();
    const done = fired(ledger);
    if (socket.build !== 'jetty') return null;
    if (done.indexOf(H.JETTY_EVENT) >= 0) return null;
    if (it.kind !== 'plank' || it.source !== 'boathouse' || it.nailPattern === null || it.nailPattern !== socket.nailPattern) return null;
    meta.story = Object.assign({}, meta.story, { fired: done.concat([H.JETTY_EVENT]), jettyBones: { item: itemId, pattern: socket.nailPattern } });
    ledger.setMeta(meta);
    return H.JETTY_EVENT;
  }

  const api = { onInstall, hasFired, canRepair, EVENT_ID: H.JETTY_EVENT };
  if (typeof module !== 'undefined') module.exports = api; else { window.Wrack = window.Wrack || {}; window.Wrack.jetty = api; }
})();

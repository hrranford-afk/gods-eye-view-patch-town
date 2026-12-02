/* Turns a VALID build card into one small picture ask for ChatGPT (one picture per message).
   cardToAsk(card) -> plain text. Pure JavaScript. The card must pass buildcard.validateCard first. */
(function () {
  const B = (typeof module !== 'undefined') ? require('./buildcard.js') : window.LI_BUILDCARD;
  const say = (p) => p.replace(/_/g, ' ');
  function cardToAsk(card) {
    const r = B.validateCard(card);
    if (!r.ok) throw new Error('card is not valid: ' + r.errors[0]);
    const parts = card.parts.map((p) => p.count + ' ' + say(p.part)).join(', ');
    const stages = card.stages.map((s, i) => (i + 1) + '. ' + s.name).join('; ');
    const fit = card.tools.map((t) => B.TOOLS[t].name.toLowerCase()).join(', ');
    return [
      'ASK (file name: ' + card.image + ')',
      'One painted picture, about 1920 px wide, no text, letters or logos anywhere, in the style of the earlier opening frames: the "' + card.name + '" on the island, finished, in warm light, with a worn robot nearby using its ' + fit + '.',
      'Made only from: ' + parts + '. Show those parts clearly (weathered, salvaged look).',
      'Clue to show by colour and marks only, never writing: ' + card.clue.colour + '; ' + card.clue.mark + '.',
      'It should read at a glance on a tablet: simple shapes, about ' + card.size.footprint_m[0] + ' by ' + card.size.footprint_m[1] + ' metres on the ground.',
      (card.recipes && card.recipes.length ? 'Show the workshop rack at the edge of the picture, where raw finds are turned into the parts (nothing appears from nowhere).' : 'No workshop work: every part is gathered or arrives by tender boat.'),
      'Also show a small inset strip of its build stages in order: ' + stages + '.',
      'Nobody in danger; any drop or shaft has a visible railing. Calm normal sea. Reply with the picture, then one line saying what you changed from the earlier frames.'
    ].join('\n');
  }
  const api = { cardToAsk };
  if (typeof module !== 'undefined') module.exports = api; else { window.LI_CARDASK = api; }
})();

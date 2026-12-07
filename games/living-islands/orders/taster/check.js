#!/usr/bin/env node
/* Taster self-check. Run from games/living-islands:  node orders/taster/check.js   PASS or NOT YET with the first thing that is wrong. */
const fs = require('fs'), path = require('path'), D = __dirname;
function why() {
  const f = path.join(D, 'taster.html'); if (!fs.existsSync(f)) return 'no orders/taster/taster.html yet';
  const h = fs.readFileSync(f, 'utf8');
  if (/<script[^>]+src=/i.test(h)) return 'no outside scripts: remove the <script src=...>';
  if (/https?:\/\/(?!hrranford-afk\.github\.io)/i.test(h)) return 'no outside addresses in the page (only relative links)';
  if (!/name=["']viewport["']/i.test(h)) return 'add <meta name="viewport" content="width=device-width, initial-scale=1"> so it fits the iPad';
  const need = ['road-c/islands_look.html', 'jetty-6dec/islands_look.html', 'garden-6dec/islands_look.html', 'wings-b/islands_look.html', 'bench-7dec/islands_look.html'];
  for (const n of need) if (!h.includes('../' + n)) return 'missing the link ../' + n;
  const at = need.map(n => h.indexOf('../' + n)); for (let i = 1; i < at.length; i++) if (at[i] < at[i - 1]) return 'the cards are not oldest to newest: ' + need[i] + ' comes before ' + need[i - 1];
  const imgs = [...h.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)].map(m => m[1]).filter(s => s !== 'intro.jpg');
  if (imgs.length < 5) return 'each of the 5 cards needs one picture (found ' + imgs.length + ', not counting intro.jpg)';
  for (const s of imgs) { if (/^(https?:|data:)/.test(s)) return 'pictures must be files next to the page, not ' + s.slice(0, 40); if (!fs.existsSync(path.join(D, s))) return 'the picture ' + s + ' is not in orders/taster/ (copy it there)'; if (fs.statSync(path.join(D, s)).size > 600000) return s + ' is over 600 KB: make it a smaller jpg'; }
  for (const m of h.matchAll(/<img(?![^>]*\balt=["'][^"']{3,})[^>]*>/gi)) return 'every picture needs alt text that says what it shows: ' + m[0].slice(0, 60);
  const words = h.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length; if (words > 400) return 'too many words (' + words + '): keep it under 400, short sentences';
  const n = path.join(D, 'NOTES.md'); if (!fs.existsSync(n)) return 'write orders/taster/NOTES.md: which picture for each card, and why';
  if ((fs.readFileSync(n, 'utf8').match(/why|because/gi) || []).length < 5) return 'NOTES.md must say WHY for each of the 5 pictures';
  return null;
}
const w = why(); console.log('TASTER: ' + (w ? 'NOT YET\n          ' + w : 'PASS'));

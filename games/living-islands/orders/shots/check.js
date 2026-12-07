/* Checks the pictures the town took. Run from games/living-islands:  node orders/shots/check.js */
const fs = require('fs'), path = require('path'), OUT = path.join(__dirname, 'out');
function png(f) { const b = fs.readFileSync(f); if (b.toString('ascii', 1, 4) !== 'PNG') return null; return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), size: b.length }; }
function why() {
  if (!fs.existsSync(OUT)) return 'no pictures yet: run shot_playwright.js (best) or shot_safari.sh';
  const files = fs.readdirSync(OUT).filter(f => f.endsWith('.png')); if (files.length < 3) return 'need at least 3 pictures, found ' + files.length;
  for (const f of files) { const p = png(path.join(OUT, f)); if (!p) return f + ' is not a PNG'; if (p.w < 600 || p.h < 600) return f + ' is too small: ' + p.w + 'x' + p.h; if (p.size < 150000) return f + ' is only ' + p.size + ' bytes: it is probably blank or black (screen recording not allowed?)'; }
  const sizes = files.map(f => fs.statSync(path.join(OUT, f)).size); if (new Set(sizes).size < 2) return 'all pictures are the same size: they are probably the same frame';
  if (!fs.existsSync(path.join(__dirname, 'NOTES.md'))) return 'write orders/shots/NOTES.md: which script worked, on which machine, and what the eyes model says about the last picture';
  return null;
}
const w = why(); console.log('SHOTS: ' + (w ? 'NOT YET\n          ' + w : 'PASS'));

#!/usr/bin/env node
/* audit_flags.js: prints every URL flag the Gift page reads, with file:line.
   Read-only. Run: node games/living-islands/audit_flags.js
   Part 1: the loader (which flag makes islands_look.html fetch which script).
   Part 2: every flag name read anywhere in the page and the top-level scripts.
   Part 3: top-level *.js files and folders the page never loads. */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
const PAGE = 'islands_look.html';
const top = fs.readdirSync(DIR).filter(f => /\.js$/.test(f) && f !== 'audit_flags.js').sort();
const files = [PAGE].concat(top);
const pageSrc = fs.readFileSync(path.join(DIR, PAGE), 'utf8').split('\n');

console.log('== PART 1: LOADER (' + PAGE + ') ==');
const loaded = new Set();
pageSrc.forEach((ln, i) => {
  if (!/<script/.test(ln) || !/src=/.test(ln)) return;
  const srcs = [];
  ln.replace(/src="([^"]+)"/g, (m, s) => { if (!/^https?:|^\/\//.test(s)) srcs.push(s); return m; });
  const dyn = ln.match(/src="'\+[^']*'([^"]*)"/g);
  if (!srcs.length) return;
  srcs.forEach(s => loaded.add(s));
  const conds = [];
  ln.replace(/(!?)\/\[\?&\]([^/]+)\/\.test/g, (m, neg, c) => { conds.push((neg ? 'NOT ' : '') + c); return m; });
  console.log(PAGE + ':' + (i + 1) + '  ' + (conds.length ? 'IF ' + conds.join(' , ') : 'ALWAYS') + '  ->  ' + srcs.join(' '));
});

console.log('\n== PART 2: EVERY FLAG READ ==');
const flags = {};
function add(name, f, n) { (flags[name] = flags[name] || []).push(f + ':' + n); }
for (const f of files) {
  const lines = fs.readFileSync(path.join(DIR, f), 'utf8').split('\n');
  lines.forEach((ln, i) => {
    let m;
    const re1 = /(?:Q0|Q|q|u|sp|params|P|usp|qs)\.(?:get|has)\(\s*['"]([A-Za-z0-9_]+)['"]/g;
    while ((m = re1.exec(ln))) add(m[1], f, i + 1);
    const re2 = /\[\?&\]\(?([A-Za-z0-9_|]+)\)?=/g;
    while ((m = re2.exec(ln))) m[1].split('|').forEach(k => add(k, f, i + 1));
  });
}
Object.keys(flags).sort().forEach(k => {
  const u = Array.from(new Set(flags[k]));
  console.log(k.padEnd(12) + u.slice(0, 6).join(' ') + (u.length > 6 ? ' (+' + (u.length - 6) + ' more)' : ''));
});
console.log(Object.keys(flags).length + ' flag names');

console.log('\n== PART 3: NEVER LOADED BY ' + PAGE + ' ==');
const lset = new Set(Array.from(loaded).map(s => s.split('/')[0]));
console.log('top-level js: ' + top.filter(f => !loaded.has(f)).join(' '));
const dirs = fs.readdirSync(DIR).filter(f => fs.statSync(path.join(DIR, f)).isDirectory()).sort();
console.log('folders: ' + dirs.filter(d => !lset.has(d)).join(' '));

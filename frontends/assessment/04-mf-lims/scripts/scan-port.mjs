import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const srcRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');

function walk(dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === 'pages-src') continue;
      walk(p, acc);
    } else if (/\.(tsx?|jsx?)$/.test(ent.name)) acc.push(p);
  }
  return acc;
}

const counts = { next: 0, router: 0, badNav: 0, dupImport: 0 };
for (const f of walk(srcRoot)) {
  const c = fs.readFileSync(f, 'utf8');
  const rel = path.relative(srcRoot, f);
  if (/from\s+["']next\//.test(c)) {
    counts.next += 1;
    console.log('NEXT', rel);
  }
  if (/\brouter\.(push|replace|back)\b/.test(c) || /const\s+router\s*=/.test(c) || /,\s*router\s*\]/.test(c) || /\[\s*router\s*\]/.test(c)) {
    counts.router += 1;
    console.log('ROUTER', rel);
  }
  if (/navigate\([A-Za-z0-9_.]+\(\s*,/.test(c)) {
    counts.badNav += 1;
    console.log('BADNAV', rel);
  }
  if ((c.match(/from\s+["']react-router-dom["']/g) || []).length > 1) {
    counts.dupImport += 1;
    console.log('DUP', rel);
  }
}
console.log(counts);

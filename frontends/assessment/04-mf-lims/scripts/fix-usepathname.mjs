import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const srcRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');

function walk(dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, acc);
    else if (/\.(tsx?|jsx?)$/.test(ent.name)) acc.push(p);
  }
  return acc;
}

for (const f of walk(srcRoot)) {
  let c = fs.readFileSync(f, 'utf8');
  const o = c;
  // remove bare usePathname imports; ensure useLocation present if needed
  if (/\busePathname\b/.test(c) || /\buseLocation\(\)\.pathname\b/.test(c)) {
    c = c.replace(/\busePathname\(\)/g, 'useLocation().pathname');
    c = c.replace(/import\s*\{([^}]*)\}\s*from\s*["']react-router-dom["'];?/g, (m, inner) => {
      let parts = inner
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .filter((p) => p !== 'usePathname');
      if (/\buseLocation\(\)\.pathname\b/.test(c) || /\buseLocation\b/.test(c)) {
        if (!parts.includes('useLocation')) parts.push('useLocation');
      }
      if (parts.length === 0) return '';
      return `import { ${[...new Set(parts)].join(', ')} } from "react-router-dom";`;
    });
    // collapse duplicate react-router-dom import lines
    const lines = c.split(/\r?\n/);
    const rr = [];
    const rest = [];
    for (const line of lines) {
      const m = line.match(/^import\s*\{([^}]*)\}\s*from\s*["']react-router-dom["'];?\s*$/);
      if (m) rr.push(...m[1].split(',').map((s) => s.trim()).filter(Boolean));
      else rest.push(line);
    }
    if (rr.length) {
      const uniq = [...new Set(rr)];
      c = `import { ${uniq.join(', ')} } from "react-router-dom";\n` + rest.join('\n');
    }
  }
  if (c !== o) {
    fs.writeFileSync(f, c, 'utf8');
    console.log(path.relative(srcRoot, f));
  }
}
console.log('done');

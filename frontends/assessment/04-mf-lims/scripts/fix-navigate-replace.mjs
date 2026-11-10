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

for (const f of walk(srcRoot)) {
  let c = fs.readFileSync(f, 'utf8');
  const o = c;
  // broken: navigate(foo(, { replace: true }))
  c = c.replace(
    /navigate\(([A-Za-z0-9_$.]+)\(\s*,\s*\{\s*replace:\s*true\s*\}\s*\)\)/g,
    'navigate($1(), { replace: true })',
  );
  // broken deps [..., router]
  c = c.replace(/\[([^\]]*),\s*router\s*\]/g, '[$1, navigate]');
  c = c.replace(/\[\s*router\s*,/g, '[navigate,');
  // duplicate useLocation imports
  c = c.replace(
    /import\s*\{([^}]*)\}\s*from\s*["']react-router-dom["'];\s*import\s*\{([^}]*)\}\s*from\s*["']react-router-dom["'];/g,
    (_m, a, b) => {
      const parts = [...a.split(','), ...b.split(',')].map((s) => s.trim()).filter(Boolean);
      return `import { ${[...new Set(parts)].join(', ')} } from "react-router-dom";`;
    },
  );
  if (c !== o) {
    fs.writeFileSync(f, c, 'utf8');
    console.log(path.relative(srcRoot, f));
  }
}
console.log('done');

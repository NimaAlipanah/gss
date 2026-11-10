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

for (const file of walk(srcRoot)) {
  let code = fs.readFileSync(file, 'utf8');
  const orig = code;

  // default Link import → named
  code = code.replace(
    /import\s+Link\s+from\s+["']react-router-dom["'];?/g,
    'import { Link } from "react-router-dom";',
  );

  // merge duplicate react-router-dom imports later by leaving as-is (bundler ok)

  // broken replace transform: navigate(getHomePath(, { replace: true })
  code = code.replace(
    /navigate\(([^,\n]+)\(\s*,\s*\{\s*replace:\s*true\s*\}\s*\)/g,
    'navigate($1(), { replace: true })',
  );
  code = code.replace(
    /navigate\(([^,\n()]+)\(\s*,\s*\{\s*replace:\s*true\s*\}\s*\)/g,
    'navigate($1(), { replace: true })',
  );

  // navigate(foo(, { replace
  code = code.replace(/navigate\(([A-Za-z0-9_.]+)\(\s*,/g, 'navigate($1(),');

  // leftover router refs
  code = code.replace(/\brouter\b/g, 'navigate');

  // Link href leftover
  code = code.replace(/<Link([^>]*?)\shref=/g, '<Link$1 to=');

  // remove next leftovers
  code = code.replace(/from\s+["']next\/[^"']+["']/g, 'from "react-router-dom"');

  if (code !== orig) {
    fs.writeFileSync(file, code, 'utf8');
    console.log('fixed', path.relative(srcRoot, file));
  }
}
console.log('done');

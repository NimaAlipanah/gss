#!/usr/bin/env node
// gss-general-knowledge: append a durable lesson to references/platform-knowledge-base.md
// Zero external dependencies. Node ESM.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const DOMAINS = ['ORCHESTRATOR', 'DATA-IAM', 'WORKFLOW', 'BACKEND', 'FRONTEND', 'QA'];
const ATTRIBUTIONS = ['ORCHESTRATOR_DEFECT', 'SUBAGENT_DEFECT'];

const HELP = `record-lesson.mjs - append a GSS platform lesson to references/platform-knowledge-base.md

Usage:
  node record-lesson.mjs --id <ID> --domain <DOMAIN> --attribution <ATTRIBUTION> \
    --anti-pattern <TEXT> --rule <TEXT> --check <TEXT>

Flags:
  --id             Lesson ID, e.g. ORCH-001. Must be unique in the knowledge base.
  --domain         One of: ${DOMAINS.join(', ')}
  --attribution    One of: ${ATTRIBUTIONS.join(', ')}
  --anti-pattern   What the failed attempt did (1-3 lines).
  --rule           The mandatory rule that produces the correct behavior (1-3 lines).
  --check          Concrete verification (command, test, grep, or gate) (1-3 lines).
  --kb             Path to the knowledge base file (default: <skill>/references/platform-knowledge-base.md)
  --help           Show this help.

Behavior:
  - Validates all inputs; refuses on error without touching the file.
  - Rejects duplicate --id (already present in the knowledge base).
  - Appends the formatted entry under the matching "## [DOMAIN]" heading.
`;

function fail(msg) {
  console.error(`ERROR: ${msg}`);
  process.exit(1);
}

function parseArgs(argv) {
  const flags = { help: false };
  const known = ['id', 'domain', 'attribution', 'anti-pattern', 'rule', 'check', 'kb'];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') {
      flags.help = true;
      continue;
    }
    if (!a.startsWith('--')) fail(`Unexpected argument: ${a} (use --help)`);
    const key = a.slice(2);
    if (!known.includes(key)) fail(`Unknown flag: --${key} (use --help)`);
    const val = argv[i + 1];
    if (val === undefined || val.startsWith('--')) fail(`Flag --${key} requires a value`);
    if (flags[key] !== undefined) fail(`Flag --${key} given more than once`);
    flags[key] = val;
    i++;
  }
  return flags;
}

function validate(flags) {
  const required = ['id', 'domain', 'attribution', 'anti-pattern', 'rule', 'check'];
  for (const k of required) {
    if (!flags[k] || !flags[k].trim()) fail(`Missing required flag: --${k}`);
  }
  const id = flags.id.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id)) {
    fail(`--id must match [A-Za-z0-9][A-Za-z0-9._-]* (got: ${id})`);
  }
  const domain = flags.domain.trim().toUpperCase();
  if (!DOMAINS.includes(domain)) fail(`--domain must be one of: ${DOMAINS.join(', ')} (got: ${flags.domain})`);
  flags.domain = domain;
  const attribution = flags.attribution.trim().toUpperCase();
  if (!ATTRIBUTIONS.includes(attribution)) {
    fail(`--attribution must be one of: ${ATTRIBUTIONS.join(', ')} (got: ${flags.attribution})`);
  }
  flags.attribution = attribution;
  flags.id = id;
  for (const k of ['anti-pattern', 'rule', 'check']) {
    const lines = flags[k].split('\n').filter((l) => l.trim().length > 0);
    if (lines.length > 3) fail(`--${k} must be 1-3 lines (got ${lines.length})`);
    flags[k] = lines.map((l) => l.trim()).join(' ');
  }
  if (flags.kb) flags.kb = flags.kb.trim();
}

async function main() {
  const flags = parseArgs(process.argv.slice(2));
  if (flags.help) {
    console.log(HELP);
    return;
  }
  validate(flags);

  const skillRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const kbPath = flags.kb
    ? path.resolve(flags.kb)
    : path.join(skillRoot, 'references', 'platform-knowledge-base.md');

  let kb;
  try {
    kb = (await readFile(kbPath, 'utf8')).replace(/\r\n/g, '\n');
  } catch {
    fail(`Knowledge base not found: ${kbPath}`);
  }

  const heading = `## [${flags.domain}]`;
  const headingRe = new RegExp(`^## \\[${flags.domain.replace(/[.*+?^${}()|[\]\\]/g, '\\\\$&')}\\]$`, 'm');
  if (!headingRe.test(kb)) fail(`Knowledge base has no "${heading}" section: ${kbPath}`);

  if (kb.includes(`**${flags.id}:**`)) {
    fail(`Duplicate lesson ID: ${flags.id} already exists in ${kbPath}. Choose a new --id (IDs must be unique).`);
  }

  const lines = kb.split('\n');
  const headingIdx = lines.lastIndexOf(heading);
  let insertAt = lines.length;
  for (let i = headingIdx + 1; i < lines.length; i++) {
    if (/^## \[/.test(lines[i])) {
      insertAt = i;
      break;
    }
  }

  const entry = [
    `- **${flags.id}:** [${flags.attribution}]`,
    `  Anti-Pattern: ${flags['anti-pattern']}`,
    `  Rule: ${flags.rule}`,
    `  Check: ${flags.check}`,
  ];

  const block = [...entry];
  if (insertAt < lines.length && lines[insertAt].trim() !== '') block.push('');
  lines.splice(insertAt, 0, ...block);

  await writeFile(kbPath, lines.join('\n'), 'utf8');
  console.log(`OK: recorded lesson ${flags.id} under [${flags.domain}] in ${kbPath}`);
}

main().catch((e) => fail(e && e.message ? e.message : String(e)));

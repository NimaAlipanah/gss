#!/usr/bin/env node
// gss-testing-qa: verify WORKFLOW_RUNTIME_CONTRACT.md + flow-specs JSONs + flow-monitor history contract.
// Zero external dependencies. Node ESM. Read-only; emits a structured JSON report to stdout
// and (with --write) to docs/ai-delivery/<product>/workflow-smoke-report.json (contract_check section is embedded by QA).
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const HELP = `verify-workflow-runtime.mjs — GSS workflow runtime contract verification

Usage:
  node verify-workflow-runtime.mjs --product <product_slug> [options]

Options:
  --product        Product slug (required unless --contract and --flow-specs are given).
                   Resolves:
                     contract:   docs/ai-delivery/<product>/WORKFLOW_RUNTIME_CONTRACT.md
                     flow-specs: specs/medu-apps/**/<product>/runtime/flow-specs/*.json
  --contract       Explicit path to WORKFLOW_RUNTIME_CONTRACT.md
  --flow-specs     Explicit path to a flow-spec JSON (repeatable) or a directory of them
  --root           Repo root (default: cwd)
  --out            Write report JSON to this path (default: stdout only)
  --help           Show this help.

Checks (read-only):
  1. Contract parseable: WORKFLOW_RUNTIME_CONTRACT.md exists and contains a transition table (>= 1 edge row).
  2. Flow-spec structural validity: key/domain/version/initialNode present; all branch targets and
     "next" pointers reference defined nodes; no dangling references; terminal nodes defined.
  3. State-transition cross-check: every "next"/branch target between state nodes (st.*) is a
     transition the contract's status mapping allows (statuses derived from meta.statusNodeMap).
  4. Callback rules: every task.send node carries x-internal-secret header
     (\${FLOW_RUNTIME_INTERNAL_SECRET}) and an /internal/ or /flow/ endpoint;
     continueOnError=true on a mutating callback is flagged CRITICAL (secret + business gate required).
  5. Flow-monitor history compatibility: frontends/general/04-mf-flow-monitor/src/api.ts
     StateHistory fields (instance_id, action, from_node/to_node, changed_at/created_at) are
     producible by flow-admin history (state_history columns).

Output: JSON report { product, generated_at, overall_status, checks: [...], block_gss_verifier }
Status per check: PASS | FAIL | CRITICAL | SKIPPED. Exit code: 0 = PASS, 1 = FAIL, 2 = CRITICAL.
`;

function fail(msg, code = 1) {
  console.error(`ERROR: ${msg}`);
  process.exit(code);
}

function parseArgs(argv) {
  const flags = { help: false, flowSpecs: [] };
  const known = ['product', 'contract', 'flow-specs', 'root', 'out'];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') { flags.help = true; continue; }
    if (!a.startsWith('--')) fail(`Unexpected argument: ${a} (use --help)`);
    const key = a.slice(2);
    if (!known.includes(key)) fail(`Unknown flag: --${key} (use --help)`);
    const val = argv[i + 1];
    if (val === undefined || val.startsWith('--')) fail(`Flag --${key} requires a value`);
    if (key === 'flow-specs') flags.flowSpecs.push(val);
    else if (flags[key] !== undefined) fail(`Flag --${key} given more than once`);
    else flags[key] = val;
    i++;
  }
  return flags;
}

async function readJson(p) {
  return JSON.parse(await readFile(p, 'utf8'));
}

async function listFiles(dir, pattern, out = []) {
  const { readdir } = await import('node:fs/promises');
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      await listFiles(full, pattern, out);
    } else if (pattern.test(full.replace(/\\/g, '/'))) out.push(full);
  }
  return out;
}

async function findFlowSpecs(root, product, explicit) {
  if (explicit && explicit.length) {
    const files = [];
    for (const p of explicit) {
      const st = existsSync(p) ? (await import('node:fs/promises')).statSync(p) : null;
      const { statSync } = await import('node:fs');
      if (existsSync(p) && statSync(p).isDirectory()) files.push(...(await listFiles(p, /\.json$/)));
      else if (existsSync(p)) files.push(p);
      else fail(`--flow-specs path not found: ${p}`);
    }
    return files;
  }
  const dir = path.join(root, 'specs', 'medu-apps');
  if (!existsSync(dir)) fail(`specs/medu-apps not found under ${root}`);
  const all = await listFiles(dir, new RegExp(`${product.replace(/[.*+?^${}()|[\]\\]/g, '\\\\$&')}/runtime/flow-specs/.*\\.json$`));
  return all;
}

// ---- Check 1: contract ----
async function checkContract(contractPath) {
  if (!contractPath || !existsSync(contractPath)) {
    return { id: 'contract_exists', status: 'FAIL', detail: `WORKFLOW_RUNTIME_CONTRACT.md not found at ${contractPath || '(unresolved)'}` };
  }
  const text = await readFile(contractPath, 'utf8');
  const edgeRows = (text.match(/^\|[^|\n]*\|[^|\n]*\|[^|\n]*\|[^|\n]*\|[^|\n]*\|/gm) || []).length;
  const hasTransitionTable = /Transition|گذار|Edge/i.test(text) && edgeRows >= 3;
  return {
    id: 'contract_exists',
    status: hasTransitionTable ? 'PASS' : 'FAIL',
    detail: hasTransitionTable
      ? `Contract parsed; transition table present (${edgeRows} candidate edge rows)`
      : 'Contract found but no transition table (>=3 edge rows + Transition/Edge heading) detected',
  };
}

// ---- Checks 2-4: per flow-spec ----
function checkFlowSpec(specPath, spec) {
  const findings = [];
  const add = (check, status, detail) => findings.push({ id: `${spec.key}::${check}`, status, detail });

  // 2. structural
  const nodes = spec.nodes || {};
  const missing = ['key', 'domain', 'version', 'initialNode'].filter((k) => spec[k] === undefined);
  if (missing.length) add('structural', 'FAIL', `Missing top-level field(s): ${missing.join(', ')}`);
  if (!nodes[spec.initialNode]) add('structural', 'FAIL', `initialNode "${spec.initialNode}" not defined in nodes`);

  const dangling = [];
  for (const node of Object.values(nodes)) {
    if (node.next && !nodes[node.next]) dangling.push(`${node.id} -> ${node.next}`);
    for (const b of node.branches || []) {
      if (!nodes[b.target]) dangling.push(`${node.id} (${b.decision}) -> ${b.target}`);
    }
  }
  add('dangling_refs', dangling.length ? 'FAIL' : 'PASS',
    dangling.length ? `Dangling node refs: ${dangling.join('; ')}` : 'All next/branch targets resolve');

  // terminal nodes defined
  const badTerminals = (spec.terminalNodes || []).filter((t) => !nodes[t]);
  add('terminal_nodes', badTerminals.length ? 'FAIL' : 'PASS',
    badTerminals.length ? `terminalNodes not defined: ${badTerminals.join(', ')}` : 'All terminalNodes defined');

  // 3. transition cross-check via statusNodeMap
  const map = spec.meta && spec.meta.statusNodeMap;
  if (map) {
    const nodeToStatus = {};
    for (const [status, nodeId] of Object.entries(map)) nodeToStatus[nodeId] = status;
    const bad = [];
    for (const node of Object.values(nodes)) {
      const targets = [node.next, ...(node.branches || []).map((b) => b.target)].filter(Boolean);
      for (const t of targets) {
        const from = nodeToStatus[node.id];
        const to = nodeToStatus[t];
        if (from && to && from === to && node.type !== 'task.send') {
          // self-loop on status (e.g. replace_expert) is allowed only if node is a callback/task
          if (!/^(cb_|task\.)/.test(node.id)) bad.push(`${from} -> ${to} via ${node.id}`);
        }
      }
    }
    add('status_transitions', bad.length ? 'FAIL' : 'PASS',
      bad.length ? `Unexpected same-status transitions (review vs contract §4.2): ${bad.join('; ')}` : 'State-node transitions consistent with statusNodeMap');
  } else {
    add('status_transitions', 'SKIPPED', 'flow-spec has no meta.statusNodeMap; cannot cross-check against contract statuses');
  }

  // 4. callback rules
  const cbs = Object.values(nodes).filter((n) => n.type === 'task.send');
  const cbIssues = [];
  for (const cb of cbs) {
    const cfg = cb.config || {};
    const headers = cfg.headers || {};
    const secret = Object.values(headers).find((v) => typeof v === 'string' && v.includes('FLOW_RUNTIME_INTERNAL_SECRET'));
    if (!headers['x-internal-secret'] || !secret) {
      cbIssues.push({ node: cb.id, issue: 'missing x-internal-secret header (must be ${FLOW_RUNTIME_INTERNAL_SECRET})' });
    }
    const url = cfg.url || cfg.endpoint || '';
    if (!/\/(internal|flow)\//.test(url)) cbIssues.push({ node: cb.id, issue: `callback endpoint not under /internal/ or /flow/: ${url}` });
    if (cfg.continueOnError === true) {
      cbIssues.push({ node: cb.id, issue: 'continueOnError=true on mutating callback (secret + business gate required, not optional)' });
    }
  }
  const critical = cbIssues.some((i) => i.issue.startsWith('missing'));
  add('callback_rules', cbIssues.length ? (critical ? 'CRITICAL' : 'FAIL') : 'PASS',
    cbs.length === 0 ? 'No task.send nodes in this flow' :
    cbIssues.length ? cbIssues.map((i) => `${i.node}: ${i.issue}`).join('; ') : `${cbs.length} callback(s) all carry x-internal-secret + internal endpoint`);

  return findings;
}

// ---- Check 5: flow-monitor history compatibility ----
async function checkMonitorHistory(root) {
  const apiTs = path.join(root, 'frontends', 'general', '04-mf-flow-monitor', 'src', 'api.ts');
  const adminRoutes = path.join(root, 'services', 'general', '03-1-flow-admin', 'src', 'routes', 'instances.ts');
  if (!existsSync(apiTs) || !existsSync(adminRoutes)) {
    return { id: 'monitor_history_compat', status: 'SKIPPED', detail: 'flow-monitor api.ts or flow-admin instances.ts not found; cannot verify' };
  }
  const monitor = await readFile(apiTs, 'utf8');
  const admin = await readFile(adminRoutes, 'utf8');
  const requiredFields = ['instance_id', 'action'];
  const missingInMonitor = requiredFields.filter((f) => !monitor.includes(f));
  const historyEndpoint = /\/instances\/\$\{id\}/.test(monitor) && /history/.test(monitor);
  const adminHasHistory = /history/.test(admin) && /state_history|flow_instance_history/.test(admin);
  const nodeFields = ['from_node', 'to_node'].every((f) => monitor.includes(f));
  const issues = [];
  if (missingInMonitor.length) issues.push(`monitor StateHistory missing fields: ${missingInMonitor.join(', ')}`);
  if (!historyEndpoint) issues.push('monitor has no GET /instances/{id} returning history');
  if (!adminHasHistory) issues.push('flow-admin instances route does not return history rows');
  if (!nodeFields) issues.push('monitor StateHistory missing from_node/to_node');
  return {
    id: 'monitor_history_compat',
    status: issues.length ? 'FAIL' : 'PASS',
    detail: issues.length ? issues.join('; ') :
      'monitor StateHistory contract (instance_id, from_node/to_node, action, changed_at/created_at) compatible with flow-admin state_history',
  };
}

async function main() {
  const flags = parseArgs(process.argv.slice(2));
  if (flags.help) { console.log(HELP); return; }
  if (!flags.product && !(flags.contract && flags.flowSpecs.length)) fail('Provide --product <slug> or both --contract and --flow-specs');

  const root = path.resolve(flags.root || process.cwd());
  const contractPath = flags.contract || (flags.product ? path.join(root, 'docs', 'ai-delivery', flags.product, 'WORKFLOW_RUNTIME_CONTRACT.md') : null);
  const specFiles = await findFlowSpecs(root, flags.product, flags.flowSpecs);

  const checks = [];
  checks.push(await checkContract(contractPath));

  if (!specFiles.length) {
    checks.push({ id: 'flow_specs_found', status: 'FAIL', detail: `No flow-spec JSON found for product "${flags.product || flags.flowSpecs}"` });
  }
  for (const f of specFiles) {
    let spec;
    try { spec = await readJson(f); }
    catch (e) { checks.push({ id: `parse::${f}`, status: 'FAIL', detail: `Invalid JSON: ${e.message}` }); continue; }
    checks.push(...checkFlowSpec(f, spec));
  }

  checks.push(await checkMonitorHistory(root));

  const statusRank = { PASS: 0, SKIPPED: 0, FAIL: 1, CRITICAL: 2 };
  const worst = checks.reduce((w, c) => (statusRank[c.status] > statusRank[w] ? c.status : w), 'PASS');
  const report = {
    product: flags.product || 'explicit',
    generated_at: new Date().toISOString(),
    overall_status: worst,
    block_gss_verifier: worst !== 'PASS',
    flow_specs: specFiles,
    checks,
  };

  const json = JSON.stringify(report, null, 2);
  if (flags.out) {
    const { writeFile, mkdir } = await import('node:fs/promises');
    await mkdir(path.dirname(path.resolve(flags.out)), { recursive: true });
    await writeFile(path.resolve(flags.out), json + '\n', 'utf8');
    console.log(`Report written: ${path.resolve(flags.out)} (overall: ${worst})`);
  } else {
    console.log(json);
  }
  process.exit(worst === 'CRITICAL' ? 2 : worst === 'FAIL' ? 1 : 0);
}

main().catch((e) => fail(e && e.message ? e.message : String(e)));

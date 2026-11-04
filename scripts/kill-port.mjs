#!/usr/bin/env node
/**
 * Free a TCP listen port before starting a dev service (cross-platform).
 * Usage: node scripts/kill-port.mjs 4012
 */
import { execSync } from 'node:child_process';

const port = String(process.argv[2] || '').trim();
if (!/^\d+$/.test(port)) {
  process.exit(0);
}

function killPids(pids) {
  for (const pid of pids) {
    if (!/^\d+$/.test(pid)) continue;
    try {
      if (process.platform === 'win32') {
        execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore' });
      } else {
        execSync(`kill -9 ${pid}`, { stdio: 'ignore' });
      }
      console.log(`Freed port ${port} (PID ${pid})`);
    } catch {
      /* already gone */
    }
  }
}

if (process.platform === 'win32') {
  try {
    const out = execSync(`netstat -ano | findstr :${port}`, { encoding: 'utf8' });
    const pids = new Set();
    for (const line of out.split(/\r?\n/)) {
      if (!/LISTENING/i.test(line)) continue;
      const parts = line.trim().split(/\s+/);
      const pid = parts[parts.length - 1];
      if (pid) pids.add(pid);
    }
    killPids([...pids]);
  } catch {
    /* port already free */
  }
} else {
  try {
    const out = execSync(`lsof -nP -iTCP:${port} -sTCP:LISTEN -t 2>/dev/null || true`, {
      encoding: 'utf8',
    }).trim();
    if (out) killPids(out.split(/\s+/).filter(Boolean));
  } catch {
    /* port already free */
  }
}

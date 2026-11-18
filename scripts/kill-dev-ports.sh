#!/usr/bin/env bash
# Frees TCP ports used by `npm run dev:stack` (defaults + common Vite fallbacks).
set -euo pipefail
PORTS=(
  4000 4001 3001 3002 3003
  4010 4011 4012 4013 4014 4015 4016 4019 4020 4021 4022 4024 4031
  3010 3011 3012 3014 3015 3016 3020 3021 3022 3024 3025 3026 3030
  5173 5174 5175 5176 5177 5178 5179 5180 5181 5182 5183 5184 5190
)
for p in "${PORTS[@]}"; do
  pids=$(lsof -nP -iTCP:"$p" -sTCP:LISTEN -t 2>/dev/null || true)
  if [[ -n "${pids}" ]]; then
    echo "Freeing port $p (PIDs: $(echo "$pids" | tr '\n' ' '))"
    kill -9 $pids 2>/dev/null || true
  fi
done
echo "Dev stack ports cleared."

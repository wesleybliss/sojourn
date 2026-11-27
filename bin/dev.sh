#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

pids=()

cleanup() {
    for pid in "${pids[@]:-}"; do
        kill "$pid" 2>/dev/null || true
    done
}

trap cleanup EXIT INT TERM

pnpm --filter @repo/web run "${1:-dev}" &
pids+=($!)

pnpm --filter @repo/api run "${1:-dev}" &
pids+=($!)

wait

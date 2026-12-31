#!/usr/bin/env bash
set -euo pipefail

cd "$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --show-toplevel)"

# The shared tests resolve ws from the repository root.
npm install --prefix "$PWD" --no-save --no-package-lock --ignore-scripts ws@8.18.0

failed=0
for test in shared/test/*.js; do
  # movebench.js is a benchmark.
  [[ $test == */movebench.js ]] && continue
  if ! output=$(node "$test" 2>&1); then
    printf '%s failed\n%s\n' "$test" "$output" >&2
    failed=1
  fi
done
(( failed == 0 ))

git ls-files -z '*.js' ':!:**/node_modules/**' ':!:web/**' |
  xargs -0 -r -n 1 -P 4 node --check

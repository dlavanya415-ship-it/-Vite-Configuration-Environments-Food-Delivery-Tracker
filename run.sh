#!/usr/bin/env bash
set -euo pipefail

MODE="production"
SERVE=true

for arg in "$@"; do
  case "$arg" in
    development|staging|production)
      MODE="$arg"
      ;;
    --no-serve)
      SERVE=false
      ;;
    *)
      echo "Usage: ./run.sh [development|staging|production] [--no-serve]" >&2
      exit 1
      ;;
  esac
done

echo "==> Installing check & TypeScript typecheck"
npm run typecheck

echo "==> Running Vitest edge-case & 35,000-record budget tests"
npm test

echo "==> Building Food Delivery Tracker (mode: ${MODE})"
npx vite build --mode "${MODE}"

if [ "$SERVE" = true ]; then
  echo "==> Serving dist/ on http://0.0.0.0:3000"
  npm run preview
else
  echo "==> Verification and build complete (--no-serve)."
fi

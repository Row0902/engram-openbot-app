#!/usr/bin/env bash
set -euo pipefail

JSON_MODE=0
for arg in "$@"; do
  if [[ "$arg" == "--json" ]]; then
    JSON_MODE=1
    break
  fi
done

fail_without_bun() {
  local message="Bun was installed or expected under $HOME/.bun/bin, but bunx is still unavailable on PATH."
  if [[ "$JSON_MODE" -eq 1 ]]; then
    printf '{\n  "ok": false,\n  "error": {\n    "code": "BUN_NOT_AVAILABLE",\n    "message": "%s"\n  }\n}\n' "$message"
    exit 1
  fi
  printf 'engram-openbot install: %s\n' "$message" >&2
  exit 1
}

if [[ -d "$HOME/.bun/bin" ]]; then
  export PATH="$HOME/.bun/bin:$PATH"
fi

if ! command -v bunx >/dev/null 2>&1; then
  if [[ "$JSON_MODE" -eq 1 ]]; then
    curl -fsSL https://bun.sh/install | bash >&2
  else
    curl -fsSL https://bun.sh/install | bash
  fi
  if [[ -d "$HOME/.bun/bin" ]]; then
    export PATH="$HOME/.bun/bin:$PATH"
  fi
fi

if ! command -v bunx >/dev/null 2>&1; then
  fail_without_bun
fi

SPEC="${ENGRAM_OPENBOT_SPEC:-engram-openbot@latest}"
exec bunx "$SPEC" setup "$@"

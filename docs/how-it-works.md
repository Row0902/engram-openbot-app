# How the launcher works

`engram-openbot` is a thin launcher: it finds or installs the Engram binary, then hands stdio to
`engram mcp`. This page is the reference for what it does with arguments, environment, disk and
network.

## What it runs

With no arguments the launcher runs `engram mcp --tools=agent`. Any arguments you pass go to
`engram mcp`; `--tools=agent` is appended only when no `--tools` argument is present.

```bash
bunx engram-openbot --tools=all --project openbot
```

Engram `3.8.0+` also provides a 6-tool `core` profile (`mem_context`, `mem_search`,
`mem_get_observation`, `mem_timeline`, `mem_save`, `mem_update`). The launcher keeps
`--tools=agent` as its default, so you can opt into `core` in two ways: pass `--tools=core` on
the command line, or set `ENGRAM_PROFILE=core` in the inherited environment (Engram `3.8.0+`
narrows an empty or `agent` tools filter to `core` when `ENGRAM_PROFILE=core` is set).

```bash
ENGRAM_PROFILE=core bunx engram-openbot
```

`ENGRAM_PROJECT` defaults to `openbot` only when neither the variable nor a `--project` argument
names a project. OpenBot agents run with a workspace under the home directory, where Engram
requires an explicit project, so this default is what makes the shared store work without a
`workingDirectory`.

## Binary resolution order

1. `ENGRAM_BIN`, when set and non-empty, is used as-is; nothing is downloaded or replaced.
2. An `engram` binary (`engram.exe` on Windows) already on `PATH` is used as-is.
3. A cached binary at `<cache>/<version>/engram[.exe]` is reused without network access.
4. Otherwise the pinned release asset is downloaded from GitHub Releases, verified, extracted and
   installed into the cache.

The pinned release is `3.9.0` (`DEFAULT_VERSION` in `src/download.ts`); `ENGRAM_VERSION` overrides
it for a single run. The cache root is `~/.engram/bin` (`ENGRAM_CACHE_DIR` overrides it).

## Verification and failure behavior

The downloaded archive is checked against the SHA-256 listed in that same release's
`checksums.txt` before anything is written. A missing checksum, a mismatch, an HTTP error or an
unreadable archive aborts with a typed error (`ENGRAM_UNSUPPORTED_PLATFORM`,
`ENGRAM_DOWNLOAD_FAILED`, `ENGRAM_CHECKSUM_MISSING`, `ENGRAM_CHECKSUM_MISMATCH`,
`ENGRAM_ARCHIVE_FORMAT`) and leaves the cache as it was. The binary is written through a sibling
temp file and renamed into place; if a peer launcher already installed the same verified binary
and the rename fails (Windows refuses to rename onto a running image), the peer's file is
accepted.

## Environment variables

| Variable | Default | Meaning |
| :--- | :--- | :--- |
| `ENGRAM_BIN` | unset | Engram executable to use; trusted as-is. |
| `ENGRAM_VERSION` | `3.9.0` | Pinned release to cache or download. |
| `ENGRAM_PROJECT` | `openbot` | Project passed to Engram when unset and no `--project` is given. |
| `ENGRAM_PROFILE` | unset | Passed through unchanged; in Engram `3.8.0+`, `core` narrows default `agent` to the 6-tool profile. |
| `ENGRAM_CACHE_DIR` | `~/.engram/bin` | Cache root for downloaded binaries. |
| `ENGRAM_DATA_DIR` | Engram default | Passed through to Engram unchanged. |

The full inherited environment is forwarded to `engram mcp`. Engram `3.9.0` also fixes a Windows
regression from `3.8.0` where `ENGRAM_DATA_DIR` paths with forward slashes, mixed separators, or
`..` failed to open, and strips nested `<private>...</private>` tags.

## Setup command

`engram-openbot setup` verifies the host without modifying OpenBot:

```bash
bunx engram-openbot setup [--json] [--profile=agent|core] [--project=<name>]
```

It runs four checks in order: `bun` (runtime available), `engram_binary` (resolved or downloaded
and SHA-256 verified), `mcp_handshake` (spawns `engram mcp`, sends JSON-RPC `initialize`, checks
`result.serverInfo`, and terminates the child), and `openbot_handoff` (returns `status:
"action_required"` with the exact `mcpConfig` to add to OpenBot).

- With `--json`, stdout is a single JSON object `{ ok, pinnedEngramVersion, steps, mcpConfig, nextSteps }`
  (or `{ ok: false, error: { code, message } }` on `ENGRAM_SETUP_INVALID_ARG`).
- Exit code is `0` when no step has `status: "fail"`, and `1` otherwise.
- `scripts/install.sh` and `scripts/install.ps1` only install Bun when `bunx` is missing, then run
  `bunx engram-openbot@latest setup ...` (`ENGRAM_OPENBOT_SPEC` overrides the package spec).

## Process surface

stdio is inherited, `SIGINT` and `SIGTERM` are forwarded to the child, and the launcher exits with
the child's exit code (non-zero when the child dies from a signal). Errors print as
`engram-openbot: <message>` on stderr with exit code 1.

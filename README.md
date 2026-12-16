# Give every OpenBot agent the same Engram memory

`engram-openbot` is the OpenBot MCP app launcher for [Engram](https://github.com/Gentleman-Programming/engram)
and the marketplace listing that installs it. It resolves a pinned Engram binary, verifies
the download before anything executes, and runs Engram's stdio MCP server with
OpenBot-friendly defaults — so a new user installs one app instead of following a
server guide. This repository holds only the launcher and the listing; Engram lives
upstream, and OpenBot lives in `openbot-hub/openbot`.

## Quick path

1. Point the OpenBot marketplace at the listing (or submit it upstream first — see
   Details). The listing is `marketplace/plugin-catalog/plugins/engram/plugin.json`
   and its app runs `bunx engram-openbot`.
2. On the host that runs the agents, run once and confirm the server answers:

   ```bash
   bunx engram-openbot
   ```

   Expected: the first run downloads Engram `3.7.2` for the host platform, verifies it
   against the release's `checksums.txt`, and serves the MCP protocol on stdio.
3. In each agent's settings set **Memory → Off**. OpenBot's memory-off prompt then tells
   the agent to use the connected MCP memory app.
4. Verify: ask the agent to save a preference and search for it in a new conversation.

For the self-hosted server, the stdio app runs inside the host container: the binary
lives at `/data/.local/bin/engram`, the store at `/data/.engram/engram.db`, and the
app's default arguments are `mcp --project openbot`, so every agent shares one project.

## Details

| Topic | Decision |
| :--- | :--- |
| Resolution order | `ENGRAM_BIN` → `engram` on `PATH` → cached `<cache>/<version>/engram[.exe]` → verified download of the pinned release. `ENGRAM_BIN` and `PATH` are trusted as-is and never replaced. |
| Cache path | `~/.engram/bin/<version>/engram[.exe]`; `ENGRAM_CACHE_DIR` overrides the root. |
| Verification | SHA-256 against the pinned release's `checksums.txt` before any write. A missing checksum, mismatch, HTTP error, or unreadable archive aborts with a typed error and leaves the cache unchanged. |
| Process surface | stdio inherited, `SIGINT`/`SIGTERM` forwarded, exit code equals the child's. Errors print `engram-openbot: <message>` on stderr with exit code 1. |
| CLI | `engram-openbot [engram args...]` runs `engram mcp`; `--tools=agent` is appended when no `--tools` argument is given. |
| `ENGRAM_PROJECT` | Defaults to `openbot` only when the variable is unset and no `--project` argument is passed. |
| Listing | `marketplace/plugin-catalog/plugins/engram/plugin.json` — one stdio app, `skills: []`, command `bunx engram-openbot`, no `workingDirectory`, no secrets. |
| Upstream submit | Copy that directory into `marketplace/plugin-catalog/plugins/engram/` of `openbot-hub/openbot`, add `"engram"` to the `order` array of `catalog.json`, then run `bun run marketplace:build:plugins` and `bun run marketplace:build:plugins -- --check`. |
| Gates | `bun check`, `bun test`, `cutver doctor` — all three must pass. |
| Release | Cutver, two phases: `cutver release bump --defer-publish`, then `cutver release publish`. |
| Contract | `CONTRACT.md` is the canonical specification for this repository. |

Environment variables the launcher reads: `ENGRAM_BIN`, `ENGRAM_VERSION` (default
`3.7.2`), `ENGRAM_PROJECT`, `ENGRAM_CACHE_DIR`, plus the full inherited environment
(`ENGRAM_DATA_DIR` is passed through to Engram unchanged).

Verified transcript of the toolchain this repository was built with:

```console
$ bun --version
1.4.4
```

## Checklist

- [ ] `bunx engram-openbot` starts and answers MCP with Engram's version on stderr-free stdout.
- [ ] An agent with **Memory → Off** saves and recalls through Engram in a later conversation.
- [ ] `bun check`, `bun test`, and `cutver doctor` pass after the last edit.
- [ ] The listing passes its validation test and names no secret.

## Next step

Submit the listing upstream to `openbot-hub/openbot` (Details, *Upstream submit*) and open
the pull request with the Quick path transcript attached.

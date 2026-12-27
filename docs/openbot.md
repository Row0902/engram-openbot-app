# OpenBot integration

OpenBot apps are MCP servers plus a catalog listing. This repository holds the listing for Engram
at `marketplace/plugin-catalog/plugins/engram/plugin.json`: category `productivity`, one stdio app
that runs `bunx engram-openbot`, `skills: []`, and no `workingDirectory`, secrets, or auth flow.

## Install on a host

The app runs on the host that runs the agents: the machine or container where OpenBot executes
MCP servers. Nothing is installed on the phone or on other clients, because they only talk to the
host.

Install the **Engram** app from the Marketplace once the listing is in the catalog your OpenBot
build reads. The host needs `bunx` on `PATH`; the first launch downloads and verifies the pinned
Engram release (see [how-it-works.md](how-it-works.md)).

## Make Engram the only memory

OpenBot's built-in memory is per agent. Open the agent's settings and set **Memory → Off**.
OpenBot's memory-off prompt then tells the agent that built-in memory does not work and to save
and search through the connected MCP memory app instead. Engram's tools are namespaced by the MCP
server (`mcp__engram__mem_*`), so they never collide with the built-in names.

## Self-hosted server

On a self-hosted OpenBot server the host container runs the agents, so the MCP stdio process runs
there too. If the image already has Engram on `PATH` (for example `/data/.local/bin/engram`), the
launcher uses it and skips the download; the store lives in the container's data volume
(`/data/.engram/engram.db`). Ensure the process user can write to that directory.

OpenBot addresses agents' workspaces under the home directory, so Engram needs an explicit
project: the launcher's default `ENGRAM_PROJECT=openbot` gives every agent one shared project. Set
`ENGRAM_PROJECT` (or pass `--project`) in the MCP server entry to separate memories per project.

The server may also expose manual MCP server rows (`projection_mcp_servers`). A manual stdio row
pointing at the installed binary (for example `/data/.local/bin/engram` with args
`mcp --project openbot`) works independently of the Marketplace listing; the listing adds the
discoverable app, its prompts, and the install path.

## Tool profile and search behavior

By default the launcher runs `engram mcp --tools=agent`. If you want a smaller tool schema sent on
each turn, set `ENGRAM_PROFILE=core` in the MCP server environment or pass `--tools=core`. In
Engram `3.8.0+`, `ENGRAM_PROFILE=core` narrows the default `agent` filter to 6 tools
(`mem_context`, `mem_search`, `mem_get_observation`, `mem_timeline`, `mem_save`, `mem_update`)
without changing the launcher arguments.

In Engram `3.9.0`, `mem_search` defaults to hybrid relevance matching, which improves recall on
multi-word and cross-language queries. When an agent or prompt needs strict all-term matching, pass
`match_mode: "all"` to `mem_search`. Engram `3.9.0` also fixes the `3.8.0` Windows regression where
`ENGRAM_DATA_DIR` with forward slashes, mixed separators, or `..` failed to open, and strips nested
`<private>...</private>` tags.

## Install before Marketplace approval

Until the OpenBot Marketplace PR is merged, run the bootstrap script to install Bun (only if
missing), download and verify Engram `3.9.0`, run a live MCP `initialize` probe, and print the
OpenBot MCP server config without modifying OpenBot:

Linux / macOS:

```bash
curl -fsSL https://raw.githubusercontent.com/Row0902/engram-openbot-app/main/scripts/install.sh | bash -s -- --json
```

Windows (PowerShell):

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/Row0902/engram-openbot-app/main/scripts/install.ps1))) --json
```

Prompt to paste into any coding agent:

```text
Run the engram-openbot setup script for this OS with --json. Check that ok is true and
mcp_handshake passes. If any step fails, follow its fix field and re-run once. Then share the
returned mcpConfig and remind me to set Memory -> Off in each OpenBot agent.
```

## Verification checklist

- [ ] `bunx engram-openbot` starts and answers MCP with `serverInfo: engram 3.9.0`.
- [ ] An agent with **Memory → Off** saves a fact and another agent recalls it.
- [ ] In OpenBot you see the **Engram** app installed from the Marketplace listing.

## Submitting the listing upstream

The catalog lives in `openbot-hub/openbot` under `marketplace/plugin-catalog/`. To add or refresh
this listing:

1. Copy `marketplace/plugin-catalog/plugins/engram/plugin.json` into
   `marketplace/plugin-catalog/plugins/engram/plugin.json` of `openbot-hub/openbot`.
2. Add `"engram"` to the `order` array of `marketplace/plugin-catalog/catalog.json` and refresh
   `updatedAt`.
3. Run the catalog build and checks from `CONTRIBUTING.md`:
   `bun run marketplace:build:plugins`, `bun run marketplace:build:plugins -- --check`,
   `bun run test:plugin-catalog`. Commit the generated catalog outputs with the listing.
4. Open the pull request, sign the OpenBot CLA (PDF from `openbot.run/cla`, sent to
   `licenses@openbot.run` with the GitHub login and the PR link), and wait for a maintainer to
   approve CI on the fork.

# Engram for OpenBot: one persistent memory for every agent

Engram gives your OpenBot agents a long-term memory they share. Agents save decisions,
preferences and facts, then recall them in later conversations and across agents. Data stays in
your own Engram store on the machine that runs the agents. This repository holds the OpenBot
marketplace app (`engram-openbot`) that installs and runs it with nothing to set up by hand.

## Quick path

1. In OpenBot, install the **Engram** app from the Marketplace (listing:
   [`marketplace/plugin-catalog/plugins/engram/plugin.json`](marketplace/plugin-catalog/plugins/engram/plugin.json)), or run the same launcher yourself:

   ```bash
   bunx engram-openbot
   ```

2. In each agent's settings set **Memory → Off**. OpenBot's memory-off prompt then tells the agent
   to save and search through the connected memory app instead of its built-in memory.

3. Verify: save a preference in one conversation, then ask a different agent to search for it.

Expected on the first run: Engram `3.9.0` is downloaded for the host platform from GitHub
Releases, verified against the release's `checksums.txt`, cached under `~/.engram/bin`, and
Engram's MCP server answers over stdio. Needs `bunx` on `PATH`; nothing else to install.

## Install before Marketplace approval (or hand to an agent)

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

## Details

| Topic | Decision |
| :--- | :--- |
| What it is | One OpenBot MCP app: a stdio server launched by `bunx engram-openbot`, plus its marketplace listing. |
| Where memory lives | Engram's own store (`~/.engram/engram.db`), shared by every agent on the host. |
| Pinned version | Engram `3.9.0`, verified by SHA-256 against the release's `checksums.txt` before it runs. |
| Replace OpenBot memory | `Memory → Off` per agent; Engram's tools are namespaced `mcp__engram__mem_*`. |
| Self-hosted server | MCP runs on the host container; an existing `engram` on `PATH` is used without downloading. |
| Deeper reference | [how it works](docs/how-it-works.md), [OpenBot integration](docs/openbot.md), [development](docs/development.md). |

## Checklist

- [ ] `bunx engram-openbot` starts and answers MCP with `serverInfo: engram 3.9.0`.
- [ ] An agent with **Memory → Off** saves a fact and another agent recalls it.
- [ ] In OpenBot you see the **Engram** app installed from the Marketplace listing.

## Next step

Install the app, turn off built-in memory per agent, and read [docs/how-it-works.md](docs/how-it-works.md)
when you need the reference (resolution order, environment variables, failure behavior).

- [Engram repository](https://github.com/Gentleman-Programming/engram)
- [OpenBot repository](https://github.com/openbot-hub/openbot)
- [Launcher source on GitHub](https://github.com/Row0902/engram-openbot-app)
- [engram-openbot on npm](https://www.npmjs.com/package/engram-openbot)

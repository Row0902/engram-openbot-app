# Engram for OpenBot: one persistent memory for every agent

Engram gives your OpenBot agents a long-term memory they share. Agents save decisions,
preferences, and facts, then recall them in later conversations and across agents. Data stays in
your local Engram store (`~/.engram/engram.db`) on the machine that runs the agents.

## Quick start

1. In OpenBot, install the **Engram** app from the Marketplace (listing:
   [`marketplace/plugin-catalog/plugins/engram/plugin.json`](marketplace/plugin-catalog/plugins/engram/plugin.json)),
   or launch it directly:

   ```bash
   bunx engram-openbot
   ```

2. In each agent's settings, set **Memory → Off** so the agent routes saves and searches through
   Engram instead of built-in memory.

3. Save a preference in one conversation, then ask a different agent to search for it.

On first launch, `engram-openbot` downloads Engram `3.9.0` from GitHub Releases, verifies its
SHA-256 against `checksums.txt`, caches it under `~/.engram/bin`, and serves MCP over stdio.
Requires `bunx` on `PATH`. Before Marketplace approval, use the bootstrap scripts in
[OpenBot integration](docs/openbot.md#install-before-marketplace-approval).

## Documentation

| Topic | Guide |
| :--- | :--- |
| Resolution order, flags, env vars, and failure modes | [How the launcher works](docs/how-it-works.md) |
| Install scripts, checklist, self-hosted setup, and listing PR | [OpenBot integration](docs/openbot.md) |
| Toolchain, tests, and Cutver release flow | [Development](docs/development.md) |

## Links

- [Engram repository](https://github.com/Gentleman-Programming/engram)
- [OpenBot repository](https://github.com/openbot-hub/openbot)
- [Launcher source on GitHub](https://github.com/Row0902/engram-openbot-app)
- [engram-openbot on npm](https://www.npmjs.com/package/engram-openbot)

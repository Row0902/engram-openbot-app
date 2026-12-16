# Engram for OpenBot

**One persistent memory for every OpenBot agent, stored on the machine that runs them.**

Engram gives your agents a long-term memory they share: they save decisions, preferences and
facts, then recall them in later conversations and across agents. The memory stays in your own
Engram store (`~/.engram/engram.db`), and the launcher installs itself: on first launch it
downloads the pinned Engram release, verifies its checksum and starts Engram's MCP server over
stdio. No manual setup on the server.

## Quick start

**In OpenBot** — install the **Engram** app from the Marketplace. Its listing lives at
`marketplace/plugin-catalog/plugins/engram/plugin.json` and launches `bunx engram-openbot`.
Then open each agent's settings and set **Memory → Off**: OpenBot's memory-off prompt tells the
agent to save and search through the connected memory app instead.

**From a terminal** — the same launcher OpenBot runs:

```bash
bunx engram-openbot
```

The first run downloads Engram `3.7.2` for the host platform, verifies it against the release's
`checksums.txt`, caches it under `~/.engram/bin`, and serves the MCP protocol on stdio. Needs
`bunx` on `PATH`; nothing else to install.

Try it with an agent: save a preference in one conversation, then ask a different agent to
search for it.

## Docs

| Page | What it covers |
| :--- | :--- |
| [docs/how-it-works.md](docs/how-it-works.md) | Resolution order, checksum verification, cache, env vars, exit codes |
| [docs/openbot.md](docs/openbot.md) | The OpenBot listing, self-hosted server setup, replacing OpenBot memory |
| [docs/development.md](docs/development.md) | Gates, tests, release with Cutver, and the engineering contract |

## Links

- Engram: <https://github.com/Gentleman-Programming/engram>
- OpenBot: <https://github.com/openbot-hub/openbot>
- Launcher source: <https://github.com/Row0902/engram-openbot-app>
- npm: <https://www.npmjs.com/package/engram-openbot>

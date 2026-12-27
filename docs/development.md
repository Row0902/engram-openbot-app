# Development

This repository holds the `engram-openbot` launcher (`src/`), its tests (`test/`), the OpenBot
listing (`marketplace/`) and the release configuration (`cutver.toml`). `CONTRACT.md` is the
canonical specification; this page is the working quick reference.

## Toolchain

- Bun `1.4.4` with TypeScript `7.0.2` in strict mode (`bun check` runs the type gate).
- Runtime dependencies: none. Dev dependencies: `@types/bun`, `typescript`.
- Cutver `2.3.0` for releases.

## Gates

Run before a change lands:

```bash
bun check          # types
bun test           # behaviour + derived contract checks
cutver doctor      # release configuration
```

Tests never reach the network: the HTTP boundary is the injected `FetchLike` port, archive
fixtures are built in memory, and every test that writes uses its own `mkdtemp` directory.

## Tests by area

| File | Covers |
| :--- | :--- |
| `test/fixtures.ts` | In-memory tar.gz and zip builders |
| `test/archive.test.ts` | tar.gz/zip extraction and archive errors |
| `test/checksums.test.ts` | checksum parsing and mismatch error |
| `test/platform.test.ts` | asset names per platform and unsupported platform |
| `test/binary.test.ts` | resolution order, cache, download, checksum failure |
| `test/write-atomically.test.ts` | temp-file install and peer-installed binary acceptance |
| `test/invocation.test.ts` | default args, tools flag, project default |
| `test/setup-options.test.ts` | setup CLI flags, env defaults, invalid-arg errors |
| `test/mcp-probe.test.ts` | JSON-RPC initialize request/response parsing and stdio probe |
| `test/setup.test.ts` | setup orchestration, report formatting, CLI JSON dispatch |
| `test/limits.test.ts` | line limits for source, tests and pages |
| `test/package-surface.test.ts` | published files, bin, ESM, no runtime deps |
| `test/plugin-listing.test.ts` | listing fields against OpenBot's validation rules |

## Release

Pinned Engram version changes are a one-line edit in `src/download.ts` plus the pin assertion in
`test/plugin-listing.test.ts`. `cutver.toml` runs `[preflight]` (`bun check`, `bun test`,
`npm pack --dry-run`), `[hooks]` (`post_bump` surface and line-limit tests), `[release_notes]`
(`since = "v0.2.0"`), the `verify` gate under `[gates]`, the `github-publish` WASM plugin on
`on_post_release`, and npm publishing via Trusted Publishing (OIDC)
(`npm publish --access public --provenance`). Package releases run either through the rolling
Release PR workflow (`.github/workflows/release-pr.yml`, branch `cutver/release-main`, powered by
`cutver/release-pr@v1`) or locally with Cutver in two phases:

```bash
cutver release bump --defer-publish
# review the rendered CHANGELOG.md and the release commit
cutver release publish
```

Publishing to npm is a separate, authenticated step (`npm publish --access public`).

## Contract

`CONTRACT.md` defines what every clause is worth: `Enforced` clauses name a check, `Judgement`
clauses name the reviewer, `Target` clauses are aspirations. Limits live in its limits table with
their checker. Changing a limit or a gate is a change to `CONTRACT.md` in the same commit.

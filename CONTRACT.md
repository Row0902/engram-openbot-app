# engram-openbot Engineering Contract

> **Status**: Active / Canonical
> **Scope**: every file in this repository: the `engram-openbot` launcher (`src/`) and the OpenBot marketplace listing (`marketplace/plugin-catalog/plugins/engram/plugin.json`). Not covered: Engram itself (upstream Go project) and OpenBot itself (upstream desktop/server repository).
> **Stack profile**: TypeScript on Bun — contract-creator skill, `references/stack-typescript.md`.

## Provenance

| Field | Value |
| :--- | :--- |
| Profile | TypeScript (Bun runtime, `verbatimModuleSyntax`, `erasableSyntaxOnly`, type gate only) |
| Toolchain observed | Bun 1.4.4, TypeScript 7.0.2 (`bunx tsc --version`), Cutver 2.3.0, git 2.56.0 |
| Reconciled against | `package.json`, `tsconfig.json`, `bun.lock`, `cutver.toml` |
| Revisit when | Bun's major changes the test or type-check command, or `cutver` changes the manifest it bumps |

---

## ⚖️ How this document is enforced

A rule nothing executes is a wish with a citation. Every clause below is exactly one of four things:

| Level | Means | The clause names |
| :--- | :--- | :--- |
| **Enforced** | A check fails `bun test` or `bun check` | The test file or compiler flag |
| **Ratchet** | Enforced, and the recorded allowance may only tighten | The check and its allowlist |
| **Judgement** | No machine can decide it | Who decides, and why a machine cannot |
| **Target** | An aspiration that is deliberately not a gate | The evidence a change attaches when it misses |

Every declaration ships with its check, in the same change. A clause a machine could verify may not rely on review. A new number anywhere in this document joins the table below with its level and its checker.

### Limits

| Limit | Value | Level | Where it is checked |
| :--- | :--- | :--- | :--- |
| Lines per source file (`src/`, `test/`) | 200 | **Enforced** | `test/limits.test.ts` |
| Lines per markdown page (`*.md` at root, `docs/**`) | 200 | **Enforced** | `test/limits.test.ts` |
| Lines per function | 40 | **Judgement** | review — no analyzer wired |
| Nesting depth | 3 | **Judgement** | review — no analyzer wired |
| Runtime dependencies | 0 | **Enforced** | `test/package-surface.test.ts` |
| Published files exist | every `files[]` entry | **Enforced** | `test/package-surface.test.ts` |
| Pinned Engram release | 3.9.0 | **Enforced** | `test/plugin-listing.test.ts` |
| Listing fields valid against OpenBot `validatePlugin` | all required keys | **Enforced** | `test/plugin-listing.test.ts` |
| Lines per change | 300–400 | **Target** | the change states its slice boundary |

---

## 🏛️ Pillar I — Unverified bytes never execute

The launcher downloads an executable from the network and then runs it. These paths are the ones the
irreversible scan found: `src/download.ts` (network reads), `src/binary.ts` (writes into the cache).

### 1. Verify before write, write before execute
- The release asset is verified against the `checksums.txt` of the same pinned release before a single byte reaches the cache; a missing checksum aborts as loudly as a wrong one.
- The extracted binary is written once, through a same-directory temp file renamed onto the target, and only then executed.
- Nothing downloaded is executed from memory, from a pipe, or from an unverified path.

### 2. Fail closed
- Unsupported platform, HTTP error, absent checksum, checksum mismatch, unreadable archive: every one aborts with a typed error naming the file and the reason, and leaves the cache exactly as it was.
- `ENGRAM_BIN` and a binary already on `PATH` are trusted without download; the launcher never replaces either.

### 3. Concurrency
- Two launchers may race on a cold cache: each writes its own temp file (`<target>.<pid>.tmp`) and the rename is the only commit. No lock is taken; the last rename wins and every name points at verified bytes.

---

## 🛡️ Pillar II — Surfaces and compatibility

### 1. Promised surfaces
- CLI: `engram-openbot [engram args...]` runs `engram mcp` with the given arguments, appending `--tools=agent` when no `--tools=` argument is given.
- Setup CLI: `engram-openbot setup [--json] [--profile=agent|core] [--project=<name>]` verifies Bun, resolves/verifies the pinned Engram binary, probes MCP `initialize`, and prints the OpenBot MCP config without modifying OpenBot.
- Environment read: `ENGRAM_BIN`, `ENGRAM_VERSION`, `ENGRAM_CACHE_DIR`, `ENGRAM_PROJECT`, and the full inherited environment. `ENGRAM_PROJECT` defaults to `openbot` only when neither the variable nor a `--project` argument is set.
- Process surface: stdio inherited, signals forwarded, exit code equals the child's.
- Listing: `marketplace/plugin-catalog/plugins/engram/plugin.json`, valid against OpenBot's `validatePlugin`; the app entry launches `bunx engram-openbot`.

### 2. Additive within a version
- New environment variables and new optional CLI arguments may appear; existing names keep their meaning.
- An existing default argument may not change silently; changing it is a major bump.

### 3. Deprecation
- A renamed surface ships one warning naming both spellings and is removed no earlier than the next major.
- The OpenBot listing is additive: `skills` stays `[]`, one app per plugin, and no field may name a secret.

---

## 💎 Pillar III — Types and errors

- `tsconfig.json` stays strict: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, `erasableSyntaxOnly`. Weakening any of these is a contract change.
- Every boundary value enters as `unknown` or as a checked shape: `process.argv`, `process.env`, HTTP bodies, archive bytes, and JSON files are parsed by one function per boundary.
- Errors are `Error` subclasses with a stable `code` from the table in `src/`: `ENGRAM_UNSUPPORTED_PLATFORM`, `ENGRAM_CHECKSUM_MISMATCH`, `ENGRAM_CHECKSUM_MISSING`, `ENGRAM_ARCHIVE_FORMAT`, `ENGRAM_DOWNLOAD_FAILED`, `ENGRAM_SETUP_INVALID_ARG`. Tests assert the code, never the message.
- `any` is banned; `as` is not used outside the narrow string narrowing already written. `@ts-ignore` is banned; `@ts-expect-error` needs a description.
- Every user-facing error answers: what failed, which file or URL, and what the reader can do next.

---

## 🧪 Pillar IV — Determinism and gates

- The gates: `bun check` (types), `bun test` (behaviour and derived checks), `cutver doctor` (release config).
- Tests never reach the network: the HTTP boundary is the injected `FetchLike` port and fixtures are built in memory.
- Every test that touches disk uses its own `mkdtemp` directory and removes it; no test reads the ambient home or cache.
- Time and randomness are not read by any module under test; the temp-file name uses the process id so a test can assert it deterministically.
- The Engram release is pinned in one constant (`src/download.ts`); the checksums come from the same release, never from a second source.
- A test script that mutates the shared worktree is a defect: fixtures live in temp directories only.

---

## 🏛️ Pillar V — Structure and review

- File budgets: the numbers in the limits table, no others. When a file approaches 200 lines the seam decision is `Judgement` and review owns it.
- Dependencies: runtime dependencies stay at zero; a new runtime dependency needs an architectural justification in the change.
- Work-unit commits: code, tests and docs of one behaviour travel together; releases run through `cutver` in two phases (`release bump --defer-publish`, then `release publish`).
- Changes stay under 300–400 effective lines; past it the change states its slice boundary and why it is one unit.
- `marketplace/plugin-catalog/plugins/engram/plugin.json` is the source of truth for the listing; any copy under `deploy/` must be byte-identical to it, checked by `test/plugin-listing.test.ts`.

---

## 🧭 Pillar VI — Documentation

- Same change: a new or changed surface ships its documentation row and a worked example. `README.md` is the app presentation and quick start only; reference and development material lives under `docs/`.
- An example in a page is a transcript of a run command or it is a claim; commands name the pinned tool versions.
- The markdown ceiling is 200 lines for every root page and every page under `docs/`; a page that must exceed it is exempted by name with its reason in the limits table, never silently.
- Privacy: no page names a secret, a token, or a private host path.

---

## 🧭 Pillar VII — Scope and evolution

- This repository is the launcher and the OpenBot listing. It is not a fork of Engram and not a fork of OpenBot.
- A change to the OpenBot listing schema is verified against the upstream `validatePlugin` rules before it lands; the extra fields stay absent rather than guessed.
- Crossing these boundaries is a decision stated in the change, never discovered in review.
- How this contract changes: a new limit joins the limits table with its checker; a removed clause names why and what replaced it.

---

## What Judgement covers

| Obligation | Where it lives | Why no machine decides it |
| :--- | :--- | :--- |
| Whether a file near 200 lines should be split | Pillar V | the seam is a design decision |
| Whether a downloaded binary from a trusted upstream is safe to run | Pillar I | trust in the upstream release is not checkable here |
| Whether the README examples still describe real usage | Pillar VI | no analyzer reads meaning |
| Whether the OpenBot listing text sells the app honestly | Pillar VII | copy is a human claim |
| Whether a new upstream platform asset maps correctly | Pillar I | requires the pinned release's real archive layout |

A condition a person can satisfy by declaring it satisfied is not a condition: any entry in this table names the decider (the reviewer) and the artefact their decision lives in (the pull request).

import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import type { Invocation } from "../src/invocation.ts";
import { buildOpenBotMcpConfig, formatSetupReport, runSetup } from "../src/setup.ts";

const CLI_PATH = join(import.meta.dir, "..", "src", "cli.ts");

describe("buildOpenBotMcpConfig", () => {
  test("omits env for defaults", () => {
    expect(buildOpenBotMcpConfig({ json: false, profile: "agent", project: "openbot" })).toEqual({
      name: "engram",
      transport: "stdio",
      command: "bunx",
      args: ["engram-openbot"],
    });
  });

  test("includes ENGRAM_PROFILE and ENGRAM_PROJECT only when non-default", () => {
    expect(buildOpenBotMcpConfig({ json: true, profile: "core", project: "alpha" })).toEqual({
      name: "engram",
      transport: "stdio",
      command: "bunx",
      args: ["engram-openbot"],
      env: { ENGRAM_PROFILE: "core", ENGRAM_PROJECT: "alpha" },
    });
  });
});

describe("runSetup", () => {
  test("passes when Bun, binary resolution, and MCP handshake succeed", async () => {
    let seenInvocation: Invocation | undefined;
    const report = await runSetup(
      { json: true, profile: "core", project: "team-a" },
      {},
      {
        detectBunVersion: () => "1.4.4",
        resolveBinary: async () => "/bin/engram",
        probeMcp: async (_binary, invocation) => {
          seenInvocation = invocation;
          return { ok: true, server: { name: "engram", version: "3.9.0" } };
        },
      },
    );

    expect(report.ok).toBe(true);
    expect(report.pinnedEngramVersion).toBe("3.9.0");
    expect(report.steps.map((step) => step.status)).toEqual(["pass", "pass", "pass", "action_required"]);
    expect(seenInvocation?.env["ENGRAM_PROFILE"]).toBe("core");
    expect(seenInvocation?.env["ENGRAM_PROJECT"]).toBe("team-a");
  });

  test("fails when Bun is unavailable", async () => {
    const report = await runSetup(
      { json: false, profile: "agent", project: "openbot" },
      {},
      {
        detectBunVersion: () => null,
        resolveBinary: async () => "/bin/engram",
        probeMcp: async () => ({ ok: true, server: { name: "engram", version: "3.9.0" } }),
      },
    );

    expect(report.ok).toBe(false);
    expect(report.steps[0]?.status).toBe("fail");
    expect(report.steps[0]?.fix).toContain("bun.sh");
  });

  test("skips MCP probe when binary resolution fails", async () => {
    let probeCalled = false;
    const report = await runSetup(
      { json: false, profile: "agent", project: "openbot" },
      {},
      {
        detectBunVersion: () => "1.4.4",
        resolveBinary: async () => {
          throw new Error("download failed");
        },
        probeMcp: async () => {
          probeCalled = true;
          return { ok: true, server: { name: "engram", version: "3.9.0" } };
        },
      },
    );

    expect(probeCalled).toBe(false);
    expect(report.ok).toBe(false);
    expect(report.steps[1]?.status).toBe("fail");
    expect(report.steps[2]?.status).toBe("fail");
    expect(report.steps[2]?.detail).toContain("Skipped");
  });

  test("fails when MCP probe reports an error", async () => {
    const report = await runSetup(
      { json: false, profile: "agent", project: "openbot" },
      {},
      {
        detectBunVersion: () => "1.4.4",
        resolveBinary: async () => "/bin/engram",
        probeMcp: async () => ({ ok: false, reason: "bad handshake" }),
      },
    );

    expect(report.ok).toBe(false);
    expect(report.steps[2]?.status).toBe("fail");
    expect(report.steps[2]?.detail).toBe("bad handshake");
  });
});

describe("formatSetupReport", () => {
  test("formats readable and JSON reports cleanly", async () => {
    const report = await runSetup(
      { json: false, profile: "agent", project: "openbot" },
      {},
      {
        detectBunVersion: () => "1.4.4",
        resolveBinary: async () => "/bin/engram",
        probeMcp: async () => ({ ok: false, reason: "timeout" }),
      },
    );

    const text = formatSetupReport(report, false);
    expect(text).toContain("[PASS] bun:");
    expect(text).toContain("[FAIL] mcp_handshake:");
    expect(text).toContain("fix:");
    expect(text).toContain("[ACTION] openbot_handoff:");

    const parsed = JSON.parse(formatSetupReport(report, true));
    expect(parsed.ok).toBe(false);
    expect(parsed.pinnedEngramVersion).toBe("3.9.0");
  });
});

describe("CLI setup dispatch", () => {
  test("returns structured JSON error and exit code 1 for invalid flag", async () => {
    const proc = Bun.spawn([process.execPath, CLI_PATH, "setup", "--json", "--bogus"], {
      stdout: "pipe",
      stderr: "pipe",
    });
    const stdout = await new Response(proc.stdout).text();
    const exitCode = await proc.exited;
    expect(exitCode).toBe(1);
    const parsed = JSON.parse(stdout);
    expect(parsed.ok).toBe(false);
    expect(parsed.error.code).toBe("ENGRAM_SETUP_INVALID_ARG");
  });
});

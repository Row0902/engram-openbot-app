import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  buildInitializeRequest,
  parseInitializeResponse,
  probeMcpServer,
} from "../src/mcp-probe.ts";

const tempDirs: string[] = [];

function writeMockServer(source: string): string {
  const dir = mkdtempSync(join(tmpdir(), "engram-probe-"));
  tempDirs.push(dir);
  const scriptPath = join(dir, "mock-mcp.ts");
  writeFileSync(scriptPath, source, "utf8");
  return scriptPath;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("buildInitializeRequest", () => {
  test("emits a newline-delimited JSON-RPC initialize request", () => {
    const raw = buildInitializeRequest();
    expect(raw.endsWith("\n")).toBe(true);
    const parsed = JSON.parse(raw.trim());
    expect(parsed.jsonrpc).toBe("2.0");
    expect(parsed.method).toBe("initialize");
    expect(parsed.params.protocolVersion).toBe("2024-11-05");
  });
});

describe("parseInitializeResponse", () => {
  test("accepts valid serverInfo response", () => {
    const outcome = parseInitializeResponse(
      JSON.stringify({ jsonrpc: "2.0", id: 1, result: { serverInfo: { name: "engram", version: "3.9.0" } } }),
    );
    expect(outcome).toEqual({ ok: true, server: { name: "engram", version: "3.9.0" } });
  });

  test("rejects malformed JSON, non-object JSON, and JSON-RPC errors", () => {
    expect(parseInitializeResponse("{bad").ok).toBe(false);
    expect(parseInitializeResponse("[]").ok).toBe(false);
    const rpcErr = parseInitializeResponse(
      JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: -32600, message: "boom" } }),
    );
    expect(rpcErr.ok).toBe(false);
    if (!rpcErr.ok) expect(rpcErr.reason).toContain("boom");
  });

  test("rejects missing result, missing serverInfo, and invalid version", () => {
    expect(parseInitializeResponse(JSON.stringify({ jsonrpc: "2.0", id: 1 })).ok).toBe(false);
    expect(parseInitializeResponse(JSON.stringify({ result: {} })).ok).toBe(false);
    expect(parseInitializeResponse(JSON.stringify({ result: { serverInfo: { name: "engram", version: 42 } } })).ok).toBe(
      false,
    );
  });
});

describe("probeMcpServer", () => {
  test("succeeds against a mock stdio MCP responder", async () => {
    const script = writeMockServer(
      `process.stdout.write('\\n' + JSON.stringify({ jsonrpc: '2.0', id: 1, result: { serverInfo: { name: 'engram', version: '3.9.0' } } }) + '\\n');\n`,
    );
    const outcome = await probeMcpServer(process.execPath, { args: [script], env: {} }, 3000);
    expect(outcome).toEqual({ ok: true, server: { name: "engram", version: "3.9.0" } });
  });

  test("fails when server writes malformed JSON", async () => {
    const script = writeMockServer(`process.stdout.write('not-json\\n');\n`);
    const outcome = await probeMcpServer(process.execPath, { args: [script], env: {} }, 3000);
    expect(outcome.ok).toBe(false);
  });

  test("fails when server exits before responding", async () => {
    const script = writeMockServer(`process.exit(0);\n`);
    const outcome = await probeMcpServer(process.execPath, { args: [script], env: {} }, 3000);
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.reason).toContain("closed stdout");
  });

  test("fails when server hangs past timeout", async () => {
    const script = writeMockServer(`setTimeout(() => {}, 10000);\n`);
    const outcome = await probeMcpServer(process.execPath, { args: [script], env: {} }, 250);
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.reason).toContain("timed out");
  });

  test("fails cleanly when binary cannot be spawned", async () => {
    const outcome = await probeMcpServer("/nonexistent/engram-openbot-missing-bin", { args: [], env: {} }, 1000);
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.reason).toContain("Could not spawn");
  });
});

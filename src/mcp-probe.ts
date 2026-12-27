import { DEFAULT_VERSION } from "./download.ts";
import type { Invocation } from "./invocation.ts";

export interface McpServerIdentity {
  readonly name: string;
  readonly version: string;
}

export type McpProbeOutcome =
  | { readonly ok: true; readonly server: McpServerIdentity }
  | { readonly ok: false; readonly reason: string };

export type McpProbePort = (binaryPath: string, invocation: Invocation) => Promise<McpProbeOutcome>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readNonEmptyString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  if (typeof value !== "string" || value.trim().length === 0) return null;
  return value;
}

export function buildInitializeRequest(): string {
  return (
    JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "engram-openbot-setup", version: DEFAULT_VERSION },
      },
    }) + "\n"
  );
}

export function parseInitializeResponse(rawLine: string): McpProbeOutcome {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawLine);
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    return { ok: false, reason: `Malformed JSON-RPC response: ${detail}` };
  }
  if (!isRecord(parsed)) {
    return { ok: false, reason: "MCP initialize response is not a JSON object." };
  }
  const rpcError = parsed["error"];
  if (isRecord(rpcError)) {
    const message = readNonEmptyString(rpcError, "message") ?? "unknown JSON-RPC error";
    return { ok: false, reason: `MCP server returned error: ${message}` };
  }
  const result = parsed["result"];
  if (!isRecord(result)) {
    return { ok: false, reason: "MCP initialize response is missing result." };
  }
  const serverIdentity = result["serverInfo"];
  if (!isRecord(serverIdentity)) {
    return { ok: false, reason: "MCP initialize response is missing result.serverInfo." };
  }
  const name = readNonEmptyString(serverIdentity, "name");
  const version = readNonEmptyString(serverIdentity, "version");
  if (name === null || version === null) {
    return { ok: false, reason: "MCP serverInfo must include non-empty name and version." };
  }
  return { ok: true, server: { name, version } };
}

function takeNonEmptyLine(buffer: string): { readonly line: string | null; readonly rest: string } {
  let rest = buffer;
  while (true) {
    const newlineIndex = rest.indexOf("\n");
    if (newlineIndex === -1) return { line: null, rest };
    const line = rest.slice(0, newlineIndex).trim();
    rest = rest.slice(newlineIndex + 1);
    if (line.length > 0) return { line, rest };
  }
}

async function readFirstJsonLine(
  stream: ReadableStream<Uint8Array>,
  timeoutMs: number,
  onTimeout: () => void,
): Promise<McpProbeOutcome> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let timedOut = false;
  let buffer = "";
  const timer = setTimeout(() => {
    timedOut = true;
    onTimeout();
    void reader.cancel();
  }, timeoutMs);

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (timedOut) return { ok: false, reason: `MCP initialize timed out after ${timeoutMs}ms.` };
      if (done) return { ok: false, reason: "MCP server closed stdout before responding." };
      buffer += decoder.decode(value, { stream: true });
      const extracted = takeNonEmptyLine(buffer);
      buffer = extracted.rest;
      if (extracted.line !== null) return parseInitializeResponse(extracted.line);
    }
  } finally {
    clearTimeout(timer);
    reader.releaseLock();
  }
}

/**
 * Spawns the resolved Engram binary with stdio MCP args, sends one JSON-RPC
 * `initialize` request, verifies `result.serverInfo`, and terminates the child.
 */
export async function probeMcpServer(
  binaryPath: string,
  invocation: Invocation,
  timeoutMs = 15_000,
): Promise<McpProbeOutcome> {
  let child: Bun.Subprocess<"pipe", "pipe", "pipe">;
  try {
    child = Bun.spawn([binaryPath, ...invocation.args], {
      stdin: "pipe",
      stdout: "pipe",
      stderr: "pipe",
      env: invocation.env,
    });
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    return { ok: false, reason: `Could not spawn MCP server: ${detail}` };
  }

  try {
    child.stdin.write(buildInitializeRequest());
    await child.stdin.flush();
    return await readFirstJsonLine(child.stdout, timeoutMs, () => child.kill());
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    return { ok: false, reason: `MCP initialize probe failed: ${detail}` };
  } finally {
    child.kill();
    await child.exited;
  }
}

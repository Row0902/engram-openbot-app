import { resolveEngramBinary } from "./binary.ts";
import { DEFAULT_VERSION } from "./download.ts";
import { buildInvocation, DEFAULT_PROJECT } from "./invocation.ts";
import { probeMcpServer, type McpProbePort } from "./mcp-probe.ts";
import type { SetupOptions } from "./setup-options.ts";

export type SetupStepId = "bun" | "engram_binary" | "mcp_handshake" | "openbot_handoff";
export type SetupStepStatus = "pass" | "fail" | "action_required";

export interface SetupStep {
  readonly id: SetupStepId;
  readonly status: SetupStepStatus;
  readonly detail: string;
  readonly fix?: string;
}

export interface OpenBotMcpConfig {
  readonly name: "engram";
  readonly transport: "stdio";
  readonly command: "bunx";
  readonly args: readonly string[];
  readonly env?: Readonly<Record<string, string>>;
}

export interface SetupReport {
  readonly ok: boolean;
  readonly pinnedEngramVersion: string;
  readonly steps: readonly SetupStep[];
  readonly mcpConfig: OpenBotMcpConfig;
  readonly nextSteps: readonly string[];
}

export interface SetupPorts {
  readonly detectBunVersion: () => string | null;
  readonly resolveBinary: () => Promise<string>;
  readonly probeMcp: McpProbePort;
}

const STATUS_LABELS: Readonly<Record<SetupStepStatus, string>> = {
  pass: "PASS",
  fail: "FAIL",
  action_required: "ACTION",
};

function defaultDetectBunVersion(): string | null {
  return typeof Bun.version === "string" && Bun.version.length > 0 ? Bun.version : null;
}

export function buildOpenBotMcpConfig(options: SetupOptions): OpenBotMcpConfig {
  const customEnv: Record<string, string> = {};
  if (options.profile === "core") customEnv["ENGRAM_PROFILE"] = "core";
  if (options.project !== DEFAULT_PROJECT) customEnv["ENGRAM_PROJECT"] = options.project;

  const base: OpenBotMcpConfig = {
    name: "engram",
    transport: "stdio",
    command: "bunx",
    args: ["engram-openbot"],
  };
  if (Object.keys(customEnv).length === 0) return base;
  return { ...base, env: customEnv };
}

function checkBunStep(detectBunVersion: () => string | null): SetupStep {
  const version = detectBunVersion();
  if (version === null) {
    return {
      id: "bun",
      status: "fail",
      detail: "Bun runtime was not detected.",
      fix: "Install Bun from https://bun.sh/install and re-run setup.",
    };
  }
  return { id: "bun", status: "pass", detail: `Bun ${version} is available.` };
}

async function resolveBinaryStep(
  resolveBinary: () => Promise<string>,
): Promise<{ readonly step: SetupStep; readonly binaryPath: string | null }> {
  try {
    const binaryPath = await resolveBinary();
    return {
      step: { id: "engram_binary", status: "pass", detail: `Resolved Engram binary at ${binaryPath}.` },
      binaryPath,
    };
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    return {
      step: {
        id: "engram_binary",
        status: "fail",
        detail,
        fix: "Verify network access to GitHub Releases or set ENGRAM_BIN to an existing engram binary.",
      },
      binaryPath: null,
    };
  }
}

async function probeHandshakeStep(
  binaryPath: string | null,
  options: SetupOptions,
  env: NodeJS.ProcessEnv,
  probeMcp: McpProbePort,
): Promise<SetupStep> {
  if (binaryPath === null) {
    return {
      id: "mcp_handshake",
      status: "fail",
      detail: "Skipped because Engram binary was not resolved.",
      fix: "Fix the engram_binary step and re-run setup.",
    };
  }
  const probeEnv: NodeJS.ProcessEnv = { ...env, ENGRAM_PROJECT: options.project };
  if (options.profile === "core") probeEnv["ENGRAM_PROFILE"] = "core";
  const invocation = buildInvocation([], probeEnv);
  const outcome = await probeMcp(binaryPath, invocation);
  if (!outcome.ok) {
    return {
      id: "mcp_handshake",
      status: "fail",
      detail: outcome.reason,
      fix: "Check that the resolved engram binary supports `engram mcp` and can open ENGRAM_DATA_DIR.",
    };
  }
  return {
    id: "mcp_handshake",
    status: "pass",
    detail: `MCP initialize succeeded with serverInfo: ${outcome.server.name} ${outcome.server.version}.`,
  };
}

function buildHandoffStep(): SetupStep {
  return {
    id: "openbot_handoff",
    status: "action_required",
    detail: "OpenBot configuration is not modified automatically. Register mcpConfig in OpenBot manually.",
  };
}

/**
 * Verifies Bun, resolves and checks the pinned Engram binary, probes the MCP
 * stdio handshake, and returns a manual OpenBot configuration handoff report.
 */
export async function runSetup(
  options: SetupOptions,
  env: NodeJS.ProcessEnv = process.env,
  portOverrides: Partial<SetupPorts> = {},
): Promise<SetupReport> {
  const ports: SetupPorts = {
    detectBunVersion: portOverrides.detectBunVersion ?? defaultDetectBunVersion,
    resolveBinary: portOverrides.resolveBinary ?? (() => resolveEngramBinary({ env })),
    probeMcp: portOverrides.probeMcp ?? probeMcpServer,
  };

  const bunStep = checkBunStep(ports.detectBunVersion);
  const { step: binaryStep, binaryPath } = await resolveBinaryStep(ports.resolveBinary);
  const probeStep = await probeHandshakeStep(binaryPath, options, env, ports.probeMcp);
  const handoffStep = buildHandoffStep();
  const steps: readonly SetupStep[] = [bunStep, binaryStep, probeStep, handoffStep];

  return {
    ok: steps.every((step) => step.status !== "fail"),
    pinnedEngramVersion: DEFAULT_VERSION,
    steps,
    mcpConfig: buildOpenBotMcpConfig(options),
    nextSteps: [
      "Add the mcpConfig entry to OpenBot as a stdio MCP server (or install from the Marketplace once merged).",
      "In each OpenBot agent's settings, set Memory -> Off so Engram becomes the sole memory store.",
      "Save a fact with one agent and ask another agent to search for it to confirm shared recall.",
    ],
  };
}

export function formatSetupReport(report: SetupReport, json: boolean): string {
  if (json) return JSON.stringify(report, null, 2);

  const lines: string[] = [`engram-openbot setup (pinned Engram ${report.pinnedEngramVersion})`];
  for (const step of report.steps) {
    lines.push(`[${STATUS_LABELS[step.status]}] ${step.id}: ${step.detail}`);
    if (step.fix !== undefined) lines.push(`  fix: ${step.fix}`);
  }
  lines.push("");
  lines.push("OpenBot MCP config:");
  lines.push(JSON.stringify(report.mcpConfig, null, 2));
  lines.push("");
  lines.push("Next steps:");
  report.nextSteps.forEach((instruction, index) => {
    lines.push(`${index + 1}. ${instruction}`);
  });
  return lines.join("\n");
}

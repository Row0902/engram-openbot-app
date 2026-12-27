#!/usr/bin/env bun
import { spawn } from "node:child_process";
import { resolveEngramBinary } from "./binary.ts";
import { buildInvocation } from "./invocation.ts";
import { parseSetupArgs, SetupArgumentError } from "./setup-options.ts";
import { formatSetupReport, runSetup } from "./setup.ts";

const SIGNAL_NUMBERS: Readonly<Record<string, number>> = {
  SIGHUP: 1,
  SIGINT: 2,
  SIGQUIT: 3,
  SIGABRT: 6,
  SIGKILL: 9,
  SIGSEGV: 11,
  SIGPIPE: 13,
  SIGALRM: 14,
  SIGTERM: 15,
};

function signalExitCode(signal: NodeJS.Signals | null): number | null {
  if (signal === null) return null;
  return 128 + (SIGNAL_NUMBERS[signal] ?? 0);
}

function reportError(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`engram-openbot: ${message}`);
  process.exitCode = 1;
}

function writeStdout(line: string): void {
  process.stdout.write(`${line}\n`);
}

async function runSetupCommand(args: readonly string[]): Promise<void> {
  const wantsJson = args.includes("--json");
  try {
    const options = parseSetupArgs(args, process.env);
    const report = await runSetup(options, process.env);
    writeStdout(formatSetupReport(report, options.json));
    process.exitCode = report.ok ? 0 : 1;
  } catch (error) {
    if (wantsJson && error instanceof SetupArgumentError) {
      writeStdout(JSON.stringify({ ok: false, error: { code: error.code, message: error.message } }, null, 2));
      process.exitCode = 1;
      return;
    }
    reportError(error);
  }
}

async function runMcpLauncher(args: readonly string[]): Promise<void> {
  try {
    const invocation = buildInvocation(args, process.env);
    const binary = await resolveEngramBinary();
    const child = spawn(binary, invocation.args, { stdio: "inherit", env: invocation.env });
    const forward = (signal: NodeJS.Signals): void => {
      if (child.exitCode === null && child.signalCode === null) child.kill(signal);
    };
    process.on("SIGINT", () => forward("SIGINT"));
    process.on("SIGTERM", () => forward("SIGTERM"));
    child.on("error", reportError);
    child.on("exit", (code, signal) => {
      process.exitCode = signalExitCode(signal) ?? code ?? 1;
    });
  } catch (error) {
    reportError(error);
  }
}

async function run(): Promise<void> {
  const args = process.argv.slice(2);
  if (args[0] === "setup") {
    await runSetupCommand(args.slice(1));
    return;
  }
  await runMcpLauncher(args);
}

await run();

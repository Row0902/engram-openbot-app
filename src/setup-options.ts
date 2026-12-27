import { DEFAULT_PROJECT } from "./invocation.ts";

export type SetupProfile = "agent" | "core";

export interface SetupOptions {
  readonly json: boolean;
  readonly profile: SetupProfile;
  readonly project: string;
}

export class SetupArgumentError extends Error {
  readonly code = "ENGRAM_SETUP_INVALID_ARG";

  constructor(detail: string) {
    super(
      `Invalid setup argument: ${detail}. Supported flags: --json, --profile=agent|core, --project=<name>.`,
    );
    this.name = "SetupArgumentError";
  }
}

const VALID_PROFILES: Readonly<Record<string, SetupProfile>> = {
  agent: "agent",
  core: "core",
};

function parseProfile(value: string): SetupProfile {
  const profile = VALID_PROFILES[value];
  if (profile === undefined) {
    throw new SetupArgumentError(`expected profile "agent" or "core", got "${value}"`);
  }
  return profile;
}

function requireProject(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new SetupArgumentError("--project requires a non-empty value");
  }
  return trimmed;
}

function takeNextValue(args: readonly string[], index: number, flag: string): string {
  const next = args[index + 1];
  if (next === undefined || next.startsWith("--")) {
    throw new SetupArgumentError(`${flag} requires a value`);
  }
  return next;
}

function initialProject(env: NodeJS.ProcessEnv): string {
  const fromEnv = env["ENGRAM_PROJECT"]?.trim();
  return fromEnv !== undefined && fromEnv.length > 0 ? fromEnv : DEFAULT_PROJECT;
}

/**
 * Parses CLI flags and environment defaults for `engram-openbot setup`.
 */
export function parseSetupArgs(args: readonly string[], env: NodeJS.ProcessEnv): SetupOptions {
  let json = false;
  let profile: SetupProfile = env["ENGRAM_PROFILE"] === "core" ? "core" : "agent";
  let project = initialProject(env);

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];
    if (token === undefined) continue;
    if (token === "--json") {
      json = true;
      continue;
    }
    if (token.startsWith("--profile=")) {
      profile = parseProfile(token.slice("--profile=".length));
      continue;
    }
    if (token === "--profile") {
      profile = parseProfile(takeNextValue(args, index, "--profile"));
      index += 1;
      continue;
    }
    if (token.startsWith("--project=")) {
      project = requireProject(token.slice("--project=".length));
      continue;
    }
    if (token === "--project") {
      project = requireProject(takeNextValue(args, index, "--project"));
      index += 1;
      continue;
    }
    throw new SetupArgumentError(`unknown flag "${token}"`);
  }

  return { json, profile, project };
}

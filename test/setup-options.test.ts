import { describe, expect, test } from "bun:test";
import { parseSetupArgs, SetupArgumentError } from "../src/setup-options.ts";

function errorCode(error: unknown): unknown {
  return error instanceof Error ? Reflect.get(error, "code") : undefined;
}

function captureError(run: () => unknown): unknown {
  try {
    run();
    return undefined;
  } catch (error) {
    return error;
  }
}

describe("parseSetupArgs", () => {
  test("uses default options when no flags or env vars are set", () => {
    expect(parseSetupArgs([], {})).toEqual({
      json: false,
      profile: "agent",
      project: "openbot",
    });
  });

  test("inherits ENGRAM_PROFILE=core and ENGRAM_PROJECT from env", () => {
    expect(parseSetupArgs([], { ENGRAM_PROFILE: "core", ENGRAM_PROJECT: "team-a" })).toEqual({
      json: false,
      profile: "core",
      project: "team-a",
    });
  });

  test("treats non-core ENGRAM_PROFILE as agent and blank ENGRAM_PROJECT as openbot", () => {
    expect(parseSetupArgs([], { ENGRAM_PROFILE: "agent", ENGRAM_PROJECT: "   " })).toEqual({
      json: false,
      profile: "agent",
      project: "openbot",
    });
  });

  test("parses equals and space forms of --profile and --project with --json", () => {
    expect(parseSetupArgs(["--json", "--profile=core", "--project=alpha"], {})).toEqual({
      json: true,
      profile: "core",
      project: "alpha",
    });
    expect(parseSetupArgs(["--profile", "agent", "--project", "beta"], { ENGRAM_PROFILE: "core" })).toEqual({
      json: false,
      profile: "agent",
      project: "beta",
    });
  });

  test("rejects invalid profile values", () => {
    const caught = captureError(() => parseSetupArgs(["--profile=admin"], {}));
    expect(caught).toBeInstanceOf(SetupArgumentError);
    expect(errorCode(caught)).toBe("ENGRAM_SETUP_INVALID_ARG");
  });

  test("rejects missing flag values and empty project", () => {
    const missingProfile = captureError(() => parseSetupArgs(["--profile"], {}));
    const flagAsValue = captureError(() => parseSetupArgs(["--project", "--json"], {}));
    const emptyProject = captureError(() => parseSetupArgs(["--project=   "], {}));
    for (const caught of [missingProfile, flagAsValue, emptyProject]) {
      expect(caught).toBeInstanceOf(SetupArgumentError);
      expect(errorCode(caught)).toBe("ENGRAM_SETUP_INVALID_ARG");
    }
  });

  test("rejects unknown flags", () => {
    const caught = captureError(() => parseSetupArgs(["--bogus"], {}));
    expect(caught).toBeInstanceOf(SetupArgumentError);
    expect(errorCode(caught)).toBe("ENGRAM_SETUP_INVALID_ARG");
  });
});

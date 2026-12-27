import { describe, expect, test } from "bun:test";
import { buildInvocation, DEFAULT_PROJECT, DEFAULT_TOOLS_ARG } from "../src/invocation.ts";

describe("buildInvocation", () => {
  test("no args adds mcp, --tools=agent and the openbot project", () => {
    const result = buildInvocation([], {});
    expect(result.args).toEqual(["mcp", DEFAULT_TOOLS_ARG]);
    expect(result.args).toEqual(["mcp", "--tools=agent"]);
    expect(result.env["ENGRAM_PROJECT"]).toBe(DEFAULT_PROJECT);
    expect(result.env["ENGRAM_PROJECT"]).toBe("openbot");
  });

  test("explicit --tools is passed through", () => {
    const result = buildInvocation(["--tools=all"], {});
    expect(result.args).toEqual(["mcp", "--tools=all"]);
  });

  test("existing ENGRAM_PROJECT is preserved", () => {
    const result = buildInvocation([], { ENGRAM_PROJECT: "custom" });
    expect(result.env["ENGRAM_PROJECT"]).toBe("custom");
  });

  test("--project argument suppresses the default project", () => {
    const result = buildInvocation(["--project", "x"], {});
    expect(result.env["ENGRAM_PROJECT"]).toBeUndefined();
    expect(result.args).toEqual(["mcp", "--project", "x", "--tools=agent"]);
  });

  test("explicit --tools=core is passed through", () => {
    const result = buildInvocation(["--tools=core"], {});
    expect(result.args).toEqual(["mcp", "--tools=core"]);
  });

  test("ENGRAM_PROFILE=core is forwarded without changing default --tools=agent", () => {
    const result = buildInvocation([], { ENGRAM_PROFILE: "core" });
    expect(result.args).toEqual(["mcp", "--tools=agent"]);
    expect(result.env["ENGRAM_PROFILE"]).toBe("core");
  });
});

export const DEFAULT_PROJECT = "openbot";
export const DEFAULT_TOOLS_ARG = "--tools=agent";

export interface Invocation {
  readonly args: string[];
  readonly env: Record<string, string>;
}

function hasArgument(args: readonly string[], flag: string): boolean {
  return args.some((arg) => arg === flag || arg.startsWith(`${flag}=`));
}

/**
 * Builds the arguments and environment for `engram mcp`.
 * CLI arguments are passed through to `engram mcp`; `--tools=agent` is appended
 * when the caller gave no `--tools`; `ENGRAM_PROJECT` defaults to `openbot` when
 * neither the variable nor a `--project` argument names a project.
 */
export function buildInvocation(cliArgs: readonly string[], baseEnv: NodeJS.ProcessEnv): Invocation {
  const args = ["mcp", ...cliArgs];
  if (!hasArgument(cliArgs, "--tools")) args.push(DEFAULT_TOOLS_ARG);

  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(baseEnv)) {
    if (value !== undefined) env[key] = value;
  }
  const project = env["ENGRAM_PROJECT"];
  if ((project === undefined || project.length === 0) && !hasArgument(cliArgs, "--project")) {
    env["ENGRAM_PROJECT"] = DEFAULT_PROJECT;
  }
  return { args, env };
}

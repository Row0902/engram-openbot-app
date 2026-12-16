import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_VERSION } from "../src/download.ts";

const ROOT = join(import.meta.dir, "..");
const LISTING_PATH = join(ROOT, "marketplace", "plugin-catalog", "plugins", "engram", "plugin.json");
const SECRET_PATTERN =
  /(ghp_[A-Za-z0-9]{8,}|github_pat_[A-Za-z0-9_]{8,}|sk-(?:live|test|proj)-[A-Za-z0-9]{8,}|xox[bpas]-[A-Za-z0-9-]{8,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|phx_[A-Za-z0-9]{8,}|re_[A-Za-z0-9]{8,})/u;
const CATEGORIES = [
  "productivity",
  "documents",
  "design",
  "research",
  "data-analytics",
  "automation",
  "coding",
  "other",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isHttpsOrNull(value: unknown): boolean {
  if (value === null) return true;
  if (typeof value !== "string") return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function readListing(): { readonly text: string; readonly json: unknown } {
  const text = readFileSync(LISTING_PATH, "utf8");
  return { text, json: JSON.parse(text) };
}

function findPluginJson(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...findPluginJson(full));
    else if (entry.isFile() && entry.name === "plugin.json") found.push(full);
  }
  return found;
}

describe("OpenBot plugin listing", () => {
  test("identity fields and category are valid", () => {
    const { json } = readListing();
    expect(isRecord(json)).toBe(true);
    if (!isRecord(json)) return;
    expect(json["slug"]).toBe("engram");
    for (const field of ["name", "tagline", "description", "creatorName", "version"]) {
      expect(isNonEmptyString(json[field])).toBe(true);
    }
    const category = json["category"];
    expect(typeof category).toBe("string");
    if (typeof category === "string") expect(CATEGORIES.includes(category)).toBe(true);
  });

  test("link fields are present and https or null", () => {
    const { json } = readListing();
    expect(isRecord(json)).toBe(true);
    if (!isRecord(json)) return;
    for (const field of ["iconUrl", "websiteUrl", "privacyPolicyUrl", "termsUrl"]) {
      expect(Object.hasOwn(json, field)).toBe(true);
      expect(isHttpsOrNull(json[field])).toBe(true);
    }
  });

  test("prompts have 1..8 non-empty id/text entries", () => {
    const { json } = readListing();
    if (!isRecord(json)) return;
    const prompts = json["prompts"];
    expect(Array.isArray(prompts)).toBe(true);
    if (!Array.isArray(prompts)) return;
    expect(prompts.length).toBeGreaterThanOrEqual(1);
    expect(prompts.length).toBeLessThanOrEqual(8);
    for (const prompt of prompts) {
      expect(isRecord(prompt)).toBe(true);
      if (!isRecord(prompt)) continue;
      expect(isNonEmptyString(prompt["id"])).toBe(true);
      expect(isNonEmptyString(prompt["text"])).toBe(true);
    }
  });

  test("apps and stdio server match the launcher contract", () => {
    const { json } = readListing();
    if (!isRecord(json)) return;
    const apps = json["apps"];
    expect(Array.isArray(apps)).toBe(true);
    if (!Array.isArray(apps)) return;
    expect(apps.length).toBe(1);
    const app = apps[0];
    expect(isRecord(app)).toBe(true);
    if (!isRecord(app)) return;
    for (const field of ["id", "name", "description"]) {
      expect(isNonEmptyString(app[field])).toBe(true);
    }
    expect(isHttpsOrNull(app["iconUrl"])).toBe(true);
    const server = app["server"];
    expect(isRecord(server)).toBe(true);
    if (!isRecord(server)) return;
    expect(server["transport"]).toBe("stdio");
    expect(server["command"]).toBe("bunx");
    expect(server["args"]).toEqual(["engram-openbot"]);
    expect(server["name"]).toBe("engram");
    expect("workingDirectory" in server).toBe(false);
    expect("env" in server).toBe(false);
  });

  test("skills is empty", () => {
    const { json } = readListing();
    if (!isRecord(json)) return;
    const skills = json["skills"];
    expect(Array.isArray(skills)).toBe(true);
    if (Array.isArray(skills)) expect(skills.length).toBe(0);
  });

  test("listing text has no secrets or value fields", () => {
    const { text } = readListing();
    expect(SECRET_PATTERN.test(text)).toBe(false);
    expect(/"value"\s*:/u.test(text)).toBe(false);
  });

  test("pinned release version is 3.7.2", () => {
    expect(DEFAULT_VERSION).toBe("3.7.2");
  });

  test("deploy copies of plugin.json are byte-identical", () => {
    const listing = readFileSync(LISTING_PATH);
    for (const copy of findPluginJson(join(ROOT, "deploy"))) {
      expect(readFileSync(copy).equals(listing)).toBe(true);
    }
  });
});

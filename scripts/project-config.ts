import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

export type ProjectCommand = {
  id: string;
  executable: string;
  args: string[];
  required?: boolean;
};

export type ProjectConfig = {
  version: 1;
  project: {
    name: string;
    architecture: string;
  };
  environment?: {
    file?: string;
    requiredVariables?: string[];
  };
  application?: {
    healthUrl?: string;
    waitForHealthMs?: number;
  };
  database?: {
    provider: string;
    urlVariable?: string;
    localOnly?: boolean;
    migrationStatus?: ProjectCommand;
  };
  browser?: {
    required?: boolean;
    testFramework?: string;
    executablePathEnvironmentVariable?: string;
    disableVideoWithoutFfmpeg?: boolean;
  };
  preflight?: {
    commands: ProjectCommand[];
  };
  verification: {
    commands: ProjectCommand[];
    finalBuild?: ProjectCommand;
  };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertString(value: unknown, path: string) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${path} must be a non-empty string.`);
  }
}

function assertStringArray(value: unknown, path: string) {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error(`${path} must be an array of strings.`);
  }
}

function validateCommand(value: unknown, path: string): asserts value is ProjectCommand {
  if (!isRecord(value)) {
    throw new Error(`${path} must be an object.`);
  }
  assertString(value.id, `${path}.id`);
  assertString(value.executable, `${path}.executable`);
  assertStringArray(value.args, `${path}.args`);
  if (value.required !== undefined && typeof value.required !== "boolean") {
    throw new Error(`${path}.required must be a boolean.`);
  }
}

export async function loadProjectConfig(root: string): Promise<{ config: ProjectConfig; path: string }> {
  const path = join(root, ".ai-loop", "project.json");
  if (!existsSync(path)) {
    throw new Error(
      "Missing .ai-loop/project.json. Add a project configuration before starting the feature loop.",
    );
  }

  let raw: unknown;
  try {
    raw = JSON.parse(await readFile(path, "utf8"));
  } catch {
    throw new Error(".ai-loop/project.json must contain valid JSON.");
  }
  if (!isRecord(raw) || raw.version !== 1 || !isRecord(raw.project) || !isRecord(raw.verification)) {
    throw new Error(".ai-loop/project.json must use version 1 and include project and verification objects.");
  }
  assertString(raw.project.name, "project.name");
  assertString(raw.project.architecture, "project.architecture");
  if (!Array.isArray(raw.verification.commands) || raw.verification.commands.length === 0) {
    throw new Error("verification.commands must contain at least one command.");
  }
  raw.verification.commands.forEach((item, index) => validateCommand(item, `verification.commands[${index}]`));
  if (raw.verification.finalBuild !== undefined) {
    validateCommand(raw.verification.finalBuild, "verification.finalBuild");
  }
  if (raw.environment !== undefined) {
    if (!isRecord(raw.environment)) throw new Error("environment must be an object.");
    if (raw.environment.file !== undefined) assertString(raw.environment.file, "environment.file");
    if (raw.environment.requiredVariables !== undefined) {
      assertStringArray(raw.environment.requiredVariables, "environment.requiredVariables");
    }
  }
  if (raw.application !== undefined) {
    if (!isRecord(raw.application)) throw new Error("application must be an object.");
    if (raw.application.healthUrl !== undefined) assertString(raw.application.healthUrl, "application.healthUrl");
    if (raw.application.waitForHealthMs !== undefined) {
      const waitForHealthMs = raw.application.waitForHealthMs;
      if (typeof waitForHealthMs !== "number" || !Number.isInteger(waitForHealthMs) || waitForHealthMs < 0) {
        throw new Error("application.waitForHealthMs must be a non-negative integer.");
      }
    }
  }
  if (raw.database !== undefined) {
    if (!isRecord(raw.database)) throw new Error("database must be an object.");
    assertString(raw.database.provider, "database.provider");
    if (raw.database.urlVariable !== undefined) assertString(raw.database.urlVariable, "database.urlVariable");
    if (raw.database.localOnly !== undefined && typeof raw.database.localOnly !== "boolean") {
      throw new Error("database.localOnly must be a boolean.");
    }
    if (raw.database.migrationStatus !== undefined) validateCommand(raw.database.migrationStatus, "database.migrationStatus");
  }
  if (raw.browser !== undefined) {
    if (!isRecord(raw.browser)) throw new Error("browser must be an object.");
    if (raw.browser.required !== undefined && typeof raw.browser.required !== "boolean") throw new Error("browser.required must be a boolean.");
    if (raw.browser.testFramework !== undefined) assertString(raw.browser.testFramework, "browser.testFramework");
    if (raw.browser.executablePathEnvironmentVariable !== undefined) assertString(raw.browser.executablePathEnvironmentVariable, "browser.executablePathEnvironmentVariable");
    if (raw.browser.disableVideoWithoutFfmpeg !== undefined && typeof raw.browser.disableVideoWithoutFfmpeg !== "boolean") {
      throw new Error("browser.disableVideoWithoutFfmpeg must be a boolean.");
    }
  }
  if (raw.preflight !== undefined) {
    if (!isRecord(raw.preflight) || !Array.isArray(raw.preflight.commands)) {
      throw new Error("preflight.commands must be an array of commands.");
    }
    raw.preflight.commands.forEach((item, index) => validateCommand(item, `preflight.commands[${index}]`));
  }

  return { config: raw as ProjectConfig, path: resolve(path) };
}

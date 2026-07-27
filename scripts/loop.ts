import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";

type RunStatus = "completed" | "blocked" | "needs_human_review" | "failed";

type PlanStep = {
  id: string;
  title: string;
  instructions: string;
  dependsOn: string[];
  successCriteria: string[];
  mayChangeDatabase: boolean;
};

type FeaturePlan = {
  summary: string;
  acceptanceCriteria: string[];
  steps: PlanStep[];
};

type AgentResult = {
  status: "completed" | "blocked" | "needs_changes";
  summary: string;
  evidence: string[];
  needsHumanReview: boolean;
};

type CommandResult = {
  command: string;
  exitCode: number;
  outputFile: string;
};

type RunContext = {
  root: string;
  runDirectory: string;
  eventsFile: string;
  feature: string;
  baseRevision: string;
  branch: string;
};

class HumanReviewRequired extends Error {}

const baseUrl = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const maxStepAttempts = 2;

type CliOptions = {
  feature: string;
  planFile?: string;
};

async function parseOptions(args: string[]): Promise<CliOptions> {
  let planFile: string | undefined;
  const planFileEquals = args.find((arg) => arg.startsWith("--plan-file="));
  if (planFileEquals) {
    planFile = planFileEquals.slice("--plan-file=".length).trim();
  } else {
    const planFileIndex = args.indexOf("--plan-file");
    if (planFileIndex !== -1) {
      planFile = args[planFileIndex + 1]?.trim();
    }
  }

  const featureFileEquals = args.find((arg) => arg.startsWith("--feature-file="));
  if (featureFileEquals) {
    const featureFile = featureFileEquals.slice("--feature-file=".length).trim();
    if (!featureFile) {
      throw new Error("--feature-file requires a path.");
    }
    return {
      feature: (await readFile(resolve(featureFile), "utf8")).trim(),
      planFile,
    };
  }

  const featureFileIndex = args.indexOf("--feature-file");
  if (featureFileIndex !== -1) {
    const featureFile = args[featureFileIndex + 1]?.trim();
    if (!featureFile) {
      throw new Error("--feature-file requires a path.");
    }
    return {
      feature: (await readFile(resolve(featureFile), "utf8")).trim(),
      planFile,
    };
  }

  const inlineFeature = args.find((arg) => arg.startsWith("--feature="));
  if (inlineFeature) {
    const feature = inlineFeature.slice("--feature=".length).trim();
    if (feature) {
      return { feature, planFile };
    }
  }

  const featureIndex = args.indexOf("--feature");
  if (featureIndex === -1 || !args[featureIndex + 1]?.trim()) {
    throw new Error(
      'Usage: npm run loop -- --feature "Describe the feature to build" [--plan-file .ai-loop/runs/.../plan.json]',
    );
  }

  const stopAt = args.findIndex((arg, index) => index > featureIndex && arg.startsWith("--plan-file"));
  const featureArgs = stopAt === -1 ? args.slice(featureIndex + 1) : args.slice(featureIndex + 1, stopAt);
  return { feature: featureArgs.join(" ").trim(), planFile };
}

function command(name: string) {
  return process.platform === "win32" ? `${name}.cmd` : name;
}

function runId() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function slug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 48) || "feature";
}

async function appendEvent(context: RunContext, type: string, data: Record<string, unknown> = {}) {
  await appendFile(
    context.eventsFile,
    `${JSON.stringify({ timestamp: new Date().toISOString(), type, ...data })}\n`,
    "utf8",
  );
}

async function runProcess(
  context: RunContext,
  label: string,
  executable: string,
  args: string[],
  cwd = context.root,
  environment = process.env,
  input?: string,
) {
  const outputFile = join(context.runDirectory, `${label}.log`);
  await appendEvent(context, "command_started", { label, executable, args, cwd });

  const result = await new Promise<CommandResult>((resolvePromise, rejectPromise) => {
    const runsThroughCmd = process.platform === "win32" && /\.(cmd|bat)$/i.test(executable);
    const stdio: ["ignore" | "pipe", "pipe", "pipe"] = [input === undefined ? "ignore" : "pipe", "pipe", "pipe"];
    const child = runsThroughCmd
      ? spawn(process.env.ComSpec ?? "cmd.exe", ["/d", "/s", "/c", executable, ...args], {
          cwd,
          env: environment,
          shell: false,
          stdio,
          windowsHide: true,
        })
      : spawn(executable, args, {
          cwd,
          env: environment,
          shell: false,
          stdio,
          windowsHide: true,
        });
    let output = "";

    if (input !== undefined) {
      child.stdin?.end(input);
    }

    const capture = (chunk: Buffer) => {
      const text = chunk.toString();
      output += text;
      for (const line of text.split(/\r?\n/)) {
        if (line.trim()) {
          void appendEvent(context, "command_output", { label, line });
        }
      }
    };

    child.stdout?.on("data", capture);
    child.stderr?.on("data", capture);
    child.on("error", rejectPromise);
    child.on("close", async (code) => {
      await writeFile(outputFile, output, "utf8");
      resolvePromise({ command: `${executable} ${args.join(" ")}`, exitCode: code ?? 1, outputFile });
    });
  });

  await appendEvent(context, "command_finished", { label, ...result });
  return result;
}

async function git(context: RunContext, label: string, args: string[]) {
  return runProcess(context, label, "git", args);
}

async function gitOutput(context: RunContext, label: string, args: string[]) {
  const result = await git(context, label, args);
  if (result.exitCode !== 0) {
    throw new Error(`Git command failed: ${result.command}. See ${result.outputFile}`);
  }
  return (await readFile(result.outputFile, "utf8")).trim();
}

async function assertPreflight(context: RunContext) {
  const status = await gitOutput(context, "preflight-status", ["status", "--porcelain"]);
  if (status) {
    throw new HumanReviewRequired(
      "The repository is not clean. Commit, stash, or discard existing changes before starting a managed feature run.",
    );
  }

  if (!existsSync(join(context.root, ".env"))) {
    throw new HumanReviewRequired(
      "Missing .env. Copy .env.example to .env and configure the local PostgreSQL URL before running the loop.",
    );
  }

  const envFile = await readFile(join(context.root, ".env"), "utf8");
  const databaseUrl = envFile.match(/^DATABASE_URL=["']?([^"'\r\n]+)["']?/m)?.[1];
  if (!databaseUrl) {
    throw new HumanReviewRequired("DATABASE_URL is missing from .env.");
  }

  const parsedUrl = new URL(databaseUrl);
  if (!new Set(["localhost", "127.0.0.1", "::1"]).has(parsedUrl.hostname)) {
    throw new HumanReviewRequired("The first version only permits a local DATABASE_URL.");
  }

  await waitForDevServer(context);
}

async function waitForDevServer(context: RunContext) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(baseUrl);
      if (response.ok) {
        await appendEvent(context, "development_server_ready", { baseUrl });
        return;
      }
    } catch {
      // The developer may still be starting the server.
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 1_000));
  }

  throw new HumanReviewRequired(`The development server did not become healthy at ${baseUrl} within 30 seconds.`);
}

function planPrompt(feature: string) {
  return `You are the planner in a local feature-delivery loop. Read AGENTS.md and the application files needed to plan this app feature without modifying files.

Requested app feature:
${feature}

Return only final JSON matching the supplied schema.

The requested app feature above is the concrete feature request. It is present and complete enough to plan. Do not say the feature request is missing. Do not add a clarify-feature step. If provider-console callback URLs or live OAuth secrets cannot be verified during planning, assume conventional local Next.js OAuth callback routes and make that a verifiable implementation note instead of blocking the plan.

The plan must be an implementation plan for the requested application feature itself. Do not return a plan for inspecting the repository, clarifying the feature, starting the loop, planning the feature, implementing generic steps, verifying generically, hardening the orchestrator, or committing. The orchestrator has already handled run setup.

Treat scripts/loop.ts, docs/orchestrator-design.md, docs/agent-runtime-contract.md, schemas, and .ai-loop artifacts as policy/runtime context only, not as feature targets. Focus on app/, prisma/, tests/e2e/, package.json, and relevant Next.js docs under node_modules/next/dist/docs/.

For OAuth registration/login requests, the plan must include feature-specific steps for the Customer data model, OAuth provider/session integration, registration and login user flows, home/logout UI, and Playwright coverage.

Create a small, dependency-aware feature plan with concrete success criteria that mention the feature's domain objects and user-visible behavior. Every acceptance criterion must be objectively verifiable. Mark mayChangeDatabase true only if the step needs a Prisma schema or migration change. Do not include commits, pushes, deployments, destructive resets, production actions, or secret changes.`;
}

function implementationPrompt(context: RunContext, step: PlanStep, previousFailure?: string) {
  const changeExpectation = requiresRepositoryChange(step)
    ? "This assigned step is expected to change repository files. Do not return completed after only reading files or restating the plan."
    : "This assigned step may be read-only if the listed success criteria are fully evidenced.";

  return `You are the implementer in a local feature-delivery loop. Your job is to IMPLEMENT the assigned step, not merely summarize it.

First read AGENTS.md, CLAUDE.md, docs/orchestrator-design.md, and the feature plan at ${join(context.runDirectory, "plan.json")}. Then complete the assigned step below.

${changeExpectation}

Original feature request:
${context.feature}

Assigned step (${step.id}): ${step.title}
Instructions: ${step.instructions}
Success criteria:
${step.successCriteria.map((criterion) => `- ${criterion}`).join("\n")}

Work directly in the current repository. Make the smallest complete change, add focused tests, and preserve existing behavior. Do not commit, push, deploy, change secrets, run prisma migrate reset, use db push, or use destructive database operations. If a schema change is necessary, create a named Prisma migration for the local PostgreSQL database and verify it. The app is already running at ${baseUrl}; add Playwright coverage for user-visible behavior.
${previousFailure ? `\nThe previous verification failed. Fix these concrete failures before reporting completion:\n${previousFailure}` : ""}

Return only JSON matching the supplied schema. Set status to completed only after the assigned step's success criteria are actually satisfied. Set needsHumanReview to true if requirements are ambiguous, risky, or cannot be verified.`;
}

function reviewPrompt(context: RunContext, plan: FeaturePlan, verification: CommandResult[]) {
  return `You are the independent reviewer in a local feature-delivery loop. Read AGENTS.md, docs/orchestrator-design.md, the original feature request, plan, current diff, and verification logs. Do not modify files.

Feature request:
${context.feature}

Acceptance criteria:
${plan.acceptanceCriteria.map((criterion) => `- ${criterion}`).join("\n")}

Verification evidence files:
${verification.map((result) => `- ${result.outputFile} (exit ${result.exitCode})`).join("\n")}

Approve only if every criterion is evidenced and the change is safe. Require human review for ambiguity, untested behavior, unsafe migrations, missing evidence, or security concerns. Return only JSON matching the supplied schema.`;
}

async function invokeAgent(
  context: RunContext,
  role: string,
  sandbox: "read-only" | "workspace-write",
  prompt: string,
  schema: string,
) {
  const outputFile = join(context.runDirectory, `${role}.json`);
  const result = await runProcess(context, role, command("codex"), [
    "exec",
    "--json",
    "--sandbox",
    sandbox,
    "--cd",
    context.root,
    "--output-schema",
    schema,
    "--output-last-message",
    outputFile,
  ], context.root, process.env, prompt);

  if (result.exitCode !== 0 || !existsSync(outputFile)) {
    throw new HumanReviewRequired(`The ${role} agent did not complete. See ${result.outputFile}.`);
  }

  const head = await gitOutput(context, `${role}-head`, ["rev-parse", "HEAD"]);
  if (head !== context.baseRevision) {
    throw new HumanReviewRequired(`${role} created a commit. Managed agents must not commit independently.`);
  }

  try {
    return JSON.parse(await readFile(outputFile, "utf8")) as AgentResult | FeaturePlan;
  } catch {
    throw new HumanReviewRequired(`${role} returned invalid structured output. See ${outputFile}.`);
  }
}

const commonFeatureWords = new Set([
  "about",
  "account",
  "after",
  "allow",
  "alongwith",
  "backend",
  "build",
  "completion",
  "either",
  "existence",
  "feature",
  "following",
  "found",
  "login",
  "record",
  "register",
  "should",
  "successful",
  "their",
  "there",
  "user",
  "using",
  "would",
]);

const metaPlanStepIds = new Set([
  "clarify-feature",
  "prepare-run",
  "plan-feature",
  "implement-steps",
  "verify-and-review",
  "commit-result",
]);

function featureKeywords(feature: string) {
  return Array.from(new Set(feature.toLowerCase().match(/[a-z0-9]{5,}/g) ?? []))
    .filter((word) => !commonFeatureWords.has(word))
    .slice(0, 12);
}

function validatePlan(plan: FeaturePlan, feature: string) {
  const ids = new Set(plan.steps.map((step) => step.id));
  for (const step of plan.steps) {
    if (metaPlanStepIds.has(step.id)) {
      throw new HumanReviewRequired(`The planner returned a loop meta-plan instead of a feature implementation plan at step ${step.id}.`);
    }

    if (step.dependsOn.includes(step.id) || step.dependsOn.some((dependency) => !ids.has(dependency))) {
      throw new HumanReviewRequired(`The plan has invalid dependencies for step ${step.id}.`);
    }
  }

  const planText = JSON.stringify(plan).toLowerCase();
  const keywords = featureKeywords(feature);
  const matches = keywords.filter((keyword) => planText.includes(keyword));
  if (keywords.length >= 3 && matches.length < 3) {
    throw new HumanReviewRequired(
      `The planner returned a plan that is not specific to the feature. Matched keywords: ${matches.join(", ") || "none"}.`,
    );
  }
}

async function verify(context: RunContext, label: string) {
  const checks: Array<[string, string, string[]]> = [
    [`${label}-lint`, command("npm"), ["run", "lint"]],
    [`${label}-typecheck`, command("npm"), ["run", "typecheck"]],
    [`${label}-prisma-generate`, command("npm"), ["run", "db:generate"]],
    [`${label}-playwright`, command("npm"), ["run", "test:e2e"]],
  ];

  if (existsSync(join(context.root, "prisma", "migrations"))) {
    checks.splice(3, 0, [`${label}-prisma-status`, command("npm"), ["run", "db:migrate:status"]]);
  } else {
    await appendEvent(context, "verification_skipped", {
      check: "prisma-migrate-status",
      reason: "No Prisma migration directory exists yet.",
    });
  }

  const results: CommandResult[] = [];
  for (const [checkLabel, executable, args] of checks) {
    const environment = checkLabel.endsWith("-playwright")
      ? { ...process.env, AI_LOOP_ARTIFACT_DIR: join(context.runDirectory, "evidence", "playwright") }
      : process.env;
    const result = await runProcess(context, checkLabel, executable, args, context.root, environment);
    results.push(result);
    if (result.exitCode !== 0) {
      break;
    }
  }
  return results;
}

function failedChecks(results: CommandResult[]) {
  return results.filter((result) => result.exitCode !== 0);
}

function requiresRepositoryChange(step: PlanStep) {
  return !/^read-/.test(step.id) && !/^verify-/.test(step.id);
}

async function runStep(context: RunContext, step: PlanStep, schema: string) {
  for (let attempt = 1; attempt <= maxStepAttempts; attempt += 1) {
    const failure = attempt === 1 ? undefined : "Read the previous verification logs in the run directory and repair the failures.";
    const beforeStatus = await gitOutput(context, `${step.id}-${attempt}-before-status`, ["status", "--porcelain"]);
    const implementation = (await invokeAgent(
      context,
      `implement-${step.id}-${attempt}`,
      "workspace-write",
      implementationPrompt(context, step, failure),
      schema,
    )) as AgentResult;

    if (implementation.needsHumanReview || implementation.status === "blocked") {
      throw new HumanReviewRequired(`Implementer requested human review for step ${step.id}: ${implementation.summary}`);
    }

    const afterStatus = await gitOutput(context, `${step.id}-${attempt}-after-status`, ["status", "--porcelain"]);
    if (requiresRepositoryChange(step) && afterStatus === beforeStatus) {
      throw new HumanReviewRequired(
        `Step ${step.id} reported completion without creating any repository changes. Review ${join(
          context.runDirectory,
          `implement-${step.id}-${attempt}.log`,
        )}.`,
      );
    }

    const verification = await verify(context, `${step.id}-${attempt}`);
    if (failedChecks(verification).length === 0) {
      await appendEvent(context, "step_verified", { step: step.id, attempt, verification });
      return verification;
    }

    await appendEvent(context, "step_verification_failed", { step: step.id, attempt, verification });
  }

  throw new HumanReviewRequired(`Step ${step.id} exhausted ${maxStepAttempts} attempts. Review its evidence logs.`);
}

async function commit(context: RunContext) {
  const changed = await gitOutput(context, "commit-status", ["status", "--porcelain"]);
  if (!changed) {
    throw new HumanReviewRequired("The run passed checks but produced no changes to commit.");
  }

  const add = await git(context, "commit-add", ["add", "--all"]);
  if (add.exitCode !== 0) {
    throw new HumanReviewRequired(`Could not stage the verified changes. See ${add.outputFile}.`);
  }

  const message = `feat: ${slug(context.feature).replace(/-/g, " ")}`;
  const result = await git(context, "commit", ["commit", "-m", message]);
  if (result.exitCode !== 0) {
    throw new HumanReviewRequired(`Could not create the verified commit. See ${result.outputFile}.`);
  }
}

async function writeResult(context: RunContext, status: RunStatus, detail: string) {
  await writeFile(
    join(context.runDirectory, "result.json"),
    `${JSON.stringify({ status, detail, finishedAt: new Date().toISOString() }, null, 2)}\n`,
    "utf8",
  );
  await appendEvent(context, "run_finished", { status, detail });
}

async function main() {
  const root = resolve(process.cwd());
  const { feature, planFile } = await parseOptions(process.argv.slice(2));
  const id = runId();
  const runDirectory = join(root, ".ai-loop", "runs", id);
  await mkdir(runDirectory, { recursive: true });

  const context: RunContext = {
    root,
    runDirectory,
    eventsFile: join(runDirectory, "events.jsonl"),
    feature,
    baseRevision: "",
    branch: "",
  };

  await writeFile(join(runDirectory, "feature.md"), `# Feature Request\n\n${feature}\n`, "utf8");
  await appendEvent(context, "run_started", { feature, baseUrl });

  try {
    context.baseRevision = await gitOutput(context, "base-revision", ["rev-parse", "HEAD"]);
    await assertPreflight(context);

    context.branch = `ai-loop/${slug(feature)}-${id.slice(0, 19)}`;
    const branch = await git(context, "create-branch", ["switch", "-c", context.branch]);
    if (branch.exitCode !== 0) {
      throw new HumanReviewRequired(`Could not create feature branch ${context.branch}. See ${branch.outputFile}.`);
    }

    const planSchema = join(context.root, "scripts", "schemas", "plan.schema.json");
    const resultSchema = join(context.root, "scripts", "schemas", "agent-result.schema.json");
    const plan = planFile
      ? (JSON.parse(await readFile(resolve(planFile), "utf8")) as FeaturePlan)
      : ((await invokeAgent(context, "plan", "read-only", planPrompt(feature), planSchema)) as FeaturePlan);
    validatePlan(plan, feature);
    await writeFile(join(context.runDirectory, "plan.json"), `${JSON.stringify(plan, null, 2)}\n`, "utf8");
    await appendEvent(context, "plan_accepted", { plan, source: planFile ? resolve(planFile) : "planner" });

    const completed = new Set<string>();
    const evidence: CommandResult[] = [];
    while (completed.size < plan.steps.length) {
      const next = plan.steps.find((step) => !completed.has(step.id) && step.dependsOn.every((dependency) => completed.has(dependency)));
      if (!next) {
        throw new HumanReviewRequired("The plan has a dependency cycle and cannot be scheduled.");
      }
      evidence.push(...(await runStep(context, next, resultSchema)));
      completed.add(next.id);
    }

    const build = await runProcess(context, "final-build", command("npm"), ["run", "build"]);
    evidence.push(build);
    if (build.exitCode !== 0) {
      throw new HumanReviewRequired(`Final build failed. See ${build.outputFile}.`);
    }

    const review = (await invokeAgent(context, "review", "read-only", reviewPrompt(context, plan, evidence), resultSchema)) as AgentResult;
    if (review.needsHumanReview || review.status !== "completed") {
      throw new HumanReviewRequired(`Reviewer did not approve the feature: ${review.summary}`);
    }

    await commit(context);
    await writeResult(context, "completed", "Feature verified and committed on the feature branch.");
    process.stdout.write(`Completed. Audit trail: ${context.runDirectory}\n`);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unexpected failure";
    const status: RunStatus = error instanceof HumanReviewRequired ? "needs_human_review" : "failed";
    await writeResult(context, status, detail);
    process.stderr.write(`${status}: ${detail}\nAudit trail: ${context.runDirectory}\n`);
    process.exitCode = status === "needs_human_review" ? 2 : 1;
  }
}

void main();

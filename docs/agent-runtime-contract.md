# Agent Runtime Contract

This project supports multiple agent runtimes through one shared repository instruction source: `AGENTS.md`. Codex discovers that file automatically; Claude Code loads it through the root `CLAUDE.md` import.

## Surface Support

Use a CLI adapter for unattended runs. Desktop apps are supported for observation and human intervention, not as background job APIs.

## Run Artifacts

Each feature run creates durable audit history in `.ai-loop/runs/<run-id>/`:

- `feature.md` — original request and repository scope.
- `environment.json` — local capability report with env presence only, never values.
- `plan.json` — steps, dependencies, acceptance contract, test contract, truth table, and risk flags.
- `events.jsonl` — append-only redacted state and command-event log.
- `evidence/` — test output, screenshots, traces, and review findings.
- `result.json` — final status and category/detail when human review is needed.

## Project Configuration Contract

`.ai-loop/project.json` is the technology boundary. It declares the project architecture and structured preflight/verification commands (`executable` plus `args`). It can also declare an environment file and required variable names, an application health URL, database URL policy/migration status command, browser requirements, and a final build command.

The engine uses only this contract for stack-specific checks. A project without a database, browser tests, or a running service omits those sections. Secret values never belong in the file.

## Required Agent Behavior

Agents must read `AGENTS.md`, work only in their assigned repository/worktree, add or update focused tests, and report commands actually run. A step is complete only when its listed checks pass and its expected evidence exists.

Agents must not merge, deploy, alter secrets, print `.env`, dump environment variables, or run destructive commands without a separate explicit policy gate. On Windows, prefer `npm.cmd`/`npx.cmd` and `-LiteralPath` for bracketed paths.

## Planning Contract

Planner output must include:

- `acceptanceContract`
- `testContract`
- `truthTable`
- dependency-aware implementation steps
- `mayChangeDatabase` on DB/schema/migration steps

Database-touching features require a global DB lock and must not run in parallel with other DB-touching features.

## Adapter Boundary

Each runtime adapter receives the same input: repository path, feature contract, current plan, assigned step, allowed tools, and previous evidence. It returns normalized structured output with status, evidence, optional missing evidence, optional recovery hints, and optional human-review category.

Implemented adapter: `codex-cli`.

Scaffolded adapter: `claude-cli`; configure the exact Claude Code CLI command before using it unattended.

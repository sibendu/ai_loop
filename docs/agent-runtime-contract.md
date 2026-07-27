# Agent Runtime Contract

This project supports both Codex and Claude Code through one repository-level instruction source: `AGENTS.md`. Codex discovers that file automatically; Claude Code loads it through the root `CLAUDE.md` import.

## Surface Support

Use a CLI adapter for unattended runs. It can create a dedicated feature branch in a clean active working directory, capture structured output, enforce time and iteration limits, and run verification commands. This lets a manually started local development server refresh the checkout under test. Desktop apps are supported as observation and intervention surfaces; do not treat either desktop UI as a background job API.

## Run Artifacts

Each feature run must create an isolated directory outside the tracked application source, for example `.ai-loop/runs/<run-id>/`, containing:

- `feature.md` — original request and repository scope.
- `plan.json` — ordered steps, dependencies, success criteria, and risk level.
- `events.jsonl` — append-only state and tool-event log.
- `evidence/` — test output, screenshots, and review findings.
- `result.json` — final status: `completed`, `blocked`, or `failed`.

The planner must make every success criterion testable. The scheduler may run only dependency-free, non-conflicting steps in parallel. Every step is retried only with the verifier's concrete failures as feedback.

## Required Agent Behavior

Agents must read `AGENTS.md`, work only in their assigned worktree, add or update focused tests, and report commands actually run. A step is complete only when its listed checks pass and its expected evidence exists. Do not merge, deploy, alter secrets, or run destructive commands without a separate explicit policy gate.

## Adapter Boundary

Each runtime adapter receives the same input: repository path, feature contract, current plan, assigned step, allowed tools, and previous evidence. It returns normalized events: `plan`, `progress`, `tool_result`, `patch_ready`, `blocked`, and `final`.

The first implementation should provide `codex-cli` and `claude-cli` adapters behind this contract. Keep authentication and CLI-specific flags in local configuration, never in tracked prompts or source files.

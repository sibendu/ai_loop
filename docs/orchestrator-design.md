# Local Feature Loop Design

## Purpose

Build a complex feature from one prompt with low supervision. The orchestrator, not an agent, is the entry point and remains in control until the run is complete, blocked, or escalated.

## Start a Run

Start the loop from the repository root:

```bash
npm run loop -- --feature "Add team invitations"
```

The orchestrator requires a clean repository, then creates a run ID, audit directory, and dedicated feature branch in the active working directory before any agent is called. This lets the manually started development server refresh the same checkout that Playwright verifies. It stores the original prompt, execution policy, and repository revision in the audit trail.

## Execution Sequence

```text
Feature prompt
  ↓
Orchestrator starts and initializes run state
  ↓
Planner agent → dependency-aware plan with testable success criteria
  ↓
Orchestrator validates plan and schedules ready steps
  ↓
Implementer agent(s) → sequential by default; parallel only for safe, independent steps
  ↓
Verifier agent → lint, type checks, Prisma migration checks, and Playwright against http://localhost:3000
  ↓
Reviewer agent → compares evidence and diff against the original criteria
  ├─ failed evidence → Orchestrator retries or invokes Recovery agent
  ├─ ambiguity/risk → Orchestrator requests human review
  └─ approved → Final verification and guarded commit on the feature branch
```

## Responsibilities

The orchestrator owns scheduling, retries, branch lifecycle, time limits, event logging, verification gates, and commits. Agents may plan, change code, add tests, and report evidence, but cannot decide that a failed check is acceptable or commit independently.

## Runtime Adapters

The first adapter uses Codex CLI. A Claude Code CLI adapter will consume the same feature contract, assigned-step format, and normalized events. Desktop surfaces are for inspection and human intervention; unattended execution uses a local CLI adapter.

## Audit Trail

Each run writes to `.ai-loop/runs/<run-id>/`: `feature.md`, `plan.json`, `events.jsonl`, command logs, Playwright traces/screenshots/reports, agent results, and `result.json`. The directory is excluded from Git. Secrets and raw database URLs must never be written there.

## Commit Policy

The orchestrator commits only after all plan criteria have verified evidence, the final gates pass, and the reviewer approves. It never merges, pushes, deploys, or performs destructive database operations automatically. Any unclear requirement, risky migration, or exhausted retry budget pauses for human review.

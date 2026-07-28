# Local Feature Loop Design

## Purpose

Build complex features from prompts with low supervision. The orchestrator, not an agent, is the entry point and remains in control until the run is complete, blocked, or escalated.

## Start a Run

Start the loop from the repository root:

```bash
npm run loop -- --feature "Add team invitations"
```

Use `--runtime codex-cli` by default. `--runtime claude-cli` uses the same contract, but the Claude Code CLI invocation must be configured before unattended use.

Before a run, validate `.ai-loop/project.json`:

```bash
npm run loop -- --validate-project
```

The configuration declares the project architecture, structured verification commands, optional health endpoint, optional database policy, and optional browser requirements. The engine must not infer Next.js, Prisma, PostgreSQL, or Playwright from repository files.

## Execution Sequence

```text
Feature prompt
  -> Orchestrator initializes run state
  -> Environment verifier checks declared tools, optional database policy, optional browser capability, and optional health endpoint
  -> Planner creates plan + acceptance contract + test contract + truth table
  -> Orchestrator validates plan and acquires locks
  -> Implementer performs dependency-safe steps
  -> Verifier runs the configured verification commands
  -> Reviewer checks evidence matrix against the contract
  -> Fixable gap: Recovery agent patches and re-verifies
  -> Ambiguity/risk: human review
  -> Approved: final build and guarded commit
```

## Definition of Done Contract

Every plan must include:

- `acceptanceContract`: criteria with required evidence.
- `testContract`: planned tests/evidence for each criterion before implementation starts.
- `truthTable`: success, failure, missing-data, and edge-case scenarios.

Reviewer approval requires code evidence, test evidence, and verification evidence for every contract item.

## Locks and Parallel Safety

The v2 single-run orchestrator records lock intent. A multi-feature scheduler must enforce these locks across worktrees. Database overlap is a hard stop:

- If a feature may touch Prisma, migrations, SQL, seed data, or runtime DB state, acquire `db:global`.
- No two DB-touching features may run in parallel.
- If DB involvement is uncertain, classify the feature as DB-touching.

## Audit Trail

Each run writes durable history to `.ai-loop/runs/<run-id>/`: `feature.md`, `environment.json`, `plan.json`, `events.jsonl`, command logs, Playwright artifacts, agent results, and `result.json`.

Audit logging is secret-safe by enforcement:

- command output is redacted before persistence;
- direct orchestrator env dumps are blocked;
- `.env` checks report presence only;
- run artifacts are redacted and scanned before final result.

## Human Review Categories

Runs pause with one category:

- `ambiguous_requirement`
- `security_risk`
- `db_overlap`
- `destructive_db_change`
- `external_dependency`
- `tooling_failure`
- `reviewer_rejected_evidence`

## Commit Policy

The orchestrator commits only after all contract criteria have verified evidence, the final gates pass, and the reviewer approves. It never merges, pushes, deploys, or performs destructive database operations automatically.

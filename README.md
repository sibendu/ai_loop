# Cooperative Feature Loop

This project contains a local, Codex-driven feature-delivery loop. It plans a feature, implements verified steps on a dedicated branch, runs the checks declared by the project, records an audit trail, and commits only after independent review.

## Local Setup

1. Review [`.ai-loop/project.json`](.ai-loop/project.json). It declares this application's environment, health check, database policy, browser capability, and verification commands.
2. Validate it before the first run:

   ```bash
   npm run loop -- --validate-project
   ```

3. Copy `.env.example` to `.env`, install the configured browser if required, and start the application using the command appropriate for the project.
4. Start a feature run from a clean Git working tree:

   ```bash
   npm run loop -- --feature "Describe the feature to build"
   ```

The runner performs only the configured preflight checks. It writes run data to `.ai-loop/runs/<run-id>/`; this includes the prompt, plan, append-only events, command logs, agent output, and final result. Run artifacts are intentionally excluded from Git.

## Adapting the Loop to Another Architecture

Copy `.ai-loop/project.json` into the other repository and replace its declared commands. Commands are structured as an executable plus arguments, so the loop never needs a shell string. Configure only capabilities the project uses:

- `verification.commands`: lint, unit, integration, E2E, static analysis, or other required checks.
- `verification.finalBuild`: optional production build/package command.
- `preflight.commands`: optional availability/readiness checks for project tools such as Python, Go, Java, or .NET.
- `application`: optional health URL for an already-running service.
- `database`: optional provider, local-only URL policy, and migration-status command.
- `browser`: optional browser runtime requirements for Playwright/Cypress-style tests.

No Next.js, Prisma, PostgreSQL, or Playwright behavior is assumed when those sections and commands are absent. Keep required secrets as variable names only; never put values in this file.

## Safety Rules

The loop applies only the configured local-database policy, never records database URLs in run artifacts, requires a clean working tree, and stops for human review on ambiguity, agent failure, unsafe schema work, or exhausted retries. It creates a feature branch and can commit verified changes, but never merges, pushes, deploys, resets a database, or performs destructive database operations.

See [the orchestration design](docs/orchestrator-design.md) for the lifecycle and [the agent runtime contract](docs/agent-runtime-contract.md) for the adapter protocol.

---

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

# Cooperative Feature Loop

This project contains a local, Codex-driven feature-delivery loop. It plans a feature, implements verified steps on a dedicated branch, runs Prisma and Playwright checks against a manually started development server, records an audit trail, and commits only after independent review.

## Local Setup

1. Copy `.env.example` to `.env` and set the local PostgreSQL `DATABASE_URL`.
2. Install the Playwright browser once: `npx playwright install chromium`.
3. Start the application in one terminal: `npm run dev`.
4. Start a feature run from a clean Git working tree in another terminal:

   ```bash
   npm run loop -- --feature "Describe the feature to build"
   ```

The runner verifies that `http://localhost:3000` is healthy before it starts. It writes run data to `.ai-loop/runs/<run-id>/`; this includes the prompt, plan, append-only events, command logs, agent output, and final result. That directory is intentionally excluded from Git.

## Safety Rules

The first version accepts only a local PostgreSQL URL, never records database URLs in run artifacts, requires a clean working tree, and stops for human review on ambiguity, agent failure, unsafe schema work, or exhausted retries. It creates a feature branch and can commit verified changes, but never merges, pushes, deploys, resets the database, or performs destructive database operations. Migration status begins after the first Prisma migration is created; Prisma generation is always required.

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

# BandhanHQ

Initial Next.js App Router scaffold with TypeScript and Tailwind CSS.

Use Node.js 24 LTS and pnpm 10.34.6 (pinned in `package.json`). Enable pnpm through Corepack or install that pnpm version with your preferred tooling.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:3000 to view the development placeholder. No environment variables are required at this stage.

Verify the scaffold:

```sh
pnpm lint
pnpm typecheck
pnpm build
```

`pnpm start` serves the production build. Type checking generates Next.js route types before running TypeScript.

Canonical design context lives in `docs/01-PRD.md`, `docs/02-ARCHITECTURE.md`, `docs/03-DATABASE-DESIGN.md`, and `docs/04-API-DESIGN.md`; read `AGENTS.md` before feature work.

Future domain vocabulary: identity, wedding, events, guests, tasks, finance, communications, media, activity. Add `src/components`, `src/server`, and `src/shared` only as implementation needs them. Product features and integrations are not implemented yet.

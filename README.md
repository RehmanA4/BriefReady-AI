# BriefReady AI

Clarity Before Code — Evidence-grounded requirements engineering platform for HackTheFuture 2026 Round 2.

**Team:** the AI MAN
**Participant:** Mohammad Abdul Rehman
**Deadline:** 31 December 2026, 10:00 AM IST

## Overview

BriefReady AI converts incomplete client requests into editable project briefs, separating confirmed requirements, unclear wording, and missing decisions. Phase 0 establishes a clean, production-oriented, modular application foundation.

## Technology Stack

- Next.js App Router with Turbopack
- React 19, TypeScript (strict mode)
- Tailwind CSS v4, shadcn/ui
- Zod (runtime validation)
- Dexie.js / IndexedDB (browser storage foundation)
- Vitest (unit testing)
- Playwright (end-to-end testing)

## Prerequisites

- Node.js 22.13+ on the 22 release line, Node.js 24.x, or Node.js 26+
- npm v10 or later

## Setup

```bash
# Install dependencies
npm ci

# Optional local configuration
cp .env.example .env.local

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser.

Install the browser for smoke tests with `npx playwright install chromium`.

## Available Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Start dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Production server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript `tsc --noEmit` |
| `npm run test` | Vitest unit tests |
| `npm run test:e2e` | Playwright e2e tests |

## Verification

Before marking any task complete:
1. `npm run typecheck` — passes
2. `npm run lint` — passes
3. `npm run build` — succeeds
4. `npm run test` — passes
5. `npm run test:e2e` — passes

## Project Structure

```
src/
  app/                  # Presentation layer (Next.js App Router)
    api/health/         # Health API endpoint
    layout.tsx
    page.tsx            # Homepage
    globals.css
  components/
    ui/                 # shadcn/ui primitives (button, card, input)
    shell/              # Branded app shell (BriefShell)
  lib/
    utils.ts            # cn utility (tailwind-merge + clsx)
    db.ts               # Dexie IndexedDB instance (browser-only)
  domains/              # Shared domain types and schemas (isomorphic)
    types.ts            # TypeScript domain types
    schemas.ts          # Zod validation schemas
    offsets.ts          # UTF-16 character-offset conventions
  modules/              # Modular architecture
    extraction/         # Hybrid extraction (browser + server)
    validation/         # Validation and reconciliation
    intelligence/       # Requirement intelligence
    review/             # Human review and resolution
    generation/         # Deliverable generation
  server/               # Server-only modules
    env.ts              # Server environment configuration
```

## Environment Configuration

Copy `.env.example` to `.env.local` and fill in values. Never commit real secrets. AI API keys must never be exposed to the browser.

```
NEXT_PUBLIC_APP_NAME=BriefReady AI
NEXT_PUBLIC_APP_TAGLINE=Clarity Before Code
NEXT_PUBLIC_BASE_URL=http://localhost:3000
```

Next.js sets `NODE_ENV` for development and production. The homepage uses the Phase 0 branding, and `/api/health` reads the service name from the environment configuration.

## Documentation

- `docs/ARCHITECTURE.md` — Architecture overview and decisions
- `docs/IMPLEMENTATION_STATUS.md` — Phase 0 implementation status
- `docs/DECISIONS.md` — Architectural decisions and deviations
- `docs/AI_ASSISTANCE.md` — AI assistance and reused components
- `AGENTS.md` — Agent guidelines and coding conventions

## License

Private — HackTheFuture 2026 Round 2 submission.

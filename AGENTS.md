<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# BriefReady AI — Agent Guidelines

## Project Scope

BriefReady AI is an evidence-grounded requirements engineering platform for HackTheFuture 2026 Round 2. The platform converts incomplete client requests into editable project briefs, separating confirmed requirements, unclear wording, and missing decisions.

**Phase 0:** Establish a clean, production-oriented, modular application foundation. (Complete)
**Phase 1:** Semantic AI extraction layer — provider abstraction, extraction API, validation. (Complete)
**Phase 2:** Deterministic and hybrid extraction — rule-based extractors, reconciliation, hybrid API. (Complete)
**Phase 3:** Evidence verification and requirement classification — `POST /api/analyze`, confirmed/unclear/missing classification. (Complete)
**Phase 4:** Missing-decision detection and prioritized client clarification questions — `POST /api/analyze` questionnaire. (Complete)
**Phase 5A (current):** Main frontend workspace and analysis API integration — `POST /api/analyze` frontend. Do NOT implement Round 3 flagship improvements.

**Team:** the AI MAN
**Participant:** Mohammad Abdul Rehman
**Deadline:** 31 December 2026, 10:00 AM IST

## Architecture Rules

### Modular Monolith

The codebase is organised into clearly separated modules under `src/modules/`:

1. `extraction/` — Hybrid extraction (browser + server), semantic AI extraction (Phase 1)
2. `validation/` — Validation and reconciliation
3. `intelligence/` — Requirement intelligence
4. `review/` — Human review and resolution
5. `generation/` — Deliverable generation

### Browser-only vs Server-only

- **Browser-only:** Dexie/IndexedDB (`src/lib/db.ts`), UI components (`src/components/`), Zustand stores.
- **Server-only:** Environment config (`src/server/env.ts`), AI provider abstraction (`src/server/ai/`), API routes (`src/app/api/`).
- **Isomorphic (shared):** Domain types (`src/domains/types.ts`), Zod schemas (`src/domains/schemas.ts`), UTF-16 offset helpers (`src/domains/offsets.ts`), semantic extraction schema (`src/domains/extraction.ts`).

Never import server-only modules from browser-only code, and never expose AI API keys to the browser.

### Domain Layers

- `src/domains/types.ts` — TypeScript interfaces (Project, SourceDocument, Requirement, EvidenceSpan, Conflict, Clarification, ReadinessReport, BriefVersion, AuditEvent).
- `src/domains/schemas.ts` — Zod validation schemas for all domain types.
- `src/domains/offsets.ts` — UTF-16 character-offset conventions compatible with JavaScript string indexing.
- `src/domains/extraction.ts` — Zod schema for AI-generated extraction candidates.
- `src/domains/classification.ts` — Classification Zod schema (Phase 3).
- `src/domains/clarification.ts` — Clarification question Zod schema (Phase 4).

### Independent Classifications

Requirement classification, evidence strength, conflict status, and human review status are kept independent (separate types, never coupled).

## Coding Conventions

- TypeScript with `strict: true` — `tsc --noEmit` must pass.
- ESLint with `eslint-config-next` — `eslint` must pass with zero errors.
- Zod for all runtime validation at API boundaries.
- No `console.log`, no silent `try/catch` swallowing, no `any` unless unavoidable.
- Treat pasted client requests as untrusted data — validate and sanitize.
- Never present unsupported assumptions as confirmed requirements.
- Exact source quotations only — no fabricated extraction results.
- UTF-16 code-unit offsets (inclusive start, exclusive end).
- Components use `"use client"` only when interactivity is needed.
- Server components by default; API routes under `src/app/api/`.

## Agent Responsibilities

- **Implementation agent:** Write code per the architecture, run typecheck/lint/build/tests, do not commit unless asked.
- **Codex reviewer:** Independently review, integrate, test, and correct the implementation.
- **No secrets:** Never commit `.env.local` or real API keys. `.env.example` contains no secrets.
- **Preserve existing files:** Do not delete the submitted PDF under `docs/`.
- **No premature abstraction:** Avoid unnecessary dependencies.
- **Phase discipline:** Stop after Phase 0 unless explicitly approved for Phase 1.

## Verification

Before marking any task complete:
1. `npm run typecheck` — passes
2. `npm run lint` — passes
3. `npm run build` — succeeds
4. `npm run test` — passes
5. `npm run test:e2e` — passes

## npm Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Start dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Production server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript `tsc --noEmit` |
| `npm run test` | Vitest unit tests |
| `npm run test:e2e` | Playwright e2e tests |
| `npm run ai:smoke` | AI provider smoke test |

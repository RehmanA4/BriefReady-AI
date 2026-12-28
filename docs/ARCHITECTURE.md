# BriefReady AI — Architecture

## Overview

BriefReady AI is a modular monolith built on Next.js App Router. The application converts incomplete client requests into editable project briefs, separating confirmed requirements, unclear wording, and missing decisions.

## Module Structure

The codebase is organised into clearly separated presentation, API, and domain modules:

```
src/
  app/                          # Presentation layer (Next.js App Router)
    api/health/route.ts         # Health API endpoint (server-only)
    layout.tsx                  # Root layout
    page.tsx                    # Homepage
    globals.css                 # Global styles (Tailwind v4)
  components/
    ui/                         # Manually authored shadcn-style primitives
      button.tsx
      card.tsx
      input.tsx
    shell/
      BriefShell.tsx            # Branded app shell
  lib/
    utils.ts                    # Shared class-name utility
    db.ts                       # Dexie IndexedDB instance (browser-only)
  domains/                      # Shared domain (isomorphic)
    types.ts                    # TypeScript domain types
    schemas.ts                  # Zod validation schemas
    offsets.ts                  # UTF-16 offset conventions
  modules/                      # Phase 0 module stubs
    extraction/
    validation/
    intelligence/
    review/
    generation/
  server/                       # Server-only modules
    env.ts                      # Server environment configuration
```

## Layer Responsibilities

### Presentation (`src/app/`, `src/components/`)

Next.js App Router pages, layouts, and React components. UI primitives live in `src/components/ui/` (shadcn/ui). Domain-specific shell in `src/components/shell/`.

### Application API (`src/app/api/`)

Server-only API routes. The health endpoint at `/api/health` returns service status.

### Hybrid Extraction (`src/modules/extraction/`)

Browser + server module for extracting requirements from pasted client requests. Phase 0: module stub only.

### Validation and Reconciliation (`src/modules/validation/`)

Zod-based validation of domain entities and reconciliation logic. Phase 0: schemas live in `src/domains/schemas.ts`.

### Requirement Intelligence (`src/modules/intelligence/`)

Requirement classification and evidence strength logic. Phase 0: module stub only.

### Human Review and Resolution (`src/modules/review/`)

Clarification and conflict resolution workflows. Phase 0: module stub only.

### Deliverable Generation (`src/modules/generation/`)

Brief version generation and export. Phase 0: module stub only.

## Browser-only vs Server-only

- **Browser-only:** Dexie/IndexedDB (`src/lib/db.ts`), guarded with Next.js `client-only`. Stateful UI and Zustand stores belong on the browser side when introduced.
- **Server-only:** Environment config (`src/server/env.ts`), guarded with Next.js `server-only`, and API routes (`src/app/api/`). The static shell renders as a Server Component.
- **Isomorphic (shared):** Domain types, Zod schemas, UTF-16 offset helpers.

Never import server-only modules from browser-only code, and never expose AI API keys to the browser.

## Domain Types

Independent classifications (never coupled):

- RequirementClassification: `confirmed` | `unclear` | `missing`
- EvidenceStrength: `weak` | `moderate` | `strong`
- ConflictStatus: `open` | `resolved` | `dismissed`
- ReviewStatus: `pending` | `in_review` | `resolved` | `deferred`

Requirements have a separate human review status that defaults to `pending` at parse time. Missing decisions may have a contextual quote or a null quotation/span pair. The source document ID still identifies the assessed source. Evidence strength belongs to evidence spans, and conflict status belongs to conflict records.

The Phase 0 schema checks the span and quotation length. When the source text is available, `matchesSourceQuotation` checks bounds and exact text at the specified offset. The future reconciliation workflow will call this check against the original text.

The proposal's conceptual many-to-many relationships, requirement context fields such as polarity, and readiness gating belong to the workflow model. The Phase 0 contracts use a single requirement reference per evidence span and clarification. The version-1 IndexedDB records are storage-specific types and have no active application callers.

Entities: Project, SourceDocument, Requirement, EvidenceSpan, Conflict, Clarification, ReadinessReport, BriefVersion, AuditEvent.

## UTF-16 Offset Conventions

All offsets are JavaScript string indices (UTF-16 code units), consistent with `String.prototype.slice`/`substring`/`charCodeAt`.

- `start` is inclusive, `end` is exclusive.
- Offsets are always >= 0 and <= source length.
- Each surrogate is one code unit, so an emoji such as 😀 occupies two UTF-16 code units.
- `start === end` denotes an empty span (caret position).

## Environment Configuration

Server-only environment variables are validated via Zod in `src/server/env.ts`. Public variables are prefixed with `NEXT_PUBLIC_`. AI API keys are never exposed to the browser.

See `.env.example` for optional public settings. Next.js sets `NODE_ENV`.

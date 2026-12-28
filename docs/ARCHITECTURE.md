# BriefReady AI — Architecture

## Overview

BriefReady AI is a modular monolith built on Next.js App Router. The application converts incomplete client requests into editable project briefs, separating confirmed requirements, unclear wording, and missing decisions.

## Module Structure

The codebase is organised into clearly separated presentation, API, and domain modules:

```
src/
  app/                          # Presentation layer (Next.js App Router)
    api/health/route.ts         # Health API endpoint (server-only)
    api/extract/route.ts        # Semantic and hybrid extraction (server-only)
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
    extraction.ts               # Semantic extraction Zod schema (Phase 1)
    deterministic.ts           # Deterministic candidate schema and evidence checks
  modules/                      # Modular architecture
    extraction/
      prompt.ts                 # Versioned extraction prompt
      service.ts                # Extraction service orchestration
      deterministic/            # Currency, quantity, timeline, and context rules
      hybrid/                   # Candidate reconciliation and provider integration
    validation/                 # Validation and reconciliation
    intelligence/               # Requirement intelligence
    review/                     # Human review and resolution
    generation/                 # Deliverable generation
  server/                       # Server-only modules
    env.ts                      # Server environment configuration
    ai/                         # AI provider abstraction (Phase 1)
      provider.ts               # Provider interface, types, errors
      gemini.ts                 # Google Gemini provider adapter
      openai-compatible.ts      # OpenAI-compatible provider adapter
      mock.ts                   # Deterministic mock provider (test only)
      registry.ts               # Provider selection and registry
```

## Layer Responsibilities

### Presentation (`src/app/`, `src/components/`)

Next.js App Router pages, layouts, and React components. UI primitives live in `src/components/ui/` (shadcn/ui). Domain-specific shell in `src/components/shell/`.

### Application API (`src/app/api/`)

Server-only API routes.
- `GET /api/health` — service status check
- `POST /api/extract` returns Phase 1 semantic candidates by default. `POST /api/extract?mode=hybrid` adds deterministic candidates and reconciliation. Both accept the same JSON body with `sourceText`.

### Hybrid Extraction (`src/modules/extraction/`)

Phase 2 runs the deterministic rules and existing semantic service on the server against the same immutable text. An exact, uniquely anchored semantic quotation can merge with one compatible deterministic rule of the corresponding category. The result retains both provenance IDs, the model's interpretation fields, and the rule's structured value. Conflicting values remain separate, with bounded review links for comparable values. Missing decisions stay separate and sourced to semantic extraction.

Hybrid responses identify successful live inference through the semantic provider metadata. A provider failure or an explicitly enabled development mock yields a labeled `degraded-deterministic-only` response with rule evidence and no inferred missing decisions. Invalid requests and internal failures retain the API's error handling.

### Validation and Reconciliation (`src/modules/validation/`)

Zod-based validation of domain entities and reconciliation logic. Schemas live in `src/domains/schemas.ts`.

### Requirement Intelligence (`src/modules/intelligence/`)

Requirement classification and evidence strength logic. Phase 0: module stub only.

### Human Review and Resolution (`src/modules/review/`)

Clarification and conflict resolution workflows. Phase 0: module stub only.

### Deliverable Generation (`src/modules/generation/`)

Brief version generation and export. Phase 0: module stub only.

### AI Provider Abstraction (`src/server/ai/`)

Server-only AI provider abstraction (Phase 1):
- `provider.ts` — Strongly typed `AiProvider` interface, `ExtractionResult`, typed errors (`AiProviderError`)
- `gemini.ts` — Google Gemini native API adapter with structured output via `responseMimeType` and `responseJsonSchema`
- `openai-compatible.ts` — OpenAI-compatible endpoint adapter (NVIDIA NIM, Groq, etc.) with `response_format: json_object`
- `mock.ts` — Explicit development or test provider, with empty fixture output and a mock warning
- `registry.ts` — Validated provider selection with no default provider
- `transport.ts` — Bounded response parsing, total timeout, retries, and fixed provider error codes

## Browser-only vs Server-only

- **Browser-only:** Dexie/IndexedDB (`src/lib/db.ts`), UI components (`src/components/`), Zustand stores.
- **Server-only:** Environment config (`src/server/env.ts`), AI provider abstraction (`src/server/ai/`), API routes (`src/app/api/`).
- **Isomorphic (shared):** Domain types, Zod schemas, UTF-16 offset helpers, semantic extraction schema.

Never import server-only modules from browser-only code, and never expose AI API keys to the browser.

## Domain Types

Independent classifications (never coupled):

- RequirementClassification: `confirmed` | `unclear` | `missing`
- EvidenceStrength: `weak` | `moderate` | `strong`
- ConflictStatus: `open` | `resolved` | `dismissed`
- ReviewStatus: `pending` | `in_review` | `resolved` | `deferred`

Extraction-specific types (Phase 1, independent from domain classifications):

- ExtractionCategory: `deliverable` | `functional-feature` | `technical-constraint` | `budget` | `timeline` | `quantity` | `stakeholder-responsibility` | `acceptance-criteria` | `other`
- CandidateExplicitness: `explicit` | `ambiguous` | `implicit`

Entities: Project, SourceDocument, Requirement, EvidenceSpan, Conflict, Clarification, ReadinessReport, BriefVersion, AuditEvent.

Extraction candidates are NOT domain requirements — they are unconfirmed suggestions produced by the AI provider. Missing decisions are represented separately from source-supported candidates.

## UTF-16 Offset Conventions

All offsets are JavaScript string indices (UTF-16 code units), consistent with `String.prototype.slice`/`substring`/`charCodeAt`.

- `start` is inclusive, `end` is exclusive.
- Offsets are always >= 0 and <= source length.
- Each surrogate is one code unit, so an emoji such as 😀 occupies two UTF-16 code units.
- `start === end` denotes an empty span (caret position).

Deterministic offsets come from parser matches. Semantic offsets are attached in hybrid mode only when a quotation matches one unique occurrence. A repeated exact quotation retains its text with null offsets. Every populated span slices to the corresponding quotation, including after emoji or other multicode-unit characters.

## Environment Configuration

Server-only environment variables are validated via Zod in `src/server/env.ts`. Public variables are prefixed with `NEXT_PUBLIC_`. AI configuration variables are prefixed with `AI_` and are server-only — never exposed through `NEXT_PUBLIC` variables.

See `.env.example` for required and optional variables. AI credentials are validated only when AI functionality is invoked, so the homepage and health endpoint remain available without AI credentials.

## Semantic Extraction Boundary

The extraction API produces candidates for human review. It discards model-supplied IDs and classification fields and assigns candidate IDs on the server. Requirement classification, confirmation, and conflict resolution belong to later phases.

The prompt is sent in the system channel and the original request separately in the user channel. The service validates the provider envelope and generated JSON before returning candidates. Role separation reduces prompt injection risk. The model can still misinterpret source text, so exact quotation matching does not establish semantic correctness.

The route handles at most 50,000 request bytes, with a 10-second body read deadline. Each process allows 30 accepted extraction requests per minute and four concurrent calls. The provider transport caps successful response bodies at 256,000 bytes and uses one time budget for all attempts. The limits apply per application process. Public deployments need gateway controls for client identity and shared quotas.

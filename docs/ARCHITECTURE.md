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
    api/analyze/route.ts        # Evidence verification, classification, and clarification questionnaire (server-only, Phases 3-4)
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
    classification.ts           # Classification Zod schema (Phase 3)
    clarification.ts            # Clarification question Zod schema (Phase 4)
    deterministic.ts           # Deterministic candidate schema and evidence checks
  modules/                      # Modular architecture
    extraction/
      prompt.ts                 # Versioned extraction prompt
      service.ts                # Extraction service orchestration
      deterministic/            # Currency, quantity, timeline, and context rules
      hybrid/                   # Candidate reconciliation and provider integration
    validation/                 # Validation and reconciliation
    intelligence/               # Requirement intelligence (Phases 3-4)
      analysis.ts               # Evidence verification and classification service (Phase 3)
      questions.ts              # Clarification question generation (Phase 4)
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

The analysis schema reuses the domain classification, evidence, conflict, and review types. An open conflict and exact evidence can coexist with an unclear requirement and pending human review.

Entities: Project, SourceDocument, Requirement, EvidenceSpan, Conflict, Clarification, ReadinessReport, BriefVersion, AuditEvent.

Extraction candidates are NOT domain requirements — they are unconfirmed suggestions produced by the AI provider. Missing decisions are represented separately from source-supported candidates. Classified requirements carry an independent classification, evidence strength, and context (negated/conditional/none) — none of these are coupled to each other.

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

The extraction API produces candidates for human review. It discards model-supplied IDs and classification fields and assigns candidate IDs on the server. The analysis endpoint adds Phase 3 classification. Conflict resolution remains future work.

The prompt is sent in the system channel and the original request separately in the user channel. The service validates the provider envelope and generated JSON before returning candidates. Role separation reduces prompt injection risk. The model can still misinterpret source text, so exact quotation matching does not establish semantic correctness.

Both inference routes share origin checks, a 50,000-byte body cap, and a 10-second read deadline. Admission runs before body streaming, defaults to 30 requests per minute and four concurrent operations per process, and uses the Vercel-confirmed IP for a narrower client limit. The provider transport caps successful bodies at 256,000 bytes and uses one deadline for all attempts. Both routes reserve a daily request slot after validation. Transport separately reserves one unit immediately before each provider fetch. The optional Upstash backend holds atomic daily counters across instances. Browser security headers, platform steps, and deployment prerequisites are recorded in [Security](./SECURITY.md).

## Classification Boundary

The analysis API at `POST /api/analyze` uses hybrid extraction by default. The semantic mode accepts only semantic candidates as input. Both use the same source checks. A hybrid provider failure returns a labeled deterministic-only response.

- **Confirmed** is limited to source assertions supported by a literal rule or an independently validated budget cap. A narrower literal deliverable can coexist with an unclear vague attribute. Bounded obligation statements such as “the system must display” can support separate, exactly anchored actions. Implementation details can remain open while the stated feature is confirmed.
- **Unclear** covers unverified interpretations, negative or conditional statements, vague wording, and unresolved quantities. Model interpretations are separate from the source-backed description.
- **Missing** labels separate decision suggestions with null evidence fields. A suggestion still requires review.

Open value disagreements have separate conflict status and related IDs. Evidence strength describes source support, and human review begins pending on every row.

## Evidence Verification

Every populated quotation and UTF-16 span must match the immutable request exactly. Analysis clears all three evidence fields when anchoring fails. Repeated model quotations require a unique occurrence. A verified quotation establishes traceability. Confirmation additionally requires a supported source assertion without a known disqualifier. The rules cover a limited set of literal assertions, and human review remains the authority on broader interpretations.

## Clarification Questionnaire

The analysis API at `POST /api/analyze` returns a `questionnaire` field with prioritized clarification questions. Each question includes:

- **Priority**: `blocker` (unresolved contradictions preventing scope definition), `high` (major scope/budget/deadline decisions), `medium` (important nonblocking details), `low` (optional refinements)
- **Category**: `scope`, `deadline`, `budget`, `ownership`, `technical`, `acceptance`, `feature`
- **Source**: `missing-decision`, `unclear-requirement`, or `conflict-hint`
- **Related IDs**: Links to returned requirement or missing-decision IDs. Conflict questions link the participating requirements.
- **Reason**: Concise explanation of why the question matters
- **Quotation**: Exact source text and UTF-16 span where available. Questions about absence can have null evidence.

The generator groups connected conflict hints and deduplicates recognized topics such as deadlines, gateway selection, ownership, and scope. Source context and known answers control whether a topic is active. Model-suggested questions remain analysis data. A recognized suggestion can add a traceability link to a deterministic question. The generator produces numbered plain text and labels degraded mode in both the response metadata and copied text. It makes no additional provider call.

## Workspace Analysis Snapshot

The workspace validates the analysis response and stores it with the submitted source and request revision. A source edit clears the snapshot and aborts its request. The request identity also prevents a late response from becoming current when cancellation is ineffective. Classification, evidence inspection, questionnaire, brief generation, and checklist all read from the same snapshot. Editing the draft or checking off a deliverable changes local UI state.

The board and brief use the explicit conflict status. Linked requirements can exist without an open conflict. Narrow, independently asserted deliverables can be confirmed from a verified hybrid candidate even when the surrounding text contains an unresolved quantity or a separate condition. The brief groups duplicate contextual clauses while the evidence inspector retains the original analysis spans.

## Browser-local Workspace

Dexie database version 2 adds a `workspace` store alongside the existing project, version, and audit stores. A single versioned record at `current` represents opt-in consent and the last saved workspace. Source text and its analysis are updated together with the generated draft, optional manual edit, checklist IDs, questionnaire, and timestamp. The record stores only the workspace fields and validated analysis needed by the UI. Provider diagnostics and transport data are excluded.

Restoration runs in the browser and makes no analysis request. It checks the record version, validates the saved analysis with the classification and questionnaire schemas, compares its source to the saved editor text, and checks all populated quotation spans in UTF-16. It also verifies that the generated brief and checked deliverables match the restored analysis. Changes to this saved format require a version change or migration.

Autosave updates an existing record in an IndexedDB transaction. Each opt-in gets a new session ID so deleted records cannot be recreated by pending saves or older tabs. Disabling saving and deleting the record both leave the current tab usable. Clearing also removes the current in-memory workspace and cancels pending analysis. Browser limitations or storage errors do not block analysis. Local storage has no application encryption and is separate from external provider processing.

## Production document rendering

The Next.js proxy adds a per-request CSP nonce to the request seen by the renderer and to the response. HTML renders dynamically and uses `private, no-store` so a nonce and its document are never reused from a shared page cache. Partial prerendering was removed because its static shell cannot use a request nonce. Assets and API responses keep their separate delivery paths.

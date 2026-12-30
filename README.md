# BriefReady AI

Clarity Before Code — Evidence-grounded requirements engineering platform for HackTheFuture 2026 Round 2.

**Team:** the AI MAN
**Participant:** Mohammad Abdul Rehman
**Deadline:** 31 December 2026, 10:00 AM IST

## Overview

BriefReady AI converts incomplete client requests into editable project briefs, separating confirmed requirements, unclear wording, and missing decisions.

The workspace combines hybrid AI and deterministic extraction with source evidence, an editable project brief, a deliverables checklist, and a client questionnaire. Local saving is optional. See the [deployment runbook](docs/DEPLOYMENT.md) for the checks required before any hosted release.

## Technology Stack

- Next.js App Router with Turbopack
- React 19, TypeScript (strict mode)
- Tailwind CSS v4, shadcn/ui
- Zod (runtime validation)
- Dexie.js / IndexedDB (browser storage foundation)
- Vitest (unit testing)
- Playwright (end-to-end testing)

## Prerequisites

- Node.js 24.x, pinned for local builds and Vercel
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
| `npm run ai:smoke` | AI provider smoke test |

## AI Provider Configuration

BriefReady AI supports multiple AI providers for semantic extraction. All AI configuration is server-side only — API keys are never exposed to the browser.

The primary model is NVIDIA Nemotron 3.5 Super VL 120B A12B, served through the existing OpenAI-compatible adapter. Copy the example settings to `.env.local` and set `AI_API_KEY` there with your NVIDIA credential.

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `AI_PROVIDER` | For extraction | `gemini` or `openai-compatible`. Explicit `mock` is available only in development and tests. |
| `AI_MODEL` | For live extraction | Provider-specific model that supports JSON output |
| `AI_API_KEY` | For live extraction | API key for the selected provider |
| `AI_BASE_URL` | For OpenAI-compatible | HTTPS API base URL including the provider's path prefix, such as `/v1` |
| `AI_TIMEOUT_MS` | No | Total provider time including response reads and retries (100–60000, default 30000) |
| `AI_MAX_RETRIES` | No | Transient-failure retries (0–3, default 1) |
| `AI_MAX_OUTPUT_TOKENS` | No | Output token limit (1–16384, default 4096) |
| `AI_NVIDIA_JSON_MODE` | No | Hosted Nemotron output mode, `schema` by default. Use `prompt` only if native schema is unavailable. Both modes validate the final JSON with Zod. |

Copy `.env.example` to `.env.local` and fill in values. Never commit real secrets.

### Extraction API

`POST /api/extract` accepts `application/json` with a nonempty `sourceText` string. Its success response contains `candidates`, `missingDecisions`, and `metadata`. Candidates have server-assigned IDs and represent suggestions for human review. The service removes quotations that do not match the source exactly. The source text is sent to the configured external provider.

The route streams up to 50,000 request bytes and returns `400` for invalid JSON or source text, `408` for a body read timeout, `413` for oversize input, and `415` for unsupported media. AI errors include a stable `code` and `retryable` flag. Missing or invalid configuration returns `503`, local or upstream rate limiting returns `429`, upstream failures return `502`, and an upstream timeout returns `504`. Responses include `Cache-Control: no-store`. The in-process limiter allows 30 requests per minute and four concurrent extractions per process. Public deployments need access and shared rate controls at their gateway.

Run `npm run ai:smoke` with a live provider and credentials in the environment or `.env.local`. The smoke test sends only synthetic text and reports upstream status, model identifiers, latency, JSON mode, and quotation counts. With no live provider credentials, the command reports a skipped check. The standard unit suite uses simulated responses.

Phase 2 hybrid extraction is available at `POST /api/extract?mode=hybrid` with the same `sourceText` body. It adds deterministic candidates, evidence offsets, and provenance. A provider failure returns a labeled deterministic-only result. Calling the route without a mode retains semantic extraction.

Phase 3 adds `POST /api/analyze` with the same `sourceText` body. It uses hybrid input by default. Set `?mode=semantic` to classify only semantic candidates. Exact UTF-16 quotation spans establish traceability. Confirmed statements require a narrow literal assertion or a verified budget cap. Other model interpretations remain marked as unverified. A deliverable can be confirmed in narrower wording while its vague attributes remain unclear. Negated and conditional candidates retain their source context. Contradictory quantities remain unclear with open conflict status, and missing decisions carry no quotation or offsets. Hybrid mode explicitly labels provider degradation.

Phase 4 adds a `questionnaire` to `POST /api/analyze` without changing the existing analysis fields. It includes prioritized questions, copy-ready `plainText`, and links to supporting requirements or missing decisions when available. A linked group of conflicting values produces one blocker. Source checks suppress recognized answers and keep gateway questions tied to active payment scope. The questionnaire uses deterministic rules after the existing analysis call. Degraded responses carry the limitation in both metadata and the copy text.

The NVIDIA request is non-streaming and sets `chat_template_kwargs.enable_thinking=false`. The adapter reads extraction JSON from the final message content. It records only whether a separate reasoning field was populated. A successful extraction response includes upstream HTTP status and the provider-reported model when available. A failed response can include upstream status and a fixed output issue such as `truncated` or `malformed_json`.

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
    api/
      health/           # Health API endpoint
      extract/          # Semantic extraction API endpoint (Phase 1)
      analyze/          # Evidence verification + classification (Phase 3)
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
    extraction.ts       # Semantic extraction Zod schema (Phase 1)
    classification.ts   # Classification Zod schema (Phase 3)
  modules/              # Modular architecture
    extraction/         # Semantic extraction layer (Phase 1)
      prompt.ts         # Versioned extraction prompt
      service.ts        # Extraction service orchestration
      deterministic/    # Currency, quantity, timeline, and context rules (Phase 2)
      hybrid/           # Candidate reconciliation and provider integration (Phase 2)
    validation/         # Validation and reconciliation
    intelligence/       # Requirement intelligence (Phase 3+4)
      analysis.ts       # Evidence verification and classification service
      questions.ts      # Clarification question generation (Phase 4)
    review/             # Human review and resolution
    generation/         # Deliverable generation
  server/               # Server-only modules
    env.ts              # Server environment configuration
    ai/                 # AI provider abstraction (Phase 1)
      provider.ts       # Provider interface, types, errors
      gemini.ts         # Google Gemini provider adapter
      openai-compatible.ts  # OpenAI-compatible provider adapter
      mock.ts           # Deterministic mock provider (test only)
      registry.ts       # Provider selection and registry
      smoke.test.ts     # Provider smoke tests
```

## Environment Configuration

Copy `.env.example` to `.env.local` and fill in values. Never commit real secrets. AI API keys must never be exposed to the browser.

```
NEXT_PUBLIC_APP_NAME=BriefReady AI
NEXT_PUBLIC_APP_TAGLINE=Clarity Before Code
NEXT_PUBLIC_BASE_URL=http://localhost:3000

# AI provider configuration (server-side only)
AI_PROVIDER=openai-compatible
AI_MODEL=nvidia/nemotron-3.5-super-vl-120b-a12b
AI_API_KEY=
AI_BASE_URL=https://integrate.api.nvidia.com/v1
AI_TIMEOUT_MS=60000
AI_MAX_RETRIES=1
AI_MAX_OUTPUT_TOKENS=4096
AI_NVIDIA_JSON_MODE=schema
```

## Documentation

- `docs/ARCHITECTURE.md` — Architecture overview and decisions
- `docs/IMPLEMENTATION_STATUS.md` — implementation and verification status
- `docs/SECURITY.md` — security controls and provider privacy
- `docs/DEPLOYMENT.md` — GitHub and Vercel preparation, configuration, and hosted verification
- `docs/DECISIONS.md` — Architectural decisions and deviations
- `docs/AI_ASSISTANCE.md` — AI assistance and reused components
- `AGENTS.md` — Agent guidelines and coding conventions

## License

Private — HackTheFuture 2026 Round 2 submission.

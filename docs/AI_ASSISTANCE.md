# BriefReady AI — AI Assistance & Reused Components

## AI Assistance

OpenCode implemented the initial Phase 0 foundation with AI assistance. Significant contributions included:

- Next.js project initialisation and configuration (TypeScript, Tailwind, ESLint, App Router)
- shadcn/ui component setup (manual creation of Button, Card, Input primitives)
- Domain type definitions (9 domain entities with independent classifications)
- Zod schema definitions for all domain types
- UTF-16 offset helper utilities
- Server environment configuration with Zod validation
- Health API endpoint implementation
- Branded app shell and homepage
- Vitest and Playwright configuration with smoke tests
- npm script configuration
- Documentation (AGENTS.md, README.md, docs/*.md)

OpenCode's Phase 1 implementation included:

- AI provider interface, types, and typed error classes
- Gemini native API adapter with structured output configuration
- OpenAI-compatible provider adapter (NVIDIA NIM, Groq) with JSON response handling
- Deterministic mock provider (test-only, production-disabled)
- Provider registry with selection and mock gating
- Server environment extension with AI configuration variables
- Semantic extraction Zod schema (candidates, missing decisions)
- Versioned extraction prompt (v1.0.0) with prompt injection safeguards
- Extraction service orchestration (provider selection, input validation, response validation, server-side ID assignment)
- POST /api/extract endpoint with content-type validation, size limits, timeout handling, Cache-Control: no-store
- AI provider smoke test (`npm run ai:smoke`)
- Vitest unit tests for provider, extraction, validation, and error handling
- Documentation updates (README.md, docs/ARCHITECTURE.md, docs/DECISIONS.md, docs/IMPLEMENTATION_STATUS.md)

During Phase 0, Codex independently reviewed the repository and submitted proposal, corrected the foundation, and reran verification.

During Phase 1, Codex reviewed both adapters against provider documentation, corrected their response handling, isolated AI configuration and system instructions, added streaming bounds and safe errors, and wrote regression tests with simulated upstream responses. The separate live smoke check was skipped because usable provider credentials were absent. The implementation status records the observed verification results.

During Phase 1.1, Codex integrated the selected hosted NVIDIA model into the OpenAI-compatible adapter, tested the supported native schema shape, and added safe upstream diagnostics and regression cases. The live verification sent synthetic text only. The NVIDIA credential was loaded from the ignored environment file, and the implementation status records the observed live results.

OpenCode drafted Phase 2's deterministic extractors, hybrid pipeline, route opt-in, and tests. Codex diagnosed the build failures, corrected numeric parsing and evidence anchoring, simplified reconciliation and degradation handling, and added end-to-end and unit regression coverage. Verification results and the synthetic live run are recorded in the implementation status.

OpenCode drafted the Phase 3 classification schema, analysis service, endpoint, and tests. Codex independently reviewed the draft and verified the submitted proposal example. Codex added narrow source assertion checks, quarantined model interpretations, corrected source spans and semantic mode routing, and added tests for contradictions, unsupported inferences, and degradation. The implementation status records the independent automated and live results.

OpenCode implemented the initial Phase 4 questionnaire schema, deterministic generator, and analysis API extension. Codex independently reviewed the committed implementation, corrected context and answer checks, grouped conflicting values, added traceable missing-decision IDs, and verified actual responses with the proposal example, a fully specified request, and degraded-mode regressions. The implementation status records the automated and bounded live results.

OpenCode drafted the frontend workspace, classification board, evidence inspector, brief studio, and checklist. Codex recovered the existing components, unified brief and checklist generation, corrected the browser request and stale-result behavior, and added verification for editing, resetting, and copying. The browser tests use a fixture for the existing analysis endpoint and the actual Chromium clipboard.

Codex implemented the Phase 5D questionnaire panel and connected it to the validated analysis response and existing evidence inspector. Chromium tests use synthetic analysis responses to verify priority filtering, source links, quotation checks, empty and degraded states, clipboard behavior, and stale-response handling. No additional model inference was used.

Codex performed the Phase 5E integration audit, corrected verified workspace and classification edge cases, added fixture-based regression tests, and drove the local production application in Chromium with synthetic requests against NVIDIA. The implementation status records the live results, any follow-up checks, and the separate deterministic suite results. Browser captures use synthetic source text.

Codex implemented the Phase 6A Dexie workspace store, save and restore validation, privacy and data controls, and deterministic regression tests. The browser tests use synthetic analysis responses and Chromium IndexedDB. Phase 6A verification made no live provider calls.

Codex audited and implemented Phase 6B inference admission, optional shared quotas, credential reflection checks, browser response headers, and deployment documentation. Verification used synthetic traffic and a simulated quota REST backend. No NVIDIA, Upstash, or Vercel resources were provisioned or called during local tests. Official Vercel, Upstash, and NVIDIA documentation informed the deployment and privacy findings.

Codex audited the local Git history for Phase 7A, made the deployment runtime and function limits explicit, and prepared the GitHub, Upstash, and Vercel runbook from official documentation. Verification ran locally without publishing the repository, provisioning services, or calling an AI provider.

Codex performed the final Round 2 classification audit using one synthetic request from Chromium against the hosted application and NVIDIA. Codex updated the source assertion and questionnaire rules, and tested the corrections locally with synthetic provider fixtures. The observed hosted results and the locally corrected results are recorded separately in the implementation status.

## Reused Components

| Component | Source | Modifications |
|-----------|--------|---------------|
| Next.js App Router template | `create-next-app@latest` | Customised layout, metadata, globals.css |
| Button | shadcn/ui patterns and Radix Slot | Manually authored with variants and `cn()` |
| Card | shadcn/ui patterns | Manually authored card primitives |
| Input | shadcn/ui patterns | Manually authored input primitive |
| Dexie patterns | Dexie.js documentation | Custom schema for projects, versions, audits |

## Code Not Authored by the Implementation Agent

- `next.config.ts` — generated by `create-next-app`
- `tsconfig.json` — generated by `create-next-app` (strict mode confirmed)
- `eslint.config.mjs` — scaffolded by `create-next-app`; Codex excluded generated test reports
- `.gitignore` — scaffolded by `create-next-app`; Codex made the environment example trackable
- `next-env.d.ts` — generated by Next.js
- `package-lock.json` — generated by npm

## AI Usage Boundaries Respected

- No AI API keys exposed to the browser.
- No fake AI analysis or fabricated extraction results.
- No unsupported assumptions presented as confirmed requirements.
- Extraction candidates stay unconfirmed. Classification happens in later phases.
- Domain schemas enforce quotation/span consistency. Exact text and source bounds are checked by a separate helper when the original text is available.
- The extraction prompt instructs the model NOT to calculate character offsets — offsets are computed programmatically.
- Mock provider is disabled in production — no silent fallback to fake analysis.
- Implementation stops at Phase 7A.
- Classification never presents unsupported assumptions as confirmed requirements.
- No external databases, authentication, Docker, Kubernetes, microservices, or vector databases.
- Existing `docs/hackthefuture last.pdf` preserved.

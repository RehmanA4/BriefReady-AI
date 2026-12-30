# BriefReady AI — Architectural Decisions

## Decisions

### 1. Next.js 16 with Turbopack

**Decision:** Use Next.js 16.5.3 with Turbopack and App Router.

**Rationale:** The project requires a modern React framework with server-side rendering capabilities. Next.js App Router provides the routing, server components, and API routes needed for a modular monolith. Turbopack provides fast builds and dev startup.

**Deviation:** None from the submitted proposal.

### 2. Tailwind CSS v4

**Decision:** Use Tailwind CSS v4.3.3 (installed via create-next-app template).

**Rationale:** Tailwind v4 is the latest stable version with CSS-first configuration and built-in CSS variable support. It integrates with shadcn/ui via the `@tailwindcss/turbopack` loader.

**Issue:** Tailwind v4's `@apply` directive does not resolve CSS-variable-based utilities (e.g., `bg-background`, `border-border`) in the same way as v3. Replaced `@apply` with direct `hsl(var(--...))` CSS values in `globals.css`.

**Deviation:** None functional; CSS authoring approach adjusted for v4 compatibility.

### 3. Manually authored shadcn-style primitives

**Decision:** Keep the manually authored Button, Card, and Input. Button uses Radix Slot for `asChild`. The configuration records the Nova style preference.

**Rationale:** Provides accessible, unstyled primitives (Button, Card, Input) that match the design system. Manual setup was used because the interactive `shadcn init` CLI cannot be driven non-interactively in this environment.

**Deviation:** The current primitives use HTML and Radix Slot. The project has no Base UI runtime dependency.

### 4. Zod v4

**Decision:** Use Zod v4.6.7 for runtime validation.

**Rationale:** Zod is the standard TypeScript-first schema validation library. Used for all domain type validation at API boundaries.

**Issue:** Zod v4 changed the `ZodError` API (`errors` → `issues`). Fixed in `src/server/env.ts`.

**Deviation:** None.

### 5. Browser-only Dexie / IndexedDB

**Decision:** Dexie.js is browser-only (IndexedDB), defined in `src/lib/db.ts`. Not wired to any UI in Phase 0.

**Rationale:** Client-side storage for project data aligns with the browser-only module boundary. Server-only code never imports Dexie.

**Deviation:** None — schema defined, usage deferred to Phase 1.

### 6. Server Environment Configuration

**Decision:** `src/server/env.ts` validates server env via Zod. Public variables prefixed `NEXT_PUBLIC_`. AI API keys never exposed to browser.

**Rationale:** Separation of server-only env from browser-safe public env prevents secret leakage.

**Issue:** `getServerEnv` is not a Server Action (removed `"use server"` directive) because Next.js requires Server Actions to be async.

**Deviation:** None.

### 7. Health Endpoint

**Decision:** `GET /api/health` returns `{ status, service, environment, timestamp }`.

**Rationale:** Provides a simple liveness/readiness check for deployment platforms and smoke tests.

**Issue:** `export const dynamic = "force-dynamic"` is incompatible with `nextConfig.cacheComponents: true`. Removed the `dynamic` export.

**Deviation:** None.

### 8. Independent Classifications

**Decision:** RequirementClassification, EvidenceStrength, ConflictStatus, and ReviewStatus are separate, uncoupled types.

**Rationale:** Per architecture rules, these classifications must remain independent and never coupled.

**Deviation:** None.

### 9. UTF-16 Offsets

**Decision:** All source spans use JavaScript string indices (UTF-16 code units), inclusive start, exclusive end.

**Rationale:** Compatible with JavaScript string indexing (`slice`, `substring`, `charCodeAt`).

**Deviation:** None.

### 10. No External Databases / Auth / Docker / K8s

**Decision:** No external databases, authentication, Docker, Kubernetes, microservices, or vector databases.

**Rationale:** Per engineering constraints, Phase 0 is a local-first, modular monolith foundation.

**Deviation:** None.

### 11. No Fake AI Analysis

**Decision:** No fabricated extraction results or fake AI analysis.

**Rationale:** Per engineering constraints, only exact source quotations are used; no unsupported assumptions.

**Deviation:** None.

### 12. Vitest in the Node environment

**Decision:** Run pure domain tests in Vitest's Node environment. The configuration uses an explicit ES module.

**Rationale:** Fast, Node-native test runner compatible with TypeScript and ESM.

**Compatibility:** Keep Vite as an explicit Vitest peer and use supported Node types. Browser coverage runs in Playwright Chromium.

**Deviation:** None.

### 13. Playwright for E2E

**Decision:** Playwright with Chromium for end-to-end tests.

**Rationale:** Industry-standard E2E test runner with built-in browser management.

**Deviation:** None.

### 14. Independent Phase 0 integration review

The installed Next.js lint configuration depends on `eslint-plugin-import@2.32.0`, whose peer range ends at ESLint 9. ESLint 9.39.5 is also marked deprecated by npm. Phase 0 uses it to keep the dependency graph peer-compatible. Revisiting that pin depends on compatibility across the Next.js lint stack.

The homepage already used a system font stack. Removing the unused Geist imports eliminates a build-time Google Fonts fetch. Tailwind v4 theme variables expose the existing semantic colors as utilities.

Chrono-node, Zustand, and Lucide remain available choices for the proposed workflow. Phase 0 has no runtime callers for them. Playwright is installed through `@playwright/test`, and the pure domain suite needs neither jsdom nor the optional Vitest UI.

### 15. AI provider abstraction without framework dependencies (Phase 1)

**Decision:** Implement the AI provider abstraction using native `fetch` rather than installing AI SDK packages (e.g., `@google/generative-ai`, `openai`).

**Rationale:** Avoids unnecessary dependencies and premature abstraction. Each provider has a different SDK with different versioning and breaking changes. Native `fetch` gives full control over request shaping, error handling, and structured output configuration.

**Providers supported:**
- Google Gemini via the native Generative Language API (`generativelanguage.googleapis.com`)
- OpenAI-compatible endpoints (NVIDIA NIM, Groq, etc.) via chat completions
- Deterministic mock provider for automated testing only

**Deviation:** None from the submitted proposal.

### 16. Structured output via provider-native mechanisms (Phase 1)

**Decision:** Use provider-specific structured output where supported:
- Gemini uses `responseMimeType` and `responseJsonSchema` in `generationConfig`.
- OpenAI-compatible: `response_format: { type: "json_object" }`

**Rationale:** Provider-native structured output is more reliable than post-processing unstructured text. All provider responses are additionally validated with Zod as defense in depth.

**Deviation:** None from the submitted proposal.

### 17. Mock provider disabled in production (Phase 1)

**Decision:** The registry requires explicit provider configuration. The mock is restricted to explicit development and test use and returns an empty fixture response marked as mock data.

**Rationale:** Prevents production from silently returning fake analysis when a live provider fails. The registry returns "unavailable" if no live provider is configured, rather than falling back to mock.

**Deviation:** None from the submitted proposal.

### 18. Extraction candidates are not confirmed requirements (Phase 1)

**Decision:** The `POST /api/extract` endpoint returns semantic extraction candidates and missing decisions. These are explicitly NOT labeled as confirmed requirements. The `RequirementClassification` (`confirmed`/`unclear`/`missing`) is not assigned by the extraction layer.

**Rationale:** Per engineering constraints, never present unsupported assumptions as confirmed requirements. Confirmation, classification, and evidence verification belong to later phases (validation, intelligence, review).

**Deviation:** None from the submitted proposal.

### 19. No model-calculated character offsets (Phase 1)

**Decision:** The extraction prompt explicitly instructs the model NOT to calculate character offsets. Offsets are computed programmatically during evidence verification using `src/domains/offsets.ts`.

**Rationale:** LLMs are unreliable at character-level offset calculation. JavaScript string indexing (UTF-16 code units) is deterministic and handled by the platform, not the model.

**Deviation:** None from the submitted proposal.

### 20. Zod v4 for extraction response validation (Phase 1)

**Decision:** All provider responses are validated using `ExtractionResponseSchema` in `src/domains/extraction.ts` before being returned to the client.

**Rationale:** Defense in depth — providers may return malformed JSON, missing fields, or invalid enum values. Zod validation ensures only well-formed extraction candidates reach the client.

**Deviation:** None from the submitted proposal.

### 21. Independent Phase 1 review

The Gemini adapter reads generated text from completed response parts, and the chat adapter accepts completed messages from the standard choices envelope. Both validate the generated JSON using the shared contract. Gemini credentials use the provider's API key header. The adapters reject redirects and discard upstream error text. [Gemini Generate Content reference](https://ai.google.dev/api/generate-content) [Gemini structured output guide](https://ai.google.dev/gemini-api/docs/structured-output) [OpenAI Chat API reference](https://platform.openai.com/docs/api-reference/chat/create)

The extraction service applies an exact substring check to candidate quotations. It retains unconfirmed candidates with a null quotation and a warning when the model supplies unsupported quotation text. The source goes to a separate user channel. Semantic corroboration and evidence reconciliation remain outside Phase 1.

Per-process admission limits protect the provider budget, and retries share a single deadline. The Phase 1 route has no user identity or distributed quota store. Production configuration selects a real provider explicitly.

### 22. Hosted NVIDIA Nemotron integration

The primary extraction model is `nvidia/nemotron-3.5-super-vl-120b-a12b` through the existing OpenAI-compatible adapter. The hosted NVIDIA URL and this model ID jointly select the NVIDIA-specific options. Requests use `stream: false`, `chat_template_kwargs.enable_thinking: false`, and the 4,096-token budget from the example configuration. The initial timeout is 60 seconds, shared across attempts and bounded by client cancellation. [NVIDIA Chat Completions reference](https://docs.api.nvidia.com/nim/reference/nvidia-nemotron-3_5-super-vl-120b-a12b-infer) · [NVIDIA reasoning controls](https://docs.nvidia.com/nim/large-language-models/2.0.13/get-started/advanced/get-started-nemotron-3.5-super-vl)

The hosted endpoint returned HTTP 400 for the generated application schema and HTTP 200 for a simpler schema restricting structured values to scalars or null. The adapter sends the simpler native schema, then validates final message content against the full application Zod contract. Explicit `AI_NVIDIA_JSON_MODE=prompt` omits the native schema and retains the same validation. Both modes ignore separate reasoning text.

The requested and returned model identifiers are recorded separately because the NVIDIA service returned `private/nvidia/nemotron-3.5-super-120b-a12b` for the configured public model ID. Diagnostics expose upstream HTTP status and fixed failure categories without upstream error messages or raw responses.

### 23. Phase 2 hybrid extraction rescue

The semantic endpoint keeps its default behavior. Clients opt into hybrid mode with `?mode=hybrid` and the existing request body. Server-side rules use regular expressions and the existing Chrono-node dependency. They normalize explicit dates and basic durations, preserve incomplete dates and vague time expressions, and use local clause boundaries for negation and conditional hints.

Reconciliation matches on source location and category. It merges only one compatible deterministic rule with a uniquely anchored model quotation. Differing values, ambiguous matches, and unrelated candidates remain independent. Review links flag differing same-unit values with comparable operators and do not resolve contradictions. Hybrid mode limits deterministic output to 250 candidates and links to eight per candidate.

Deferred work includes browser-side execution, compound written counts, complex and mixed-currency amounts, conversion and rate expressions, exhaustive calendar and locale parsing, syntactic negation and conditional scope, choosing a specific occurrence of a repeated quote, advanced semantic deduplication, and conflict resolution. The MVP does not infer missing decisions from rule candidates.

### 24. Phase 3 source evidence and confirmation

An exact UTF-16 anchor establishes traceability. Confirmation uses a small set of literal source rules for explicit website or application requests, online payments, client-supplied assets, and explicit budget caps. The displayed confirmed statement uses the independently verified wording and value. An added model description or interpretation is recorded separately as unverified. Vague wording and disputed quantities remain visible for review.

Analysis reuses the shared classification, evidence, conflict, and review types. Missing decisions are labeled separately and have null evidence. The existing extraction responses are preserved, and the new analysis route shares the existing in-process provider admission limit.

### 25. Phase 4 questionnaire decisions

Questionnaire generation uses source rules and the existing analysis output. A model suggestion can link to a recognized, unanswered topic. Copy-ready wording comes from bounded templates. One blocker names the competing values in each linked conflict group. Conditional questions ask about unresolved human approval or budget thresholds. Technical payment questions require an asserted payment feature.

The additive response retains existing requirements, missing decisions, and analysis metadata. Missing decisions gain response-local IDs for traceability. Questions recheck exact quotations and offsets, and the copied questionnaire displays a limitation when analysis is degraded. Topic matching, answer recognition, and conditional parsing are intentionally limited to the supported MVP patterns.

### 26. Phase 6A local workspace

Saving is off when there is no workspace record. Opt-in creates one device-local record in the existing Dexie database. The record version controls compatibility, and the saved editor text and analysis source must match exactly before any analysis is restored. The browser validates evidence spans, the generated draft, and checklist membership independently of the API response validation.

Delete and disable remove only the saved workspace record, leaving the current tab's contents available. Clear also removes the in-memory workspace. Deletion invalidates the save session so another tab cannot recreate the deleted record with an older autosave. Concurrent edits within one active save session use the last successful write. IndexedDB failures are reported in the workspace, which remains usable for analysis.

### 27. Phase 6B provider quotas and browser security

The routes share one admission boundary and reserve request quota after body validation. A separate reservation in the provider transport accounts for each outbound attempt, including retries. The process limiter protects body reads and analysis work on each instance. Vercel WAF provides the planned edge client limit. Upstash stores only shared daily counters and uses an atomic script. Vercel inference fails closed without shared enforcement when the system environment variables are exposed.

Production HTML uses a per-request nonce and dynamic rendering. This removes the static shell so Next.js can attach the nonce to hydration scripts. Browser origin enforcement compares against the actual request host and does not use forwarded host headers or replace rate limiting. HTTPS and HSTS remain at Vercel's edge.

No service was provisioned. Any public trial requires verified provider entitlement and the pending hosting steps in [Security](./SECURITY.md).

### 28. Phase 7A deployment preparation

The repository pins the locally verified Node.js 24 major because Vercel can prefer a newer major when the package range includes one. Both inference routes set `maxDuration` to 75 seconds, leaving room for the 60-second AI transport budget, body read, and request quota lookup. The proposed hosting setup keeps the GitHub source private unless the owner approves public release. NVIDIA authorization, shared quotas, and hosted security checks remain prerequisites to enabling public live inference.

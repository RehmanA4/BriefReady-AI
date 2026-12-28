# BriefReady AI implementation status

## Phase 0 — application foundation

Phase 0 was independently verified and committed as `d80fdd2`. It established the Next.js application, browser storage schema, shared domain contracts, and module boundaries. The Phase 1 verification reran the Phase 0 domain tests and the homepage and health smoke tests.

## Phase 1 — semantic AI extraction

**Current verdict: PASS.** Phase 1.1 verified authenticated NVIDIA inference and the production extraction route. The initial Phase 1 review had a conditional pass because credentials were unavailable at that point.

The extraction endpoint accepts client text and returns schema-validated candidates, separate missing decisions, and processing metadata. It leaves the Phase 0 Requirement and EvidenceSpan contracts intact. Candidate confirmation, hybrid extraction, evidence offset reconciliation, conflict resolution, and deliverable generation remain outside Phase 1.

| Severity | Finding and correction |
|---|---|
| High | Gemini attempted to validate the outer HTTP payload as extraction output. Both providers now validate their documented completion envelopes and reject truncated or blocked output before parsing generated JSON. |
| High | Raw provider errors could reach API responses, and Gemini credentials were placed in the URL. Credentials now use headers, redirects are rejected, and the API emits fixed, status-specific errors. |
| High | Provider selection bypassed environment validation, and the request cap buffered the entire body before checking size. Extraction now requires validated configuration, streams bounded bodies, and enforces an overall provider deadline, bounded retries, and per-process rate and concurrency limits. |
| Medium | System instructions and untrusted content shared a delimiter-based message, and the service trusted model-supplied quotes and IDs. The system prompt is separate from source text, only exact quotations survive, and the service owns candidate IDs. |
| Medium | The smoke command could use mock inference and treat a key's presence as verification. The offline suite now uses provider fixtures, and the separate live smoke runs only with configured live credentials. |

## Independent verification on 28 December 2026

Windows x64, Node.js `24.21.0`, npm `11.19.0`, Next.js `16.5.3`.

| Check | Observed result |
|---|---|
| `npm install --strict-peer-deps --engine-strict --no-audit --no-fund` | Exit 0, removed three unused dependencies. `npm ls --all --json` reported no dependency problems. |
| `npm run lint` | Exit 0, no diagnostics. |
| `npm run typecheck` | Exit 0, `tsc --noEmit`. |
| `npm run test` | Exit 0, `Test Files 2 passed (2)`, `Tests 61 passed (61)`. Includes 10 Phase 0 checks and 51 Phase 1 checks with simulated upstream responses. |
| `npm run build` | Exit 0, `Compiled successfully in 2.6s`, static generation `6/6`. The homepage is static, and the health and extraction APIs are dynamic. |
| `npm run test:e2e` | Exit 0, Chromium `4 passed (8.8s)`. Covers homepage, health, missing credentials, and malformed JSON. |
| Production HTTP probes | Homepage and health returned HTTP 200. Extraction returned HTTP 503 for explicitly configured mock and HTTP 400 for malformed JSON. |
| `npm run ai:smoke` | Exit 0, `Tests 1 skipped (1)`. No live request was sent. |
| `npm audit` | Exit 0, `found 0 vulnerabilities`. |

The simulated provider checks exercised request and response formats, ambiguity, negation, conditional language, embedded instruction attempts, malformed output, timeout and cancellation, retries, invalid credentials, and rate limiting. Synthetic credentials were absent from build and production server logs, 13 browser assets, 15 prerendered files, and the sampled production HTTP responses.

Process-local limits do not provide a deployment-wide quota. Public deployments require gateway controls for access and shared rate limiting. The configured provider receives submitted source text.

## Phase 1.1 — live NVIDIA verification

Verified on 28 December 2026 using the key loaded from the ignored `.env.local`. The official `https://integrate.api.nvidia.com/v1/chat/completions` endpoint received the model ID `nvidia/nemotron-3.5-super-vl-120b-a12b` and returned `private/nvidia/nemotron-3.5-super-120b-a12b` in each successful live call below. The adapter used non-streaming native JSON schema mode, `chat_template_kwargs.enable_thinking=false`, a 60-second total provider budget, and a 4,096-token output cap. No separate reasoning content was present in these responses.

The original generated JSON schema returned HTTP 400. NVIDIA accepted the simpler native schema, and the final message passed the application Zod schema for every measured request.

| Live check | App HTTP | NVIDIA HTTP | Latency | Exact quotations | Missing decisions |
|---|---|---|---|---|---|
| `npm run ai:smoke` | Direct provider call | 200 | 5,205 ms | 4/4 | 1 |
| Case A — e-commerce | 200 | 200 | 7,164 ms | 5/5 | 2 |
| Case B — portfolio | 200 | 200 | 4,833 ms | 4/4 | 1 |
| Case C — booking | 200 | 200 | 6,721 ms | 5/5 | 3 |

Case A captured payments, the ₹25,000 maximum and client logo ownership. It marked ASAP ambiguous and classified the deliverable containing “modern” as explicit. Case B preserved five and ten pages as separate candidates, retained the prohibition on online payments, and captured client ownership of images. Case C retained SMS as conditional on budget, surfaced the budget condition separately, and marked “simple” and “soon” as ambiguous. Missing decisions were separate and candidates remained unconfirmed in all three API responses.

Final verification exited successfully for `npm run lint`, `npm run typecheck`, `npm run test` (68 passed), `npm run build` (compiled in 2.2 seconds, static generation 6/6), `npm run test:e2e` (4 passed), and `npm run ai:smoke` (1 real-provider test passed). The credential was absent from 13 browser assets, production server logs, and the sampled extraction responses. No Phase 1 integration blocker remains. The adjective handling observed in Case A remains a model-quality limitation.

## Phase 2 — deterministic and hybrid extraction

**Verdict: PASS.** The final checks below and the bounded live integration run verified the Phase 2 MVP.

The verified Phase 1.1 checkpoint is `51dc3cf`. Phase 2 began as three modified tracked files and 19 untracked source, fixture, and test files, with no staged changes. The initial unit run passed 137 tests. The initial type check failed with nine diagnostics covering imports, unsupported Chrono-node calls, and a nullable test value.

The rescue retained the existing phase boundaries and rule families. It corrected Chrono-node reference handling, numeric parsing, clause-scoped context, and evidence anchoring. A merged candidate carries the model quotation's complete UTF-16 span and both provenance IDs. Conflicting values are preserved and comparable values can receive review links. The hybrid API reports safe provider metadata on success and explicitly labels deterministic-only results when semantic inference is unavailable. The original request route still defaults to semantic extraction.

Deferred MVP scope includes browser execution, complex currency expressions and conversion, compound written numbers, exhaustive or locale-dependent dates, deep negation and conditional parsing, repeated-quotation disambiguation, advanced semantic deduplication, automatic rule-derived missing decisions, and conflict resolution. An incomplete date does not become a normalized deadline. Disagreement links remain review hints.

One authenticated request through the production hybrid route returned HTTP 200 from the app and NVIDIA in 9,173 ms. NVIDIA reported `private/nvidia/nemotron-3.5-super-120b-a12b`. The route combined nine semantic and eleven deterministic candidates into 16 candidates with 16 exact UTF-16 spans, four merges, one disagreement hint, and two separate missing decisions. The probe verified commerce, payment prohibition, page counts, the budget cap, negated budget, conditional SMS, and emoji offsets. Its ASAP check required the unmerged rule category and did not pass. Follow-up code review found that a merged timeline could also inherit a model value in place of an unset deterministic date. The final regression verifies that the date stays unset while the model proposal and both sources remain visible. The live limit was one request, so the last correction was verified offline.

| Final check | Observed result |
|---|---|
| `npm run lint` | Exit 0, no diagnostics |
| `npm run typecheck` | Exit 0 |
| `npm run test` | 11 files passed, 145 tests passed |
| `npm run build` | Compiled in 2.6 seconds, static generation 6/6, extraction route dynamic |
| `npm run test:e2e` | 5 Chromium tests passed in 10.5 seconds |

No Phase 2 MVP blockers remain.

## Phase 3 — basic evidence verification and requirement classification

**Verdict: PASS.** OpenCode's draft was reviewed against Phase 2 checkpoint `d834ba1`. The initial type check passed, and the initial unit run had 163 passes and one analysis-route test timeout.

The review found that the draft could approve an unsupported model description from a verbatim quotation, retain invalid offsets, and silently run hybrid extraction for semantic mode. Phase 3 now checks the quotation and offset pair, quarantines model interpretations, and confirms only claims covered by narrow literal source rules or a verified explicit budget cap. It preserves the core deliverable separately from vague language. Negative and conditional candidates remain scoped, and disputed values remain unclear with open conflict status and pending human review. Missing decisions are separate and their evidence fields are null.

The analysis API honors semantic mode and labels deterministic-only degradation in hybrid mode. Both endpoints use the existing provider admission budget. Phase 2 extraction and the NVIDIA adapter retain their previous behavior and response contract.

### Verification

| Check | Observed result |
|---|---|
| `npm run lint` | Exit 0, no diagnostics |
| `npm run typecheck` | Exit 0 |
| `npm run test` | 13 files passed, 170 tests passed |
| `npm run build` | Compiled in 3.4 seconds, static generation 7/7, analysis and extraction routes dynamic |
| `npm run test:e2e` | 6 Chromium tests passed in 12.2 seconds |

One no-retry authenticated production request on 28 December 2026 sent the submitted proposal's e-commerce example. Both the analysis route and NVIDIA returned HTTP 200 in 6,021 ms end to end. The provider returned `private/nvidia/nemotron-3.5-super-120b-a12b`. The response contained four confirmed statements, six unclear items, and two separate missing decisions. All ten populated UTF-16 spans matched the source. It recorded the website, online payments, ₹25,000 cap, and client logo commitment. “Modern” and ASAP remained unclear, and both five and ten pages remained unresolved. A temporary-log cleanup error in the probe wrapper was resolved separately without a second provider request.

No Phase 3 blockers remain. The literal rules cover a small subset of assertions. The single live response verifies the integration and this example, while broader entailment, extraction accuracy, and conflict resolution remain outside this phase.

## Phase 4 — missing-decision detection and clarification questions

**Verdict: PASS.** Phase 4 adds missing-decision detection and prioritized clarification questions to `POST /api/analyze`. The `QuestionGenerator` produces deterministic questions from unclear requirements, missing decisions, conflict hints, and project-context rules. Questions carry priority (blocker/high/medium/low), category, source, related IDs, reason, and exact source quotations. Duplicate questions are removed and questions already answered by the source are skipped. A copy-ready `plainText` string is included.

### Files created
- `src/domains/clarification.ts` — `ClarificationQuestion`, `QuestionnaireResult`, Zod schemas, priority ordering
- `src/modules/intelligence/questions.ts` — `QuestionGenerator` with deterministic question generation
- `test/unit/questions.test.ts` — 14 unit tests covering all acceptance criteria cases

### Files modified
- `src/domains/classification.ts` — Added `questionnaire` to `ClassificationResult` schema
- `src/modules/intelligence/analysis.ts` — Integrated question generation into `analyze()`
- `src/app/api/analyze/route.ts` — Passes `questionnaire` through in API response

### Acceptance criteria verified
- Missing-decision detector uses semantic missing decisions + deterministic project-context rules
- Detects unspecified decisions: scope, deadlines, budget, content ownership, technical dependencies, acceptance criteria, feature-specific choices
- Avoids generic irrelevant questions (payment gateways only when payments mentioned, ownership only when deliverable present)
- Generates specific clarification questions for unclear requirements, missing decisions, conflict hints
- Assigns priorities: blocker (contradictions), high (scope/budget/deadline), medium (ownership/acceptance/feature), low (optional)
- Links each question to originating requirement/missing-decision/conflict via relatedIds
- Includes concise reason for each question
- Deduplicates equivalent questions, skips questions already answered by source
- Preserves exact source evidence; missing decisions have null quotations
- Extends analysis API response with validated questionnaire data without breaking existing consumers
- Generates copy-ready plain-text questionnaire output
- Preserves degraded-mode behavior

### Final check
| Check | Observed result |
|-------|-----------------|
| `npm run lint` | Exit 0, no diagnostics |
| `npm run typecheck` | Exit 0, `tsc --noEmit` |
| `npm run test` | 14 files passed, 184 tests passed |
| `npm run build` | Compiled successfully, static generation 7/7, analyze route dynamic |
| `npm run test:e2e` | 6 Chromium tests passed |

No Phase 4 blockers remain.

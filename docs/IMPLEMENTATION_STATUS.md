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

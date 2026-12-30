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

**Verdict: PASS.** No Phase 4 blockers remain.

The independent review started from OpenCode's clean Phase 4 commit `734c6ed`, following Phase 3 checkpoint `e37d7dd`. The initial type check and all 184 tests passed. Inspection found false-positive payment questions, duplicate conflict prompts that exposed internal IDs, and unchecked model suggestions for answered decisions.

The questionnaire now asks one blocker per linked conflict group and gives the customer the competing values. Context checks suppress recognized answers and require active product payment scope for a gateway question. Model suggestions can link to supported unanswered topics, with copy-ready wording produced by templates. Requirement IDs and response-local missing-decision IDs identify related entries. All populated quotation spans are rechecked against the original request. Degraded status appears in both metadata and the copied questionnaire.

The mocked submitted proposal example preserved the existing requirements, produced a single five-versus-ten-page blocker, and did not reopen the stated budget or logo ownership. The fully specified fixture produced zero questions despite stale model suggestions. The existing extraction routes and NVIDIA adapter are unchanged. Questionnaire generation makes no additional AI call.

Supported topic and answer detection is rule-based. Unrecognized topics and complex scoping, ownership, or conditional phrasing may require manual review. A blank questionnaire means the rules found no supported question in that request.

One no-retry authenticated production request using the submitted proposal example returned HTTP 200 from both the analysis API and NVIDIA in 8,385 ms. NVIDIA reported `private/nvidia/nemotron-3.5-super-120b-a12b`. The questionnaire contained seven questions. The five-versus-ten-page count was the sole blocker. Gateway selection and a date to replace ASAP were high priority. The four medium-priority items covered modern design, product images and descriptions, acceptance checks, and the page list. The budget cap and logo supply were not asked again. All six populated quotation spans matched the source, all links resolved, and three links pointed to model-suggested missing decisions.

| Final check | Observed result |
|---|---|
| `npm run lint` | Exit 0, no diagnostics |
| `npm run typecheck` | Exit 0 |
| `npm run test -- --maxWorkers=4` | 14 files passed, 191 tests passed |
| `npm run build` | Compiled in 2.9 seconds, static generation 7/7, analysis and extraction routes dynamic |
| `npm run test:e2e` | 6 Chromium tests passed in 16.3 seconds |

The four-worker unit run avoided first-import hook timeouts observed when the unrestricted suite ran concurrently with lint and type checking. Unit assertions and timeouts stayed intact.

## Phase 5C — editable brief and developer checklist

**Verdict: PASS.** No Phase 5C blockers remain.

The workspace, classification board, evidence inspector, and initial Phase 5C components were present as local changes. The committed history ended at `734c6ed`, so the reported Phase 5B baseline had no separate commit to compare. Staged changes from the Phase 4 review were preserved.

The initial type check failed on a mismatched generator signature, an incomplete missing-decision fixture, and tests reading brief sections from the analysis response. The initial suite reported 211 passed and four failed. The workspace source editor also used Node-style byte counting and did not bind its displayed value to the source state.

The workspace now checks the analysis response against the existing wire contract and retains the source snapshot associated with each result. Changing the source aborts the active request and clears its result. Late responses are ignored, including when transport cancellation is ineffective. The request size uses the UTF-8 byte count of the JSON posted to the API.

A pure generator builds both the editable brief and the developer checklist. It rechecks each quotation against its source span. Budget, timeline, and client responsibilities have their own sections. Unresolved or unsupported items stay out of confirmed deliverables. Conditional and negative statements retain their source context and exact evidence. User edits and checklist completion are local to an analysis session. Brief reset requires confirmation, and copy actions display the clipboard result.

The Phase 5C flow uses the existing analysis request. Draft persistence and cross-session checklist state are outside this phase.

The browser test fed the original e-commerce example through the workspace using a verified-shape analysis fixture. The website and payments were the only checklist items. The ₹25,000 cap and client logo stayed in separate brief sections. The five- and ten-page counts, “modern,” and ASAP stayed unresolved. Editing and resetting the draft left the highlighted source evidence unchanged. Both copy buttons wrote the expected text to Chromium's clipboard. A separate test delivered an older response after a newer one and verified that the current brief stayed visible.

| Final check | Observed result |
|---|---|
| `npm run lint` | Exit 0, no diagnostics |
| `npm run typecheck` | Exit 0 |
| `npm run test -- --maxWorkers=4` | 15 files passed, 218 tests passed |
| `npm run build` | Compiled in 3.2 seconds, static generation 7/7, analysis and extraction routes dynamic |
| `npm run test:e2e -- --workers=4` | 9 Chromium tests passed in 17.5 seconds |

The clipboard test accounts for Windows CRLF normalization. The browser check did not use a live provider, and the existing NVIDIA integration was left intact.

## Phase 5D — client questionnaire

**Verdict: PASS.** No Phase 5D blockers remain.

The workspace renders the questionnaire from the validated analysis response. Questions display in blocker, high, medium, and low order, with reasons and filter counts derived from the question list. Related requirement IDs open the existing evidence inspector. Related missing decisions display their description and reason without a quotation. Any question quotation must match the original source at its UTF-16 offsets before the card displays it.

Individual copy actions write the question text. Copy All Questions writes the API's complete plain-text questionnaire regardless of the selected filter. Both actions report the clipboard result. Empty questionnaires prompt the user to review the requirements and missing decisions. Limited analysis keeps its warning. The questionnaire shares the workspace's analysis revision and is cleared when the source changes.

Browser checks use synthetic analysis fixtures and Chromium clipboard access. Phase 5D uses the existing analysis request and questionnaire generator. Filters reset with each analysis, and copy actions depend on browser clipboard access.

The browser suite verified the proposal questionnaire, priority order and filtering, linked evidence and exact quotations, rejection of an offset-mismatched quotation, empty and degraded results, successful copy and clipboard denial, source edits, and a late response that ignored cancellation.

| Final check | Observed result |
|---|---|
| `npm run lint` | Exit 0, no diagnostics |
| `npm run typecheck` | Exit 0 |
| `npm run test -- --maxWorkers=4` | 15 files passed, 218 tests passed |
| `npm run build` | Compiled in 3.2 seconds, static generation 7/7 |
| `npm run test:e2e -- --workers=4` | 12 Chromium tests passed in 34.3 seconds |

## Phase 5E — integration verification and UI polish

**Verdict: PASS.** No Phase 5E blockers remain.

The workspace keeps one validated analysis snapshot across classification, evidence, draft, checklist, and questionnaire. Classification totals come from the rendered arrays. Missing decisions have a dedicated panel. Requirement cards and brief generation use the explicit open-conflict status, and requirement selection moves keyboard focus to the shared evidence inspector. Source evidence is validated with UTF-16 offsets. Clipboard feedback, loading and error announcements, contrast, and small-screen wrapping were checked independently.

The production browser audit exposed a clause-wide page-count conflict that obscured the e-commerce deliverable, a booking deliverable obscured by an adjacent SMS condition, repeated SMS questions and constraint text, and a suggested budget decision after the source already supplied a cap. The analysis now preserves the narrow, independently asserted deliverable. The brief uses the relevant contextual clause once, the questionnaire merges equivalent SMS prompts, and already-set project caps suppress the narrowly matched redundant suggestion. The rules cover a limited set of literal patterns. Counts and exact quotation matches do not establish general extraction accuracy.

### Initial authenticated browser run

Four synthetic requests ran sequentially from the local production browser, without provider retries. All returned HTTP 200 from the analysis route and NVIDIA in hybrid mode. NVIDIA returned `private/nvidia/nemotron-3.5-super-120b-a12b` for the configured `nvidia/nemotron-3.5-super-vl-120b-a12b` model. Counts show confirmed, unclear, and missing decisions. Quotation totals include requirements and questionnaire items.

| Case | Browser latency | Counts | Exact quotations | Observations before follow-up corrections |
|---|---:|---:|---:|---|
| A, e-commerce | 12,068 ms | 3 / 5 / 3 | 14/14 | One page-count blocker. The payment deliverable, ₹25,000 cap, logo responsibility, modern design and ASAP were represented. The website was absent from the checklist. |
| B, booking | 14,730 ms | 0 / 10 / 3 | 15/15 | SMS stayed out of unconditional scope. The questionnaire repeated the SMS allocation question three times, and the booking deliverable was absent. |
| C, portfolio | 7,071 ms | 3 / 6 / 1 | 10/10 | ₹20,000 was the cap. The brief preserved the excluded payment feature and rejected ₹50,000, with repeated text. Image supply remained the client's responsibility. Four pages remained unclear. The questionnaire did not reopen the budget or ask for a gateway. |
| D, vague website | 7,454 ms | 1 / 5 / 3 | 6/6 | Only the website entered the checklist. Style and affordability remained unclear. The questionnaire asked for deadline, budget, and acceptance. |

Two targeted production follow-ups checked the live fixes. Both returned HTTP 200 from the route and NVIDIA in hybrid mode with the same model identifier. A took 11,470 ms, with 4 confirmed, 5 unclear, 3 missing, and 15/15 exact quotations. The website and online payments both appeared in the checklist. The ₹25,000 cap, client logo, conflicting page counts, modern style, and ASAP retained their separate roles. B took 9,895 ms, with 1 confirmed, 7 unclear, 3 missing, and 11/11 exact quotations. The booking application was the sole checklist item. The conditional SMS line and allocation question each appeared once. “Simple” and “soon” remained unclear. C and D were exercised live in the initial run, and the C-side budget and negative-scope corrections were verified with controlled regressions.

The corrected e-commerce run verified keyboard evidence navigation, the highlighted quotation after a manual brief edit, and all three clipboard outputs. Chromium reported no console errors in the six live runs. The final desktop and mobile captures use the corrected e-commerce response at 1536×1080 and 390×844, with no horizontal overflow at those widths.

The local production client asset scan found no credential matches across 13 files. `npm audit` reported zero vulnerabilities in the configured registry.

Phase 6 should cover public API abuse protection and shared quotas, client-data handling and provider retention review, and production security headers. Current admission limits are local to one process. No public deployment was used for this review.

| Final check | Observed result |
|---|---|
| `npm run lint` | Passed |
| `npm run typecheck` | Passed |
| `npm run test -- --maxWorkers=4` | 226 passed across 15 files |
| `npm run build` | Compiled in 4.2 seconds, static generation 7/7 |
| `npm run test:e2e -- --workers=4` | 14 Chromium tests passed in 38.3 seconds |
| `npm audit` | 0 vulnerabilities reported |

Controlled verification covered provider timeout, invalid provider and API output, explicit deterministic-only degradation, empty and oversized requests, clipboard denial, and late responses. Mobile keyboard and UTF-16 offset checks passed at 320 pixels wide.

## Phase 6A — browser-local persistence and data management

**Verdict: PASS.** No Phase 6A blockers remain.

The existing Dexie database now stores an optional workspace record. It contains the original source, the validated analysis and questionnaire, the generated and edited brief, the checked deliverable IDs, and the last successful save time. Restoring the record makes no AI request. The validator rejects incompatible versions, mismatched source text and UTF-16 evidence, and briefs or checklist IDs that do not match the analysis.

The Local Workspace panel displays opt-in, save status, and the last saved time. Confirmed deletion or disabling removes the saved record and keeps the current workspace in memory. Confirmed clearing also empties the current workspace and cancels any active analysis. A save session cannot recreate a record deleted in another tab. The old project, version, and audit stores are preserved.

The saved data excludes provider diagnostics, raw responses, authorization headers, credentials, and server configuration. Recognizable credentials in workspace text block a save. Arbitrary pasted secrets cannot be identified reliably, so the interface warns about the lack of application encryption and shared browser profiles. Local saving does not control external processing when Analyze is selected.

Storage is limited to one saved workspace per browser profile and origin. Browser data clearing can remove the saved copy. Rapid changes or a failed write can leave an earlier successful save on disk. The UI reports storage failures, and analysis continues to work in the current tab.

| Final check | Observed result |
|---|---|
| `npm run lint` | Passed |
| `npm run typecheck` | Passed |
| `npm run test -- --maxWorkers=4` | 231 passed across 16 files |
| `npm run test -- --maxWorkers=4 test/unit/workspace-record.test.ts` | 5 focused tests passed |
| `npm run build` | Passed, static generation 7/7 |
| `npm run test:e2e -- --workers=4` | 21 Chromium tests passed in 33.1 seconds |

Browser checks verified IndexedDB migration, complete refresh restoration without a second analysis request, source invalidation, clear and deletion, cross-tab stale write prevention, corrupt records, unavailable IndexedDB, and quota failure. Verification used synthetic fixtures and made no live AI requests.

## Phase 6B — production security and deployment readiness

**Verdict: CONDITIONAL PASS for deployment.** Shared quota code and the application protections are implemented locally. The hosted quota backend, Vercel firewall and TLS behavior, and authorization for judge-facing provider use still need verification before any public launch.

The audit found process-only request accounting, unmetered provider retries, concurrency admission after body reading, missing production browser headers, and no explicit browser origin enforcement. The inference routes now share a bounded intake path and retain their successful response contracts. Defaults are 10 requests per minute for a Vercel-confirmed client on each process, 30 total per minute per process, and four concurrent operations per process. Daily defaults are 250 admitted requests and 300 provider attempt reservations across both routes. Shared mode counts attempts, including retries, through an atomic optional Redis backend. Vercel inference fails closed when the shared backend is missing or unavailable and system environment variables are exposed. Local memory mode provides process-scoped limits for development and single-process use.

Production HTML applies a request nonce, same-origin browser connections, and no shared document caching. The workspace keeps its existing clipboard and IndexedDB behavior. API responses retain no-store, and public JSON errors omit exception details. The configured NVIDIA credential and quota token are excluded from client data, and configured credential reflection is rejected. Prompt separation, output validation, and source evidence checks remain in place.

The [deployment and security guide](./SECURITY.md) records the exact configuration, scope of local controls, and pending host checks. It also records NVIDIA trial terms and the model's data-use disclosure. No inference retention duration or production entitlement was verified. No live provider, hosted quota service, or public deployment was used in this phase.

The first production browser pass found a same-origin mismatch between Next's internal request URL and the browser's host, then identified the Zod eval capability probe under CSP. The final build checks the browser's actual Host header and uses non-JIT browser validation. Chromium observed no CSP violations in the same-origin analysis test. The full production suite verified clipboard, IndexedDB, and workspace behavior with the nonce policy enabled.

| Final check | Observed result |
|---|---|
| `npm run lint` | Passed |
| `npm run typecheck` | Passed |
| `npm run test -- --maxWorkers=4` | 244 passed across 17 files |
| `npm run build` | Passed with dynamic workspace rendering and the nonce proxy |
| `npm run test:e2e -- --workers=4` with `PLAYWRIGHT_PRODUCTION=1` | 23 Chromium tests passed in 18.6 seconds |
| `npm audit` | 0 vulnerabilities reported |
| Production client asset scan | 16 assets scanned and 0 matches for the configured NVIDIA credential |

Credential reflection, error response and logging, prompt separation, concurrency, and counter failure tests used synthetic values. The shared quota transport tests simulate REST responses and do not establish hosted quota enforcement.

## Phase 7A — deployment preparation

**Preparation complete. Public deployment is pending.** The starting branch was clean, at `9f17ef8` on `master`, with seven commits and no configured remote. The audit scanned tracked history and local Git objects for the configured credential and common secret formats. There were no known credential matches or historical private environment/key files. Pattern matches were empty example values and synthetic test fixtures. The original competition proposal and author information remain in the history. Public source release requires the owner's visibility, rights, and privacy review.

The project pins Node.js 24.x in the manifest and lockfile. The production build emitted `maxDuration: 75` for both inference routes with Next.js's Node.js runtime. Separate local production instances simulated Vercel production with memory quotas, production with Upstash credentials missing, and preview with Upstash credentials missing. In all six route checks, the application returned HTTP 503 with `protection_unavailable`, `Retry-After: 5`, and `Cache-Control: no-store`. No live provider or quota calls were made.

The [deployment runbook](./DEPLOYMENT.md) describes the manual private GitHub upload, Upstash Free and Vercel Hobby configuration, exact environment table and combined WAF rule, and hosted verification sequence. The NVIDIA trial does not establish approval for public judge-facing inference. OpenAI and Gemini remain possible alternatives using the existing adapters, subject to account terms, privacy, and cost approval. No changes were pushed, no hosting resources were created, and no provider was activated.

| Verification | Observed result |
|---|---|
| `npm run lint` and `npm run typecheck` | Passed |
| `npm run test -- --maxWorkers=4` | 244 passed across 17 files |
| `npm run build` | Passed on Node.js 24.21.0 with both inference function caps verified |
| `npm run test:e2e -- --workers=4` with `PLAYWRIGHT_PRODUCTION=1` | 23 Chromium tests passed |
| `npm audit` | 0 vulnerabilities reported |

## Round 2 final production verification and classification audit

**Conditional pass.** A signed-out Chromium session opened the public workspace and submitted one synthetic Azure dashboard request. `POST /api/analyze` returned HTTP 200 in 9,421 ms from submission to parsed response. The application's safe metadata reported NVIDIA HTTP 200, model `private/nvidia/nemotron-3.5-super-120b-a12b`, hybrid mode, and no degradation. No credentials or raw provider responses were collected. A successful authenticated inference does not establish authorization for public use of the NVIDIA entitlement.

The deployed app showed 1 confirmed requirement, 10 unclear requirements, 3 missing decisions, and 11 total candidates. The earlier user observation had 4 missing decisions. All 14 populated requirement and questionnaire quotations matched their source at the recorded UTF-16 offsets. Missing decisions had null evidence fields. The budget cap was confirmed, the developer checklist was empty, and the questionnaire asked three questions covering the deadline, usability, and security. The dashboard, suspicious-login detection, email alerts, and client-provided Azure access had exact source support but fell outside the deployed classifier's narrow confirmation rules.

The local correction adds bounded source rules for named deliverables, explicit actions, and client handoffs. It checks exact spans, preserves qualifiers and contradictory values for review, and asks supported implementation questions separately. The route regression replays synthetic quotations representative of the hosted result. It returns 5 confirmed, 6 unclear, 3 missing, and 11 total candidates. The brief and checklist include the dashboard, suspicious-login detection, and email alerts as developer scope. The ₹40,000 cap and client-provided access appear separately. The seven questions include the alert service, detection criteria, hosting, delivery date, usability, security, and acceptance. Warehouse inventory and support ticket regressions exercise the same rules. The rules remain limited to supported phrasing and do not measure general extraction accuracy.

The public workspace and `GET /api/health` returned HTTP 200 without sign-in. HTTP redirected to HTTPS with status 308. Chromium received HSTS, nonce CSP with `strict-dynamic` and frame denial, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, Referrer-Policy, and Permissions-Policy. Analysis returned `Cache-Control: no-store` and no CORS grant. The browser reported no uncaught page errors during the hosted run. Local shared-quota tests use a simulated REST backend and verify cross-route enforcement, provider-attempt accounting, and HTTP 429 with `Retry-After`. The single hosted success showed admission was available. Direct hosted Upstash counters, quota denials, and Vercel WAF enforcement were not verified. Verify those in an isolated, provider-disabled environment using the [deployment runbook](./DEPLOYMENT.md#hosted-verification-checklist). The local classification correction has not been deployed.

| Verification | Observed result |
|---|---|
| `npm run lint` | Passed |
| `npm run typecheck` | Passed |
| `npm run test -- --maxWorkers=4` | 258 passed across 17 files |
| `npm run build` | Production build passed |
| `npm run test:e2e -- --workers=4` with `PLAYWRIGHT_PRODUCTION=1` | 25 Chromium tests passed in 27.3 seconds |
| `npm audit` | 0 vulnerabilities reported |

## Round 2 release verification

**Conditional pass.** The classification release commit `005efcafc1f66f6062e0d120b1bbceececaca565` was pushed to `main`. Vercel’s GitHub status for the exact commit was `success` with “Deployment has completed.” The Vercel dashboard required sign-in, so the alias-to-commit assignment could not be read directly. The [public production URL](https://brief-ready-ai-liart.vercel.app) and `/api/health` both returned HTTP 200 in a fresh Chromium context without sign-in. HTTP redirected to HTTPS with status 308. HSTS, nonce CSP, frame denial, `nosniff`, Referrer-Policy, and Permissions-Policy passed the hosted check.

Chromium intercepted one synthetic Azure analysis response on the production origin. The exercised UI showed the dashboard, suspicious-login detection, and email alerts as three checklist items. The brief showed the ₹40,000 maximum separately from the client-provided Azure access. Exact evidence highlighting, manual editing without changing source evidence, checklist interaction, questionnaire filtering, and four clipboard actions passed. Changing the source cleared the old results. The workspace fit a 390px viewport with no horizontal overflow, and Chromium recorded zero uncaught page errors. This check made zero production inference calls. The corrected live Azure result remains unverified because authorization for public NVIDIA usage was not documented.

The hosted Upstash and Vercel WAF denial checks were not run. No authenticated platform access or prepared provider-disabled environment with an isolated quota namespace was available. Production limits and provider configuration were left in place. The existing local quota fixture results remain separate from hosted enforcement.

GitHub reported the repository was already public. Visibility was left unchanged. A pre-release audit covered 123 tracked files and 234 distinct file versions across 9 reachable commits. The configured credential, common secret patterns, and sensitive filenames produced no real credential findings. Pattern matches came from synthetic security fixtures. The proposal PDF contains the participant name, with no email, phone number, private identifier labels, or credential markers found in the extracted text. Older commits retain author addresses outside GitHub’s no-reply domain, and no standalone license file is tracked. Confirm publication rights for the proposal and review historical author addresses before wider promotion. The release commit uses GitHub’s no-reply address.

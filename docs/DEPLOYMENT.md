# Phase 7A deployment runbook

Deploy or publish only after explicit approval. No GitHub remote, Vercel project, Upstash database, or live hosted provider was configured during Phase 7A.

## GitHub publication

The audited baseline was `9f17ef8` on `master`, with seven commits and no remote. The README identifies this as a private competition submission. The proposal PDF, participant information, and ordinary commit email metadata are in the history. Before making source public, review competition rules, proposal distribution rights and assets, and consent to publish author metadata. Deleting a file in a new commit leaves earlier copies in history.

1. Review and commit the Phase 7A changes locally. Run `git status --short`, `git diff --check`, and `git check-ignore .env.local`. Review any additional commits for credentials and private content. Check that the release commit's author email is verified on the GitHub account connected to Vercel.
2. Once upload is authorized, create an empty **private** GitHub repository called `BriefReady-AI` in your personal account. Leave the README, license, and gitignore checkboxes off. Hobby can use a personal private repository when the commit author owns the Vercel Hobby project and is linked to GitHub. Judges can access an authorized hosted app while the source stays private. [GitHub import instructions](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github) · [Vercel Git requirements](https://vercel.com/docs/git)
3. Add the remote and push the reviewed branch. Authenticate with your Git credential manager. Keep credentials out of the remote URL.

```powershell
git remote add origin 'https://github.com/YOUR_GITHUB_USERNAME/BriefReady-AI.git'
git push -u origin master
```

Verify the SHA on GitHub. Only change visibility under **Settings → General → Danger Zone → Change repository visibility** after separate approval. Resolve any redaction or history cleanup before public release. The targeted Git scan cannot certify arbitrary confidential material or publication rights.

## Upstash Free

1. In the [Upstash Console](https://console.upstash.com/), choose **Redis → + Create Database**. Name it `briefready-quotas`. Select a primary region near the Vercel functions and leave optional read regions empty.
2. Choose **Next → Free**, confirm the price is zero, then create the database. Stay on Free. The app uses this database only for rate-limit counters. [Upstash database creation](https://upstash.com/docs/redis/overall/getstarted) · [Upstash pricing](https://upstash.com/pricing/redis)
3. Open the database's **Details → REST API** section. Copy the HTTPS **Endpoint** into `UPSTASH_REDIS_REST_URL` and the write-capable **Token** into the sensitive Vercel variable `UPSTASH_REDIS_REST_TOKEN`. Use the endpoint root without a command path or query. The read-only token cannot increment counters. [Upstash REST credentials](https://upstash.com/docs/redis/features/restapi)
4. Deployments using the same provider credential must share the Redis database and quota namespace. Use an isolated verification namespace while provider credentials are absent.

## Vercel Hobby

Confirm the intended use qualifies for Hobby and that deployment is approved before clicking **Deploy**. [Hobby plan](https://vercel.com/docs/plans/hobby) · [Vercel terms](https://vercel.com/legal/terms)

1. In your personal Hobby scope, use **Add New → Project → Import Git Repository**. Connect GitHub and grant Vercel access to the approved repository. Select the **Next.js** preset, root `.`, install command `npm ci`, build command `npm run build`, and the default Next.js output directory. Leave static export off. [Git import](https://vercel.com/docs/git) · [Build settings](https://vercel.com/docs/builds/configure-a-build)
2. Confirm Node.js **24.x** under **Settings → Build and Deployment** and `main` under **Settings → Environments → Production → Branch Tracking**. The package engine pins the Node major. Confirm **Fluid compute** under **Settings → Functions**. Both inference routes export a **75-second** cap. The 10-second body deadline, request quota lookup of up to 1.5 seconds, and 60-second provider deadline fit within that cap with 3.5 seconds left for remaining work. The provider deadline includes retries, response reads, and per-attempt quota checks. [Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) · [Function duration](https://vercel.com/docs/functions/configuring-functions/duration)
3. In **Settings → Environment Variables**, enable **Enable access to System Environment Variables**. Verify that the platform supplies `VERCEL=1` and the correct `VERCEL_ENV`. Explicitly set `API_QUOTA_BACKEND=upstash` in each hosted environment. Use normal Vercel ingress so its client IP header remains authoritative. [System environment variables](https://vercel.com/docs/environment-variables/system-environment-variables) · [Request headers](https://vercel.com/docs/headers/request-headers)
4. Enter the settings below for the environment under test. Leave the AI credential unset during the first hosted checks. Mark both service credentials as sensitive. Changes to environment settings need a new deployment. [Environment variables](https://vercel.com/docs/environment-variables)
5. Once deployment is authorized, deploy the reviewed branch with live inference still disabled. Check the commit and runtime in the build details. Keep previews protected. Verify **Deployment Protection → Standard Protection** and use the production domain for judge access only when approved. Standard Protection protects other deployment URLs while leaving production domains accessible. [Deployment Protection](https://vercel.com/docs/deployment-protection)

### Configuration table

Examples contain no credentials. Enter real tokens directly in the appropriate sensitive fields and keep them out of Git, client bundles, shell command lines, and screenshots.

| Variable | Purpose | Safe example |
|---|---|---|
| `VERCEL` | Platform flag for hosted quota protection and trusted IP handling | `1` (automatic) |
| `VERCEL_ENV` | Platform deployment target | `production` or `preview` (automatic) |
| `NODE_ENV` | Framework runtime mode | `production` (automatic) |
| `API_QUOTA_BACKEND` | Required shared quota selection on Vercel | `upstash` |
| `UPSTASH_REDIS_REST_URL` | Required HTTPS root endpoint for quota counters | `https://example-redis.upstash.io` |
| `UPSTASH_REDIS_REST_TOKEN` | Required server-only write token | `<UPSTASH_WRITE_TOKEN>` |
| `API_QUOTA_NAMESPACE` | Counter namespace | `briefready` |
| `API_CLIENT_REQUESTS_PER_MINUTE` | Limit per Vercel-confirmed IP and process | `10` |
| `API_PROCESS_REQUESTS_PER_MINUTE` | Limit across both routes per process | `30` |
| `API_PROCESS_CONCURRENCY` | Concurrent body reads and analyses per process | `4` |
| `API_DAILY_REQUEST_LIMIT` | Admitted requests across both routes per UTC day | `250` |
| `AI_DAILY_ATTEMPT_LIMIT` | Provider attempts including retries per UTC day | `300` |
| `AI_PROVIDER` | Server adapter for authorized inference | `openai-compatible` |
| `AI_BASE_URL` | HTTPS base for the OpenAI-compatible adapter. Omit for Gemini | `https://integrate.api.nvidia.com/v1` |
| `AI_MODEL` | Authorized provider model | `nvidia/nemotron-3.5-super-vl-120b-a12b` |
| `AI_API_KEY` | Server-only provider credential. Omit for first hosted checks | `<APPROVED_PROVIDER_API_KEY>` |
| `AI_TIMEOUT_MS` | Total provider deadline in milliseconds | `60000` |
| `AI_MAX_RETRIES` | Additional provider attempts, up to 3 | `1`; use `0` for the first authorized live check |
| `AI_MAX_OUTPUT_TOKENS` | Provider completion limit | `4096` |
| `AI_NVIDIA_JSON_MODE` | Hosted Nemotron structured-output mode | `schema` |
| `NEXT_PUBLIC_APP_NAME` | Optional public branding | `BriefReady AI` |
| `NEXT_PUBLIC_APP_TAGLINE` | Optional public tagline | `Clarity Before Code` |
| `NEXT_PUBLIC_BASE_URL` | Optional public site URL | `https://briefready-example.vercel.app` |

The daily values are application defaults. Choose limits within the approved provider and Free Upstash quotas.

### One WAF rule for both inference routes

In **Firewall → Configure → New Rule**, name the rule **BriefReady inference per IP**. Join these two condition groups with **OR**.

| Group | Conditions |
|---|---|
| 1 | **Method** equals `POST` AND **Request Path** equals `/api/analyze` |
| 2 | **Method** equals `POST` AND **Request Path** equals `/api/extract` |

Select **Rate Limit → Fixed Window**, key **IP**, **10 requests per 60 seconds**, and **Too Many Requests (429)**. Verify the rule falls within the included allowance. When authorized, select **Save Rule → Review Changes → Publish**. This is one rule for either path. The edge limit is per region. Redis enforces shared daily limits across instances. [WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) · [Rule conditions](https://vercel.com/docs/vercel-firewall/vercel-waf/rule-configuration)

## Provider decision

The free NVIDIA Catalog trial is for internal testing and evaluation. A functioning local key does not establish authorization for outside users, including judges. Obtain written authorization for the intended demo or confirm an entitlement that covers it. Keep the hosted key unset while this remains unresolved. The NVIDIA adapter stays in place. [NVIDIA API Trial Terms, sections 1–2](https://assets.ngc.nvidia.com/products/api-catalog/legal/NVIDIA%20API%20Trial%20Terms%20of%20Service.pdf)

| Alternative | Existing adapter | Requirements before activation |
|---|---|---|
| OpenAI API | `openai-compatible` with `https://api.openai.com/v1` and a Chat Completions JSON-mode model such as `gpt-4.1-mini` | Confirm account terms, use policies, region, judge access, and cost. [Model capabilities](https://developers.openai.com/api/docs/models/gpt-4.1-mini) · [OpenAI Services Agreement](https://openai.com/policies/services-agreement/) |
| Google Gemini API | `gemini`, with no `AI_BASE_URL` and an account-available model supporting `generateContent` and JSON output | Confirm availability, regional and audience limits, billing, and data-use conditions. [Gemini structured output](https://ai.google.dev/gemini-api/docs/structured-output) · [Gemini API terms](https://ai.google.dev/gemini-api/terms) |

Neither alternative was activated. Once authorized, verify the exact account and model with one bounded synthetic request. A visibly labeled deterministic-only demo can run without a provider key after hosting and quota setup.

## Hosted verification checklist

Run the initial tests with the provider key absent. Record the deployment URL and SHA, the verification time, and whether each check used live infrastructure or fixtures.

| Check | Procedure and expected result |
|---|---|
| Public accessibility | Verify the production commit and Node.js 24 runtime in Vercel. Once judge access is approved, open the production domain in a signed-out browser. The workspace and `GET /api/health` load without a sign-in. |
| HTTPS and headers | Confirm HTTP redirects to HTTPS, HSTS is present, and the document has nonce CSP, frame denial, `nosniff`, Referrer-Policy, and Permissions-Policy. Refresh and verify the nonce changes. Analysis responses remain `no-store`. [Vercel HTTPS and HSTS](https://vercel.com/docs/cdn-security/encryption) |
| Missing shared quotas | In a provider-disabled verification environment, leave the Upstash token unset and redeploy. Both JSON POST routes should return `503`, `protection_unavailable`, and `Retry-After: 5`. Restore the credentials after checking. |
| Shared quotas | In an isolated verification namespace, set `API_DAILY_REQUEST_LIMIT=1`. POST a synthetic hybrid request to `/api/analyze` and then to `/api/extract?mode=hybrid`. The second should return application JSON with `429`, `daily_quota_exhausted`, and positive `Retry-After`. Restore the approved namespace and limits. |
| Shared provider budget | Only after provider approval, configure a fresh verification namespace with `AI_DAILY_ATTEMPT_LIMIT=1`, `AI_MAX_RETRIES=0`, and a request limit of at least 2. Use the live browser check below for the first call. A valid request to the other route should then return `429` with `provider_budget_exhausted` and a positive `Retry-After` before reaching the provider. Restore the approved namespace and limits. |
| WAF HTTP 429 | Keep AI disabled and set temporary app limits above the edge test threshold. In one region, send 11 synthetic POSTs from one IP within a minute, alternating paths. Confirm the WAF rule recorded an edge `429`. Record its headers separately from application 429s. Restore the app overrides. |
| Safe provider failures | With counters active and the provider credential unset, semantic extraction returns a safe configuration error and hybrid analysis is labeled deterministic-only. Confirm cross-origin browser requests are rejected and failures omit internals. |
| Live browser analysis | After provider approval, use one nonconfidential synthetic request. Verify successful live hybrid mode, evidence, classification, brief, checklist, and questionnaire. Record status without credentials or raw provider bodies. |
| Clipboard | Copy the brief, checklist, and questionnaire in Chromium on the HTTPS origin. Paste locally to verify the text. Check failure feedback when clipboard access is denied. |
| Local persistence | Confirm saving starts off. Opt in, edit the brief, tick a checklist item, and refresh. Confirm the workspace restores without another analysis call. Delete the saved data and refresh again. |
| Desktop and mobile | Verify desktop and 390px mobile, keyboard interactions, evidence navigation, loading and error states, and horizontal scrolling. |
| Credentials and platform logs | Confirm `.env.local` is absent from the GitHub tree. Inspect client assets and request headers without printing server credentials. Send a unique synthetic marker and confirm Vercel logs omit it, tokens, and provider bodies. Check API responses for stack traces. Leave optional payload capture off. |

Vercel reported a successful deployment of classification release commit `005efcafc1f66f6062e0d120b1bbceececaca565` on `main`. The [production URL](https://brief-ready-ai-liart.vercel.app) passed the signed-out workspace, health, HTTPS, and header checks. A browser-intercepted Azure fixture exercised evidence, brief, checklist, questionnaire, and clipboard functionality with zero production inference calls. The exact production alias mapping requires dashboard access. GitHub already reports the source repository as public and its visibility was kept as found. [Measured release results](./IMPLEMENTATION_STATUS.md#round-2-release-verification)

The earlier hosted audit recorded one authenticated hybrid request against the previous classifier. Authorization for public NVIDIA use and live verification of the corrected classifier remain pending. Use an isolated, provider-disabled deployment for direct Upstash enforcement and WAF denial verification. The current release observed neither hosted denial. [Earlier production audit](./IMPLEMENTATION_STATUS.md#round-2-final-production-verification-and-classification-audit) · [Application security and privacy controls](./SECURITY.md)

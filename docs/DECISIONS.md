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

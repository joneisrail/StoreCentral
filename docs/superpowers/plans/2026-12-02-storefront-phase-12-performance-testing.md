# Storefront Phase 12: Performance and Testing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Repeatable audit scripts (`npm run audit`), one measured baseline of the production storefront, fixes for the largest measured problems with before/after numbers, and `docs/storefront/PERFORMANCE.md`.

**Architecture:** Plain Node ESM scripts under `apps/storefront/scripts/audit/` with pure, unit-tested helpers (statistics, target evaluation, page list, report rendering, per-check evaluators) and thin runners that drive Lighthouse, axe-core and real Chrome. Lighthouse and axe-core come from pinned `npx --yes` versions, so no repo dependency or lockfile changes. Results go to a git-ignored `apps/storefront/.audit/` as JSON plus a Markdown summary.

**Tech Stack:** Node 22 ESM, `playwright-core` (resolved from the root node_modules, else from `PLAYWRIGHT_CORE_PATH`; check with `node -e "require.resolve('playwright-core')"` first and, if it is absent, take the scratchpad copy at `C:\Users\jonei\AppData\Local\Temp\claude\C--Users-jonei-StoreCentral\10f7a6c0-01cc-4575-a818-fc85ec56a413\scratchpad\pw\node_modules`), Lighthouse CLI, axe-core, Vitest, installed Chrome (`C:\Program Files\Google\Chrome\Application\chrome.exe`).

**Spec:** `docs/superpowers/specs/2026-12-02-storefront-phase-12-performance-testing-design.md`

## Global Constraints

- Every number in any report comes from a run and is saved in the JSON beside it; nothing is estimated. A failed run is repeated once, then reported as failed.
- Local numbers are labelled local: machine, Chrome version, build, 3,431 products. Real-user Core Web Vitals and production hosting, CDN and TLS are "not measured". Lab INP does not exist: report Total Blocking Time as the proxy and say so.
- Lighthouse targets: Performance 90+, Accessibility 90+, SEO 95+, Best Practices 90+, reported as met or not met. SEO is expected to be below target until Phase 11 (sitemap, robots, canonicals, structured data); report it, do not fix it here.
- No new dependency in any `package.json` and no `yarn.lock` change. Pin tool versions in `scripts/audit/versions.mjs` (each at least two weeks old; verify with `npm view <pkg> versions`): one constant per tool.
- Audit scripts never hard-code secrets or domains: base URL `AUDIT_BASE_URL` (default `http://localhost:8000/us`), backend `AUDIT_BACKEND_URL` (default `NEXT_PUBLIC_MEDUSA_BACKEND_URL` or `http://localhost:9000`), publishable key from `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` (read from the environment, else parsed from `apps/storefront/.env.local` or `.env`), Chrome from `CHROME_PATH` else the standard Windows/macOS/Linux install paths. Page handles (product, collection) are looked up from the API, never hard-coded.
- Audit scripts are read-only against the shop except the flow script, which creates throwaway customers `audit.<timestamp>@example.com` and carts only; it never places an order and never touches payment.
- Vitest: add `scripts/**/*.test.ts` to `include` in `vitest.config.ts`; the helpers are `.mjs` with JSDoc, tests are `.test.ts` importing them. `npx vitest run <paths>`; `npx tsc --noEmit` 0 errors (allowJs is on, checkJs is off); `ESLINT_USE_FLAT_CONFIG=false npx eslint <files>` exit 0 for anything under `src`. `next lint` does not cover `scripts/`.
- `next build` runs from the sibling copy `C:\Users\jonei\sc-build\storefront` (robocopy `/MIR /XD node_modules .next StoreCentral /XF package.json tsconfig.tsbuildinfo`; its node_modules junction and renamed package.json stay; remove junctions with `[IO.Directory]::Delete(path)` before any recursive delete). Audits run against the production server on `:8000` built from the current code, and every after-fix measurement rebuilds first.
- Do not change content, copy, prices or behaviour as a "performance fix". Do not add `cookies()` or other dynamic APIs to currently static components. No schema, index or migration change without the owner approving it.
- Windows: Lighthouse may fail to delete its temp profile (EPERM) after a run; pass `--chrome-flags="--headless=new --no-sandbox"` and ignore a cleanup error only if the result JSON was written.
- The controller verifies the live runs in real Chrome; mocks hid real defects in Phases 6 to 10.

## Review Focus

1. Statistics and evaluation are right at the edges: even/odd run counts, one run, empty input, `p95` of fewer than 20 samples, a score exactly on the target (90 is met), missing categories. Task 1.
2. A page that fails to load or returns 404/500 is reported as failed with its status, never as a score; the page list never contains a handle that does not exist. Tasks 1 to 3.
3. The audit cannot mutate shop data beyond throwaway customers and carts, and cannot leak the publishable key or any password into saved output. Tasks 3 and 5.
4. Image, overflow and accessibility evaluators do not pass vacuously (zero images found, zero elements checked, axe run on an error page). Task 4.
5. Report numbers equal the saved JSON exactly. Tasks 1 and 7.

---

### Task 1: Audit scaffolding and pure helpers

**Files:**
- Create: `apps/storefront/scripts/audit/versions.mjs`, `scripts/audit/lib/stats.mjs`, `scripts/audit/lib/targets.mjs`, `scripts/audit/lib/config.mjs`, `scripts/audit/lib/pages.mjs`, `scripts/audit/lib/report.mjs`, `scripts/audit/run.mjs`
- Modify: `apps/storefront/package.json` (scripts `audit`, `audit:lighthouse`, `audit:a11y`, `audit:api`, `audit:bundle`, `audit:flows`; no dependency changes), `apps/storefront/vitest.config.ts` (include), repo `.gitignore` (add `apps/storefront/.audit/`)
- Test: `scripts/audit/lib/stats.test.ts`, `targets.test.ts`, `config.test.ts`, `pages.test.ts`, `report.test.ts`

**Interfaces:**
- Produces: `median(nums: number[]): number | null`; `percentile(nums: number[], p: number): number | null` (nearest-rank, `p` in 0 to 100, null for empty); `summarise(nums): { n, min, p50, p95, max } | null`; `TARGETS = { performance: 90, accessibility: 90, "best-practices": 90, seo: 95 }`; `evaluateScores(scores: Record<string, number | null>): Array<{ category: string; score: number | null; target: number; met: boolean | null }>` (`met` null when the score is missing; a score equal to the target is met); `loadConfig(env: NodeJS.ProcessEnv, readFile?: (path:string)=>string|null): { baseUrl: string; backendUrl: string; publishableKey: string | null; chromePath: string | null }` (trailing slashes stripped, `.env.local` then `.env` parsed as `KEY=value` lines, quotes stripped, environment wins); `buildPageList(lookup: { productHandle: string | null; collectionHandle: string | null }): Array<{ id: string; path: string; kind: "page" | "product" | "collection" }>` containing `home` `/`, `store` `/store`, `fragrance` `/fragrance`, `family` `/fragrance/woody`, `finder` `/fragrance/finder?family=woody`, `search` `/search`, `cart` `/cart`, `signin` `/account`, plus `product` `/products/<handle>` and `collection` `/collections/<handle>` only when a handle was found; `renderTable(headers: string[], rows: Array<Array<string | number | null>>): string` (GitHub Markdown, `null` renders as `n/a`, pipes in cells escaped); `renderSummary(run): string`; `run.mjs` dispatches `all|lighthouse|a11y|api|bundle|flows` and writes `.audit/<kind>-<ISO timestamp>.json` plus `.audit/latest-<kind>.json`.

- [ ] **Step 1: Write failing tests.** `median([3,1,2])` 2, `median([1,2,3,4])` 2.5, `median([])` null, `median([7])` 7; `percentile([1..20], 95)` 19 (nearest-rank), fewer than 20 samples still returns a value from the data, `percentile([], 50)` null, p outside 0..100 clamps; `summarise` ints; `evaluateScores({performance:90,accessibility:89,"best-practices":100,seo:94})` -> performance met true, accessibility false, seo false, and a missing category gives `met: null`; `loadConfig` strips `http://x/us/` trailing slash, environment overrides file, quoted values unquoted, missing files give null key, `CHROME_PATH` honoured; `buildPageList` omits product and collection rows when handles are null and includes encoded handles when present (`encodeURIComponent`); `renderTable` escapes `|` and renders null as `n/a`; `renderSummary` with a failed page (status 500) prints the status and no score for that page.
- [ ] **Step 2:** run, fail. **Step 3:** implement each helper in the file named above; `run.mjs` only wires them: it imports the kind modules lazily (later tasks add `lighthouse.mjs`, `a11y.mjs`, `api.mjs`, `bundle.mjs`, `flows.mjs` beside it) and prints a clear "not implemented yet" for a missing kind. Resolve the two catalogue handles in `lib/lookup.mjs` (`lookupHandles(config)`): the first product returned by `GET <backend>/store/products?limit=1&fields=handle` with the publishable key header and the first collection from `/store/collections?limit=1`; any failure returns nulls and a warning, never throws.
- [ ] **Step 4:** tests green, `tsc` 0 errors. **Step 5: Commit** `feat(storefront): audit scaffolding and pure helpers`.

### Task 2: Lighthouse and bundle size runners

**Files:**
- Create: `scripts/audit/lighthouse.mjs`, `scripts/audit/bundle.mjs`, `scripts/audit/lib/lighthouse-result.mjs`, `scripts/audit/lib/bundle-parse.mjs`
- Test: `scripts/audit/lib/lighthouse-result.test.ts`, `scripts/audit/lib/bundle-parse.test.ts` (fixtures: a trimmed real Lighthouse JSON saved as `scripts/audit/lib/__fixtures__/lh-sample.json`, and a `next build` route table saved as `__fixtures__/build-output.txt`, both captured from an actual run)

**Interfaces:**
- Consumes: Task 1 `median`, `evaluateScores`, `loadConfig`, `buildPageList`, `lookupHandles`, `renderTable`.
- Produces: `extractLighthouse(lhr: object): { status: number | null; failed: string | null; scores: Record<string, number | null>; metrics: { lcp: number | null; cls: number | null; tbt: number | null; fcp: number | null; si: number | null; transferBytes: number | null; requests: number | null } }` (scores 0 to 100 rounded; a `runtimeError` or a non-2xx `finalDisplayedUrl` status gives `failed` text and null scores); `aggregateRuns(runs: Array<ReturnType<typeof extractLighthouse>>): { scores; metrics; failedRuns: number }` using the median per field over the non-failed runs; `parseBuildTable(text: string): Array<{ route: string; sizeKb: number | null; firstLoadKb: number | null }>` handling `kB` and `MB` units and `○ ● ƒ` route markers; `lighthouse.mjs` runs `npx --yes lighthouse@<LIGHTHOUSE_VERSION> <url> --output=json --chrome-path=<chromePath> --chrome-flags="--headless=new --no-sandbox" --only-categories=performance,accessibility,best-practices,seo` three times per page for `mobile` (default) and `desktop` (`--preset=desktop`), repeats a failed run once, writes the aggregate, and marks each category met or not against `TARGETS`; `bundle.mjs` reads a saved `next build` log path from `AUDIT_BUILD_LOG` (the controller captures it) and lists the ten largest first-load routes and, with `AUDIT_ANALYZE_DIR`, the largest client chunk files with sizes.

- [ ] **Step 1: Write failing tests** against the fixtures: `extractLighthouse` returns the four category scores as integers, LCP/CLS/TBT in ms/unitless, transfer size and request count; an `lhr` with `runtimeError` yields `failed` and null scores; `aggregateRuns` of three runs takes the median per metric, ignores a failed run and reports `failedRuns: 1`, and with all runs failed returns null scores; `parseBuildTable` reads each route's size and first-load size, converts MB to kB, and ignores the shared-chunks lines.
- [ ] **Step 2:** fail. **Step 3:** implement. Capture the two fixtures from real runs first (one Lighthouse run on the home page, one `next build` log) and trim them to the fields used. **Step 4:** tests, tsc. **Step 5: Commit** `feat(storefront): lighthouse and bundle audit runners`.

### Task 3: API, search latency and request-count runner

**Files:**
- Create: `scripts/audit/api.mjs`, `scripts/audit/lib/api-cases.mjs`
- Test: `scripts/audit/lib/api-cases.test.ts`

**Interfaces:**
- Consumes: Task 1 `summarise`, `loadConfig`, `lookupHandles`, `renderTable`.
- Produces: `buildApiCases(config, handles): Array<{ id: string; method: "GET" | "POST"; url: string; headers: Record<string,string>; body?: unknown }>` covering regions, products list (`limit=12`), product by handle (when found), categories, collections, `/store/search` with (a) a typed query `"dior"`, (b) the `fragrance_family` facet query body used by the hub, and (c) a sort-index query, plus a direct Meilisearch health/search timing when `MEILI_URL` and `MEILI_SEARCH_KEY` are set (skipped, not failed, when absent); `redactHeaders(h): Record<string,string>` replacing the publishable key and any `authorization` value with `[redacted]`; `timeCase(case, n, fetchImpl?) => Promise<{ id; samples: number[]; errors: number; statuses: Record<string, number> }>` sequential, first request discarded as warm-up (documented), non-2xx counted as errors and excluded from latency; `api.mjs` also counts backend requests per storefront page by loading each page in Chrome with `page.on("request")` filtered to the backend origin (client-side) and reading `x-medusa` calls logged by the storefront server where available, and reports client-side backend requests per page; results flag any endpoint with p95 over 500 ms.

- [ ] **Step 1: Write failing tests** with a fake `fetchImpl`: 31 calls made for `n = 30` (one warm-up), a 500 response counted as an error and not in `samples`, thrown fetch counted as an error, `summarise` fed only the 2xx samples; `redactHeaders` hides `x-publishable-api-key` and `Authorization` case-insensitively and leaves other headers; `buildApiCases` omits the product case when no handle and includes the facet body shaped as `{"queries":[{"entity":"product","pagination":{"take":0},"search_options":{"facets":[{"field":"fragrance_family","limit":200}],"count":"none"}}]}` (verify against the live endpoint first with curl and the key from the environment); the saved JSON never contains the publishable key (assert by scanning the serialised output).
- [ ] **Step 2:** fail. **Step 3:** implement. **Step 4:** tests, tsc. **Step 5: Commit** `feat(storefront): api and search latency audit runner`.

### Task 4: Browser checks: images, responsiveness, accessibility, keyboard

**Files:**
- Create: `scripts/audit/a11y.mjs`, `scripts/audit/lib/browser.mjs` (launch Chrome via `playwright-core`, shared page helpers), `scripts/audit/lib/image-checks.mjs`, `scripts/audit/lib/overflow-check.mjs`, `scripts/audit/lib/axe-result.mjs`, `scripts/audit/lib/keyboard-check.mjs`
- Test: `image-checks.test.ts`, `axe-result.test.ts`, `keyboard-check.test.ts`, `overflow-check.test.ts` in `scripts/audit/lib/`

**Interfaces:**
- Consumes: Task 1 config, page list, report helpers.
- Produces: `evaluateImages(images: Array<{ src: string; alt: string | null; width: number | null; height: number | null; naturalWidth: number; renderedWidth: number; loading: string | null; complete: boolean; inViewport: boolean; format: string | null }>): { checked: number; problems: Array<{ src: string; reason: "missing-alt" | "no-dimensions" | "lazy-above-fold" | "oversized" | "broken" | "legacy-format" }>; passed: boolean }` (`oversized` when natural width is more than 2x rendered width; `passed` is false when `checked` is 0: no vacuous pass; decorative images with `alt=""` are allowed); `evaluateOverflow(sample: { clientWidth: number; scrollWidth: number; offenders: string[] }): { overflow: boolean; offenders: string[] }`, run at 320, 360, 390, 768 and 1280; `summariseAxe(result: { violations: Array<{ id; impact; help; nodes: unknown[] }>; passes: unknown[] }, pageStatus: number): { checked: boolean; violations: Array<{ id; impact; nodes: number; help }>; byImpact: Record<string, number> }` (`checked` false when status is not 2xx or there are zero passes and zero violations: an error page is not an accessibility pass); `evaluateTabOrder(stops: Array<{ tag; role; name; visibleFocus: boolean }>, expected: string[]): { reached: string[]; missing: string[]; noFocusRing: number }` where `expected` is a list of landmark names (`skip-link` if present, `search`, `cart`, `account`, `menu`, and on a product page `add-to-cart`); `a11y.mjs` runs axe-core (injected from `npx`-installed `axe-core@<AXE_VERSION>` resolved through a temporary `npm pack`/`npx` directory under `.audit/tools`, never into the repo) with tags `wcag2a,wcag2aa,wcag21a,wcag21aa`, tabs up to 40 times per page for the keyboard check, opens and closes the side menu and the cart dropdown/dialog and records whether focus returns to the trigger and whether Escape closes it, measures header, product-card and cart control tap target sizes (flag under 44 px on either side), and runs the image and overflow checks on every audited page.

- [ ] **Step 1: Write failing tests:** `evaluateImages([])` -> `checked: 0, passed: false`; one image missing `alt` (null) -> `missing-alt`; `alt=""` accepted; `loading="lazy"` on an in-viewport image -> `lazy-above-fold`; natural 2000 vs rendered 400 -> `oversized`, 2000 vs 1000 not; `complete: false` or natural width 0 -> `broken`; `format: "image/jpeg"` on an optimiser URL is not flagged but a non-optimised `.png` of a catalogue image is `legacy-format` only when the served content type is not webp or avif; `summariseAxe` with status 500 -> `checked: false` regardless of violations; a violations list is grouped by impact with node counts; `evaluateTabOrder` reports the expected stop that was never reached under `missing` and counts stops with no visible focus; `evaluateOverflow` is true when `scrollWidth > clientWidth + 1`.
- [ ] **Step 2:** fail. **Step 3:** implement the evaluators (pure) and `a11y.mjs`/`browser.mjs` (Chrome, headless, viewport sets, 3 s settle after load plus waiting for network idle, a per-page timeout of 45 s reported as a failure). **Step 4:** tests, tsc. **Step 5: Commit** `feat(storefront): image, layout, accessibility and keyboard audit`.

### Task 5: Authentication, cart and checkout flow runner

**Files:**
- Create: `scripts/audit/flows.mjs`, `scripts/audit/lib/flow-steps.mjs`
- Test: `scripts/audit/lib/flow-steps.test.ts`

**Interfaces:**
- Consumes: Task 4 `browser.mjs`.
- Produces: `runSteps(steps: Array<{ id: string; run: () => Promise<{ ok: boolean; detail?: string }> }>): Promise<Array<{ id: string; ok: boolean; detail: string; ms: number }>>` which stops the sequence at the first failed step marking the rest `skipped` (a step that throws is a failure with the message, never an unhandled rejection); `scrub(text: string, secrets: string[]): string` replacing every secret and any `pk_`/`sk_`-prefixed token with `[redacted]`; `flows.mjs` steps in order: sign-up with a throwaway `audit.<timestamp>@example.com` and a random password generated per run (kept only in memory and scrubbed from output); signed-in account page; sign out; wrong-password sign-in shows the fixed error text; signed-out `/account/orders` shows the sign-in form; add to cart from a product page; cart shows the item with the right line count; change quantity to 2 and the subtotal doubles; reload keeps the cart; remove the item and the empty-cart text shows; add again and open checkout; address step accepts a test address; shipping step lists at least one method (or records "no shipping options" as a finding, not a crash); payment step is reached and the step records **"payment confirmation not verified (no Stripe test keys)"** as a fixed note when no Stripe keys are present. Results record the final state of each step, never form values, passwords or tokens.

- [ ] **Step 1: Write failing tests:** `runSteps` runs steps in order, stops after a failure and marks the remainder `skipped`, converts a thrown error to a failure, records durations as non-negative integers; `scrub` removes a given password in any position, a `pk_test_123` style token and an `Authorization` header value, and leaves ordinary text alone; no result object produced for a sample step list contains the secret string (serialise and search).
- [ ] **Step 2:** fail. **Step 3:** implement; use stable `data-testid` selectors already present in the storefront (find them with grep in `src/modules/account`, `src/modules/cart` and `src/modules/checkout`; do not add new ones unless a step cannot be reached otherwise, and say so in the report). **Step 4:** tests, tsc. **Step 5: Commit** `feat(storefront): auth, cart and checkout flow audit`.

### Task 6: SEO validation checks

**Files:**
- Create: `scripts/audit/seo.mjs`, `scripts/audit/lib/seo-checks.mjs`
- Test: `scripts/audit/lib/seo-checks.test.ts`

**Interfaces:**
- Produces: `checkSeo(html: string, url: string): { title: string | null; description: string | null; canonical: string | null; robots: string | null; lang: string | null; jsonLd: { count: number; types: string[]; invalid: number }; issues: string[] }` parsing the server-rendered HTML (no DOM dependency: regexes on `<title>`, `<meta name="description">`, `<link rel="canonical">`, `<meta name="robots">`, `<html lang>`, and `<script type="application/ld+json">` blocks parsed with `JSON.parse`, collecting `@type` values including those inside `@graph`); `issues` lists missing title, missing or over-160-character description, missing canonical, missing `lang`, and unparseable JSON-LD; `seo.mjs` fetches each audited page, runs `checkSeo`, and also fetches `/sitemap.xml` and `/robots.txt` recording their status (expected 404 until Phase 11; reported as Phase 11 work, not fixed).

- [ ] **Step 1: Write failing tests:** a full head with all items gives no issues and the right `@type` list; two JSON-LD blocks (one valid, one broken) give `count: 2, invalid: 1`; a `@graph` array yields each member's type; a description of 170 characters is flagged; attribute order and single quotes parse; an empty string gives every issue without throwing; `noindex` robots content is returned verbatim.
- [ ] **Step 2:** fail. **Step 3:** implement. **Step 4:** tests, tsc. **Step 5: Commit** `feat(storefront): seo validation audit`.

### Task 7: Baseline run (controller)

Not dispatched to an implementer: the controller runs it, because it needs the live services.

- [ ] Build the production storefront from the sibling copy, start it on `:8000`, confirm the backend (`:9000`) and Meilisearch are up.
- [ ] `npm run audit` (all kinds); each kind writes `.audit/latest-<kind>.json`. Repeat a failed kind once.
- [ ] Write `docs/storefront/PERFORMANCE.md` baseline section from the JSON only (method, environment, tables, target status, a11y violations by impact, API p50/p95, image findings, flow results, SEO issues), and copy `latest-*.json` summaries into `docs/storefront/performance-baseline/` (small JSON, no secrets; scan with grep for `pk_` before committing).
- [ ] Rank findings into the ledger as a table: finding, evidence (page and number), target affected, estimated effort, in-scope per the fix rule, decision. Commit `docs(storefront): phase 12 baseline measurements`.

### Task 8: Fixes from the baseline

Scope is set by Task 7's ledger table; the plan fixes the rule, not the list.

- A finding is fixed here only when it is measured in the baseline, inside `apps/storefront` (code or `next.config.js`), changes no content or behaviour, and can be re-measured. Batch small same-shape fixes into one dispatch; give each distinct fix its own commit.
- For each fix: write a failing test where the defect is testable in Vitest (for example a missing `alt`, an unsized image, a missing label, a focus-return bug) before the change, record the before number, rebuild, rerun only the affected audit kind and record the after number in the ledger and `PERFORMANCE.md`. A fix that does not improve its number is reverted and listed under "Not fixed".
- Findings outside the rule (SEO items, backend indexes, hosting or CDN, layout redesigns, anything needing owner input) go to the "Not fixed" table with the reason.
- After the fixes: `npx vitest run` exit 0, `npx tsc --noEmit` 0 errors, `next lint` and a production `next build` from the sibling copy green.

### Task 9: Final run and documentation

- [ ] Rebuild, run `npm run audit` again, save `latest-*.json` summaries as `docs/storefront/performance-baseline/after-*.json` beside the baseline.
- [ ] Complete `docs/storefront/PERFORMANCE.md`: how to run (`npm run audit` and each part), environment, before/after table per page and category with met/not met against the four targets, fixes with their numbers, "Not fixed" with reasons, "Not verified" (field Core Web Vitals, production hosting/CDN, payment confirmation without Stripe keys, other browsers, CI), and the explicit statement that SEO is below target pending Phase 11 when it is.
- [ ] Update the Phase 12 row in `docs/storefront/IMPLEMENTATION_PLAN.md`, add one row to `docs/storefront/TECH_STACK.md` (audit tooling, pinned versions), CRLF line endings for edited docs that use them.
- [ ] Check every number in `PERFORMANCE.md` against the JSON by a small script (`scripts/audit/lib/verify-report.mjs` with a test: it extracts the table numbers and compares them to the JSON) and commit `docs(storefront): performance and testing results`.

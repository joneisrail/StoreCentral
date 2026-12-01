# Storefront Phase 12: Performance and Testing

Brief: `apps/storefront/CLAUDE.md`, Phase 12. Perform Lighthouse audits, Core Web Vitals checks, frontend performance tests, search latency tests, API response tests, image loading tests, mobile responsiveness tests, accessibility tests, checkout tests, authentication tests and SEO validation. Targets: Lighthouse Performance 90+, Accessibility 90+, SEO 95+, Best Practices 90+. "Treat these as targets, not assumed results." Optimise LCP, INP, CLS, JavaScript bundle size, API request count and database queries.

Owner decision ("take recommended"): a report plus fixes, with a few repeatable scripts. No Playwright end-to-end suite and no Lighthouse in CI.

## Where things stand (read from the repo, 2026-12-02)

- 143 Vitest files (1,029 tests) cover logic and components. There is no Lighthouse, axe or browser-test tooling in the repo, no `audit` script, and `ci.yml` runs lint, typecheck and tests only.
- `package.json` has `analyze` (`ANALYZE=true next build`) for bundle size. The production build runs from a copy outside the worktree (`C:\Users\jonei\sc-build\storefront`) because of Windows junction limits.
- Phase 11 (SEO) is not built: no sitemap, robots, canonicals, Open Graph or breadcrumb/organisation schema. The Lighthouse SEO score will reflect that and is reported as is.
- Stripe test keys and Resend keys are not set, so payment and reset email cannot be exercised end to end.

## Goal

A measured, written account of how fast, accessible and robust the storefront is on a production build, with fixes for the largest measured problems and scripts the owner can re-run. Every number in the report comes from a run, with the command and date; nothing is estimated.

## Design

1. **Audit scripts** in `apps/storefront/scripts/audit/` (plain Node ESM, no new repo dependency): a runner that takes `AUDIT_BASE_URL` (default `http://localhost:8000/us`) and a page list, and writes JSON plus a Markdown summary to `apps/storefront/.audit/` (git-ignored). Lighthouse and axe-core are invoked through pinned `npx --yes` versions; browser automation uses the installed Chrome via `playwright-core`, found with `CHROME_PATH` or the standard install locations. `npm run audit` runs everything; `npm run audit:lighthouse`, `audit:a11y`, `audit:api` run one part. Pure helpers (summary builders, threshold checks, percentile maths) are unit-tested with Vitest.
2. **Pages audited** (a real in-stock product handle is looked up from the API, never hard-coded): home, `/store`, a product page, `/fragrance`, a family page, `/fragrance/finder?family=woody`, `/search`, `/cart`, sign-in (`/account` signed out), `/collections/<a handle>`.
3. **Lighthouse**: mobile (default throttling) and desktop presets, three runs per page, median reported; categories Performance, Accessibility, Best Practices, SEO; LCP, INP proxy (TBT, as lab INP does not exist), CLS and transfer size per page. Results are compared with the four targets and marked met or not met.
4. **Core Web Vitals**: lab values only (LCP, CLS, TBT) from the Lighthouse runs plus a Chrome trace for the worst page. The report states that field INP and real-user CWV cannot be measured before launch.
5. **Bundle size**: first-load JS per route from the `next build` output and one `analyze` run; the largest chunks are named and the cause of each is found before anything is changed.
6. **API and search latency**: a script times the store endpoints the storefront calls (regions, products list, product by handle, categories, collections, `/store/search` queries including the facet query and a typed query) with 30 sequential requests each, reporting p50/p95/max and the number of backend requests each storefront page makes (counted from the server logs or a request tap, whichever works). Meilisearch is also timed directly.
7. **Database queries**: only for endpoints measured slow (p95 over 500 ms locally). Findings are explained with the query plan; no index or schema change is made without the owner approving it, since migrations affect production.
8. **Images**: Chrome run per page set checking that above-the-fold images are not lazy, that every `<img>` has dimensions and alt text, that served images are WebP/AVIF and not larger than their display size by more than 2x, and that no broken image requests occur.
9. **Mobile responsiveness**: reuse the overflow check from earlier phases at 320, 360, 390, 768 and 1280 px across the audited pages, plus tap-target size on header, product card and cart controls.
10. **Accessibility**: axe-core (WCAG 2.1 AA tags) on every audited page in Chrome, plus keyboard checks: tab order reaches header, search, cart and the product form; the menu and dialogs trap and release focus; visible focus on interactive elements.
11. **Checkout and authentication**: scripted Chrome runs, recorded as results and not as a permanent test suite: sign up, sign in, sign out, wrong password message, signed-out redirect from `/account/*`, add to cart, change quantity, remove, cart persistence across reload, the checkout address and shipping steps, and arrival at the payment step. Payment confirmation is marked **not verified** until Stripe test keys exist.
12. **SEO validation**: the Lighthouse SEO category plus a plain check of title, description, canonical, robots, `lang`, and JSON-LD parseability on the audited pages. Missing items are listed as Phase 11 work and not fixed here.
13. **Fixes**: after the first full run, the findings are ranked by effect on the four targets. A fix goes in this phase only when it is measured, within the storefront (or a config), small enough to verify, and does not change content or behaviour. Each fix is re-measured and its before/after numbers recorded. Anything else goes in a "Not fixed" table with the reason.
14. **Report**: `docs/storefront/PERFORMANCE.md` with the method, environment (machine, Chrome version, build, data size of 3,431 products), every score and metric with before/after for fixes, the target status table, "Not fixed", and "Not verified".

## Error handling and honesty rules

- A failed or flaky run is repeated once and then reported as failed; it is never replaced with an estimate.
- Local numbers are not claimed as production numbers. The report says the machine and that production hosting, CDN and TLS were not measured.
- Scores below target are reported as below target.

## Testing and acceptance

- Vitest: the pure audit helpers (median/percentile, threshold evaluation, report rendering, page list building) and a token/config check that the scripts do not hard-code secrets.
- Live: run the whole suite against the production build, produce the JSON and Markdown outputs, and check that the numbers in `PERFORMANCE.md` match the saved JSON.
- Each fix is verified by re-running the affected audit; the full Vitest suite, `tsc`, `next lint` and a production `next build` must stay green.

## Out of scope

Playwright end-to-end suites and Lighthouse in CI, load testing at scale, CDN or hosting tuning, real-user monitoring, SEO fixes (Phase 11), schema or index migrations without owner approval, backend refactors, and visual redesign.

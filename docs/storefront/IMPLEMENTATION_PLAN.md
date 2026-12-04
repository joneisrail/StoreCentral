# Storefront implementation plan

Date: 2026-11-25. Status: proposal, waiting for owner approval before Phase 1 (brief Part 8). Each phase follows spec, plan, subagent-driven implementation, review; none moves on with unresolved critical errors.

## Decisions needed before Phase 1

1. **Search engine.** Settled: Meilisearch (v1.58.0) through a custom Medusa search provider, chosen after a spike showed the built-in engine has no typo tolerance, synonyms or SKU search. See `docs/storefront/SEARCH_ARCHITECTURE.md`.
2. **Fragrance attributes.** Where brand, notes, family, gender, concentration live. Recommended: product `metadata` (typed keys) for notes, family, gender, concentration; brand as a product category tree or a thin brand module. You supply the real catalog and the allowed values so nothing is invented.
3. **Catalog source.** Local data is 4 demo products. Phase 1 acceptance needs a realistic catalog (import via the Phase 4a channel import, or a CSV).
4. **Market.** US only, usd. Remove the `dk` fallback.
5. **Images.** Settled: the Next.js optimiser with a loader that rewrites stored `/static/` URLs onto `NEXT_PUBLIC_IMAGE_ORIGIN` (default: the backend URL). Cloudflare is documented as an option, not configured. See `docs/storefront/IMAGES.md`.
6. **Visual direction.** Approve the palette and a serif/sans pair, or give references.

## Phases (the brief's numbering)

| Phase | Work | State | Notes from the audit |
|---|---|---|---|
| 0 | Audit and docs | Done (this folder) | Waiting on approval |
| 1 | Foundation | Mostly present | Fix the 37 icon-type errors, re-enable build gates, region defaults, shared types, error handling, env check; add storefront test setup |
| 2 | Design system | Not started | Tokens, fonts, buttons, cards, nav, drawers, modals, skeletons, toasts; restyle the starter components |
| 3 | Homepage | Starter hero and featured rail | Sections 1-18 from real collections; needs the catalog and collections |
| 4 | Catalog | `/store` listing with filters exists | Add brand, gender, family, note, availability filters (needs index fields), URL params, list toggle, wishlist |
| 5 | Product page | Starter PDP | Notes, specs, reviews (backend review module exists), recently viewed, SEO metadata |
| 6 | Search | Done (Meilisearch); see `SEARCH_ARCHITECTURE.md` | Index extension, `/search` page, autocomplete, popular/recent searches, keyboard nav. CI, production hosting and the Docker image are not verified |
| 7 | Images | Done (optimiser on, origin-rewriting loader); see `IMAGES.md` | Optimisation, cache headers, CLS fixes. CDN is documented, not configured; blur placeholders not built. The Caddyfile, Docker image build and cache volume are not verified |
| 8 | Cart and checkout | Code complete, browser-verified up to the payment step; see `CHECKOUT.md` | Stripe through Medusa's `payment-stripe` provider, card-only, registered only when `STRIPE_API_KEY` is set; `pp_system_default` guarded on the Store API. **Stripe payments are not verified** (card success, decline, 3-D Secure, webhook): needs the owner's test keys. CI not verified |
| 9 | Customer experience | Code complete, browser-verified without email; see `ACCOUNTS.md` | Server-side wishlist with guest merge, owner-scoped order tracking, Resend password recovery (available only when `RESEND_API_KEY`, `RESEND_FROM_EMAIL` and `STOREFRONT_URL` are set), signed-out account routes show sign-in. **Reset email delivery and real tracking labels are not verified** (needs Resend keys and a shipped order). CI not verified |
| 10 | Fragrance discovery | Code complete, browser-verified with temporary test tags; see `FRAGRANCE_DISCOVERY.md` | `/fragrance` hub, `/fragrance/[family]` pages and `/fragrance/finder` from owner-supplied `metadata.fragrance_family`; import by CSV scripts plus a scoped reindex. **No products are tagged yet**, so every family page shows its empty state and is noindex. Gender and notes facets with real data, a Redis event bus auto-indexing an import, and CI are not verified |
| 11 | SEO and AI search | Partial (sitemap config file exists) | JSON-LD, canonical, brand and collection pages |
| 12 | Performance and testing | Audit tooling and fixes done (`npm run audit`); performance report and SEO work skipped by the owner | Lighthouse mobile performance is below 90 on every page (main-thread JS); SEO below 95 until Phase 11. Results are in git-ignored `.audit/`, no `PERFORMANCE.md` written |
| 13 | Production deployment | Dockerfile, compose, Caddy, CI exist | Meilisearch production hosting (compose service exists, unrun), CDN, monitoring, `docs/DEPLOYMENT.md` |
| Theme | Redesign to the ai-fragrance dark editorial look (6 stages) | Stages 1 to 6 done, redesign complete: dark and light palettes, header switch, Cormorant Garamond and Jost, colour guard test; 72px header, Shop mega menu, mobile drawer and bottom bar, announcement bar and search overlay typography; stage 3: editorial home page (hero with ghost CTA, brand ribbon, product rails, statement, family section, restyled tiles, newsletter, promos and editorial); stage 4: editorial catalog cards with brand line and revealed action, quick-view dialog, dark editorial listing toolbar, filters, pagination and empty state; stage 5: editorial product page with thumbnail gallery, sticky summary, notes block, owner-configurable trust strip, product details tabs, restyled reviews, related and recently viewed) | Stage 6 done: shared Button shape (2px radius, 44px at all widths), dead links gated behind `site-pages.ts` (SITE_PAGES.md), editorial cart and dropdown, checkout with a themed Stripe card form (updates live without remounting), account, orders and order pages, fragrance hub and finder, shared `StatusPage` 404 and error pages; see DESIGN_SYSTEM.md (Stage 6 pages). Stage 4 also themed `OptionSelect` and restyled the legacy category and collection listing (pagination, headings, view-toggle row). Known gap from stage 4: quick view does not mark sold-out option values. Spec `docs/superpowers/specs/2026-12-04-storefront-theme-redesign-design.md` |

## Required dependencies (proposed)

Vitest, Testing Library, Playwright (dev only); the `meilisearch` client (added in Phase 6). Nothing else is needed up front.

## Risks to carry

S1-S3 and S5-S6 in `PROJECT_AUDIT.md`.

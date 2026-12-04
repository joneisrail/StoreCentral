
# Final fix wave report

Commits: 1901bcf82d (Stripe font, shipping names, checkout nav), 595801af82 (cart totals, Radio, quick-add, summary offset, comment), 1188cbc1e0 (verify-account, tel), 74d6c4b430 (audit hydration wait, docs).

Checks: `npx tsc --noEmit` clean; `npx next lint` only the existing product-actions exhaustive-deps warning; full `npx vitest run` 214 files / 1500 tests pass (includes src/styles guard and scripts/audit/run.test.ts).

Notes:
- Item 2: the "Pick up your order" toggle row (shipping/index.tsx ~239) is a different kind of row (its label equals its visible text apart from a stray "-"), so its aria-label was kept. aria-label was removed from the shipping-option rows and the pickup-location rows. Payment rows untouched. Test asserts no aria-label and that the text carries name and price (no @testing-library/dom in the repo, so role queries are not used in unit tests; live check below).
- Item 3 also set `items-center` on the Taxes row (it lacked it).
- Item 10: Input forwards `type`, so `tel` works.

Live (build from sc-build, :8000 left running):
- Flow runs: 6 of 6 passed 14/14 steps; the only finding each time was "payment confirmation not verified (no Stripe test keys)"; the new "first Add to cart click sent no server action (retried)" finding never fired.
- Cart summary at 320 (dark and light): subtotal label to amount gap 16px (was 0), 390: 41px; amount right edge flush with the summary row (0px difference). No horizontal overflow at 320 or 390.
- Checkout delivery accessible names (ariaSnapshot): "US Standard Shipping $10.00", "US Express Shipping $20.00", "EasyPost USPS Priority -" [disabled].
- axe (wcag2a/aa, 21a/aa), 320 and 390, dark and light: cart with items, checkout address, delivery, payment: 16 runs, 0 violations.

Unfinished: Stripe card form look and screen reader check still need Stripe test keys.

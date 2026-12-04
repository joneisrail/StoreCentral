// Flow audit: sign-up, sign-in/out, cart and checkout up to the payment step, driven in real Chrome.
// Mutates the shop only by creating a throwaway customer (audit.<timestamp>@example.com) and carts.
// It never places an order and never touches payment. The random password lives only in this process:
// results hold step ids, ok/skipped, durations and non-sensitive detail text, and every detail is scrubbed.
import { randomBytes } from "node:crypto"
import { close, launchBrowser, navigationFailure, newPage } from "./lib/browser.mjs"
import { runSteps } from "./lib/flow-steps.mjs"

export const NO_STRIPE_NOTE = "payment confirmation not verified (no Stripe test keys)"
const WRONG_PASSWORD_TEXT = "That email and password don't match."
const STEP_TIMEOUT_MS = 20_000
const TEST_ADDRESS = {
  first_name: "Audit",
  last_name: "Tester",
  address_1: "1 Audit Way",
  postal_code: "10001",
  city: "New York",
  province: "NY",
  phone: "5555550100",
  country: "us",
}

const tid = (/** @type {string} */ id) => `[data-testid="${id}"]`

/** @param {number} n @param {string} word */
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`

/**
 * Product handles to try, from the read-only Store API. Whether one is in stock is decided on its page.
 * @param {{ backendUrl: string, publishableKey: string | null }} config
 */
async function candidateHandles(config) {
  /** @type {Record<string, string>} */
  const headers = {}
  if (config.publishableKey) headers["x-publishable-api-key"] = config.publishableKey
  const res = await fetch(`${config.backendUrl}/store/products?limit=12&fields=handle`, { headers })
  if (!res.ok) throw new Error(`product lookup failed: HTTP ${res.status}`)
  const body = await res.json()
  return /** @type {string[]} */ ((body.products ?? []).map((/** @type {any} */ p) => p.handle).filter(Boolean))
}

/**
 * @param {{ config: any }} ctx
 */
export async function run(ctx) {
  const { config } = ctx
  const email = `audit.${Date.now()}@example.com`
  const password = `${randomBytes(12).toString("base64url")}aA1!`
  const secrets = [password, email]
  const browser = await launchBrowser(config)
  const page = await newPage(browser, { width: 1280 })
  page.setDefaultTimeout(STEP_TIMEOUT_MS)
  const base = config.baseUrl
  /** @type {string[]} */
  const findings = []
  /** @type {{ handle: string | null }} */
  const product = { handle: null }
  /** @type {{ subtotal: number | null }} */
  const cart = { subtotal: null }

  /**
   * Load a page and give hydration a moment. Some pages (account) keep a connection open, so network idle
   * is best effort here, unlike gotoSettled which treats it as a failure.
   * @param {string} path
   */
  const open = async (path) => {
    const response = await page.goto(`${base}${path}`, { waitUntil: "load", timeout: 30_000 })
    const failed = navigationFailure({ status: response ? response.status() : null })
    if (failed) throw new Error(`${path}: ${failed}`)
    await page.waitForLoadState("networkidle", { timeout: 4_000 }).catch(() => {})
    await page.waitForTimeout(500)
  }
  /** @param {string} id */
  const waitFor = (id) => page.locator(tid(id)).first().waitFor({ state: "visible", timeout: STEP_TIMEOUT_MS })
  const count = (/** @type {string} */ sel) => page.locator(sel).count()
  /** @param {string} id @param {string} value */
  const fill = (id, value) => page.locator(tid(id)).first().fill(value)
  /** First visible match of a testid that appears more than once (desktop and mobile variants). @param {string} id */
  const visible = (id) => page.locator(`${tid(id)}:visible`).first()

  /** Add the first product whose add-to-cart button is enabled; returns its handle. */
  const addProduct = async () => {
    const handles = product.handle ? [product.handle] : await candidateHandles(config)
    for (const handle of handles) {
      await open(`/products/${handle}`)
      const button = page.locator(tid("add-product-button")).first()
      if (!(await button.isVisible().catch(() => false)) || !(await button.isEnabled().catch(() => false))) continue
      // wait until React has attached to the button, so the click is not lost to hydration
      await page.waitForFunction(
        () => {
          const b = document.querySelector('[data-testid="add-product-button"]')
          return !!b && Object.keys(b).some((k) => k.startsWith("__reactProps"))
        },
        undefined,
        { timeout: STEP_TIMEOUT_MS }
      )
      await page.waitForURL(/[?&]v_id=/, { timeout: 5_000 }).catch(() => {})
      await page.waitForLoadState("networkidle", { timeout: 4_000 }).catch(() => {})
      const isAction = (/** @type {import("playwright-core").Request} */ r) =>
        r.method() === "POST" && !!r.headers()["next-action"]
      const fired = page.waitForRequest(isAction, { timeout: 5_000 }).then(() => true, () => false)
      await button.click()
      if (!(await fired)) {
        findings.push("first Add to cart click sent no server action (retried)")
        await button.click()
      }
      product.handle = handle
      // the header cart badge shows the new count once the action has finished
      await page.waitForFunction(
        () => Number(document.querySelector('[data-testid="nav-cart-count"]')?.textContent?.trim()) >= 1,
        undefined,
        { timeout: STEP_TIMEOUT_MS }
      )
      return handle
    }
    throw new Error("no in-stock product with an enabled add-to-cart was found")
  }

  const readSubtotal = async () =>
    Number(await page.locator(tid("cart-subtotal")).first().getAttribute("data-value", { timeout: STEP_TIMEOUT_MS }))

  /** @type {Array<{ id: string, run: () => Promise<{ ok: boolean, detail?: string }> }>} */
  const steps = [
    {
      id: "signup",
      run: async () => {
        await open("/account")
        await visible("register-button").click()
        await waitFor("register-page")
        await fill("first-name-input", TEST_ADDRESS.first_name)
        await fill("last-name-input", TEST_ADDRESS.last_name)
        await fill("email-input", email)
        await fill("password-input", password)
        await page.locator(`${tid("register-page")} ${tid("register-button")}`).click()
        const outcome = await Promise.race([
          waitFor("welcome-message").then(() => "account"),
          waitFor("register-verification-message").then(() => "verify"),
          waitFor("register-error").then(() => "error"),
        ])
        if (outcome === "account") return { ok: true, detail: "throwaway customer created and signed in" }
        if (outcome === "verify") {
          findings.push("sign-up requires email verification, so the signed-in steps cannot run unattended")
          return { ok: false, detail: "FINDING: email verification is required after sign-up" }
        }
        const text = (await page.locator(tid("register-error")).first().innerText()).trim()
        return { ok: false, detail: `sign-up showed an error: ${text}` }
      },
    },
    {
      id: "account-page",
      run: async () => {
        await open("/account")
        await waitFor("welcome-message")
        const signedIn = (await count(tid("account-page"))) > 0 && (await count(tid("login-page"))) === 0
        return { ok: signedIn, detail: signedIn ? "account page shows the welcome message" : "account page did not show a signed-in state" }
      },
    },
    {
      id: "sign-out",
      run: async () => {
        await visible("logout-button").click()
        await waitFor("login-page")
        return { ok: true, detail: "signed out, sign-in form shown" }
      },
    },
    {
      id: "wrong-password",
      run: async () => {
        await open("/account")
        await waitFor("login-page")
        await fill("email-input", email)
        await fill("password-input", `${password}-wrong`)
        await page.locator(tid("sign-in-button")).first().click()
        await waitFor("login-error-message")
        const text = (await page.locator(tid("login-error-message")).first().innerText()).trim()
        const ok = text === WRONG_PASSWORD_TEXT
        return { ok, detail: ok ? `error shown: ${WRONG_PASSWORD_TEXT}` : `unexpected error text: ${text}` }
      },
    },
    {
      id: "signed-out-orders",
      run: async () => {
        await open("/account/orders")
        await waitFor("login-page")
        const leaked = await count(tid("orders-wrapper"))
        return { ok: leaked === 0, detail: leaked === 0 ? "signed-out /account/orders shows the sign-in form" : "orders content rendered while signed out" }
      },
    },
    {
      id: "add-to-cart",
      run: async () => {
        const handle = await addProduct()
        return { ok: true, detail: `added from /products/${handle}` }
      },
    },
    {
      id: "cart-line",
      run: async () => {
        await open("/cart")
        await waitFor("cart-items-table")
        const lines = await count(tid("product-row"))
        cart.subtotal = await readSubtotal()
        const quantity = await page.locator(tid("product-select-button")).first().inputValue()
        return { ok: lines === 1, detail: `cart shows ${plural(lines, "line")}, quantity ${quantity}` }
      },
    },
    {
      id: "change-quantity",
      run: async () => {
        const before = cart.subtotal
        await page.locator(tid("product-select-button")).first().selectOption("2")
        await page.waitForFunction(
          (b) => Number(document.querySelector('[data-testid="cart-subtotal"]')?.getAttribute("data-value")) !== b,
          before,
          { timeout: STEP_TIMEOUT_MS }
        )
        const after = await readSubtotal()
        cart.subtotal = after
        const ok = before !== null && before > 0 && after === before * 2
        return { ok, detail: ok ? "quantity 2, subtotal doubled" : `subtotal did not double (${before} -> ${after})` }
      },
    },
    {
      id: "reload-keeps-cart",
      run: async () => {
        await open("/cart")
        await waitFor("cart-items-table")
        const lines = await count(tid("product-row"))
        const quantity = await page.locator(tid("product-select-button")).first().inputValue()
        const subtotal = await readSubtotal()
        const ok = lines === 1 && quantity === "2" && subtotal === cart.subtotal
        return { ok, detail: `after reload: ${plural(lines, "line")}, quantity ${quantity}, subtotal ${subtotal === cart.subtotal ? "unchanged" : "changed"}` }
      },
    },
    {
      id: "remove-item",
      run: async () => {
        await page.locator(`${tid("product-delete-button")} button`).first().click()
        await waitFor("empty-cart-message")
        return { ok: true, detail: "item removed, empty-cart text shown" }
      },
    },
    {
      id: "checkout-open",
      run: async () => {
        await addProduct()
        await open("/cart")
        await waitFor("cart-items-table")
        await page.locator(tid("checkout-button")).first().click()
        await page.waitForURL(/\/checkout/, { timeout: STEP_TIMEOUT_MS })
        await waitFor("shipping-first-name-input")
        return { ok: true, detail: "added again, checkout opened at the address step" }
      },
    },
    {
      id: "address",
      run: async () => {
        await fill("shipping-first-name-input", TEST_ADDRESS.first_name)
        await fill("shipping-last-name-input", TEST_ADDRESS.last_name)
        await fill("shipping-address-input", TEST_ADDRESS.address_1)
        await fill("shipping-postal-code-input", TEST_ADDRESS.postal_code)
        await fill("shipping-city-input", TEST_ADDRESS.city)
        await page.locator(tid("shipping-country-select")).first().selectOption(TEST_ADDRESS.country)
        await fill("shipping-province-input", TEST_ADDRESS.province)
        await fill("shipping-email-input", email)
        await fill("shipping-phone-input", TEST_ADDRESS.phone)
        await page.locator(tid("submit-address-button")).first().click()
        await page.waitForURL(/step=delivery/, { timeout: STEP_TIMEOUT_MS })
        return { ok: true, detail: "test address accepted, delivery step opened" }
      },
    },
    {
      id: "shipping",
      run: async () => {
        const options = page.locator(tid("delivery-option-radio"))
        await options.first().waitFor({ state: "visible", timeout: 8_000 }).catch(() => {})
        const n = await options.count()
        if (n === 0) {
          findings.push("the checkout delivery step lists no shipping options for the test address")
          return { ok: false, detail: "FINDING: no shipping options for the test address" }
        }
        await options.first().click()
        await page.locator(tid("submit-delivery-option-button")).first().click()
        await page.waitForURL(/step=payment/, { timeout: STEP_TIMEOUT_MS })
        return { ok: true, detail: `${plural(n, "shipping method")} listed, one selected` }
      },
    },
    {
      id: "payment",
      run: async () => {
        await page.locator("h2", { hasText: "Payment" }).first().waitFor({ state: "visible", timeout: STEP_TIMEOUT_MS })
        const unavailable = (await count(tid("payment-unavailable"))) > 0
        if (unavailable) {
          findings.push(NO_STRIPE_NOTE)
          return { ok: true, detail: `payment step reached; ${NO_STRIPE_NOTE}` }
        }
        return { ok: true, detail: "payment step reached; no payment submitted" }
      },
    },
  ]

  let results
  try {
    results = await runSteps(steps, { secrets })
  } finally {
    await close(browser)
  }
  return {
    kind: "flows",
    generatedAt: new Date().toISOString(),
    label: "local run against this machine's production build; creates a throwaway customer and carts only, never places an order or touches payment.",
    steps: results,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok && !r.skipped).length,
    skipped: results.filter((r) => r.skipped).length,
    findings,
  }
}

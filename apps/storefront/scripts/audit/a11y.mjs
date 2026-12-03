// Browser audit: images, horizontal overflow, axe-core, keyboard tab order, overlays and tap targets.
// Env: AUDIT_PAGES (comma list of page ids), AUDIT_WIDTHS (default 320,360,390,768,1280: overflow, images, tap targets),
// AUDIT_DEEP_WIDTHS (default 390,1280: axe, keyboard, menu/cart/search overlays).
// Read-only against the shop. ctx.config is only read here, never copied into the result.
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { summariseAxe } from "./lib/axe-result.mjs"
import { close, gotoSettled, launchBrowser, navigationFailure, newPage } from "./lib/browser.mjs"
import { evaluateImages } from "./lib/image-checks.mjs"
import { evaluateTabOrder, isRevisit } from "./lib/keyboard-check.mjs"
import { evaluateOverflow } from "./lib/overflow-check.mjs"
import { AXE_VERSION } from "./versions.mjs"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const TOOLS_DIR = path.resolve(HERE, "..", "..", ".audit", "tools")
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]
const MAX_TABS = 40
const SMALL_BREAKPOINT = 1024 // tailwind "small": the account link and the cart dropdown exist from here up
const MIN_TAP = 44
// Headless UI dialog roots have no box of their own, so "open" is read from its state attribute, not visibility.
const OPEN_DIALOG = '[role="dialog"][data-headlessui-state~="open"]'

/** @param {string | undefined} raw @param {number[]} fallback */
function widthList(raw, fallback) {
  const list = (raw ?? "").split(",").map((s) => Number.parseInt(s.trim(), 10)).filter((n) => n > 0)
  return list.length ? list : fallback
}

/** Install the pinned axe-core into .audit/tools (git-ignored) once, then return its source. */
export function loadAxeSource() {
  const file = path.join(TOOLS_DIR, "node_modules", "axe-core", "axe.min.js")
  const pkg = path.join(TOOLS_DIR, "node_modules", "axe-core", "package.json")
  const installed = () => fs.existsSync(pkg) && JSON.parse(fs.readFileSync(pkg, "utf8")).version === AXE_VERSION
  if (!installed()) {
    fs.mkdirSync(TOOLS_DIR, { recursive: true })
    const res = spawnSync(
      "npm",
      ["install", "--prefix", `"${TOOLS_DIR}"`, `axe-core@${AXE_VERSION}`, "--no-audit", "--no-fund", "--no-package-lock"],
      { shell: true, encoding: "utf8" }
    )
    if (!installed()) {
      throw new Error(`could not install axe-core@${AXE_VERSION}: ${(res.stderr ?? "").trim().split(/\r?\n/).slice(-2).join(" ")}`)
    }
  }
  return fs.readFileSync(file, "utf8")
}

// ---- in-page functions (serialised into the browser; they must not close over anything) ----

function collectImages() {
  const vh = window.innerHeight
  return Array.from(document.images).map((img) => {
    const r = img.getBoundingClientRect()
    const cs = getComputedStyle(img)
    const visible = r.width > 0 && r.height > 0 && cs.display !== "none" && cs.visibility !== "hidden"
    const style = img.getAttribute("style") ?? ""
    const fill = /position:\s*absolute/.test(style) && /height:\s*100%/.test(style) && /width:\s*100%/.test(style)
    const num = (/** @type {string} */ a) => {
      const v = Number.parseInt(img.getAttribute(a) ?? "", 10)
      return Number.isFinite(v) && v > 0 ? v : null
    }
    return {
      src: img.currentSrc || img.src,
      alt: img.getAttribute("alt"),
      width: num("width") ?? (fill && visible ? Math.round(r.width) : null),
      height: num("height") ?? (fill && visible ? Math.round(r.height) : null),
      naturalWidth: img.naturalWidth,
      renderedWidth: Math.round(r.width),
      loading: img.getAttribute("loading"),
      complete: img.complete,
      inViewport: visible && r.top < vh && r.bottom > 0 && window.scrollY === 0,
      visible,
    }
  })
}

function measureOverflow() {
  const de = document.documentElement
  const cw = de.clientWidth
  const offenders = []
  for (const el of Array.from(document.body.querySelectorAll("*"))) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.right > cw + 1) {
      const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""
      offenders.push(`${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${cls ? "." + cls : ""} (right ${Math.round(r.right)})`)
      if (offenders.length >= 10) break
    }
  }
  return { clientWidth: cw, scrollWidth: Math.max(de.scrollWidth, document.body.scrollWidth), offenders }
}

/** @param {number} min */
function measureTapTargets(min) {
  const scopes = {
    header: "header a, header button",
    productCard: 'a:has([data-testid="product-wrapper"]), [data-testid="product-actions"] button',
    cartControls:
      '[data-testid="add-product-button"], [data-testid="checkout-button"], [data-testid="go-to-cart-button"], [data-testid="product-delete-button"] button, [data-testid="product-select-button"], [data-testid="cart-item-remove-button"]',
  }
  /** @type {Record<string, { checked: number, small: Array<{ name: string, width: number, height: number }> }>} */
  const out = {}
  for (const [scope, sel] of Object.entries(scopes)) {
    const small = []
    let checked = 0
    for (const el of Array.from(document.querySelectorAll(sel))) {
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      if (r.width === 0 || r.height === 0 || cs.visibility === "hidden") continue
      checked++
      if (r.width < min || r.height < min) {
        const name = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("data-testid") || el.tagName)
          .trim()
          .replace(/\s+/g, " ")
          .slice(0, 40)
        small.push({ name, width: Math.round(r.width), height: Math.round(r.height) })
      }
    }
    out[scope] = { checked, small }
  }
  return out
}

function describeActive() {
  const el = document.activeElement
  if (!el || el === document.body || el === document.documentElement) return null
  // identity: a temporary attribute numbers each element the first time it takes focus
  const w = /** @type {any} */ (window)
  if (!el.hasAttribute("data-audit-focus-id")) el.setAttribute("data-audit-focus-id", String((w.__auditFocusN = (w.__auditFocusN ?? 0) + 1)))
  const id = el.getAttribute("data-audit-focus-id")
  const tid = el.getAttribute("data-testid") ?? ""
  const label = el.getAttribute("aria-label") ?? ""
  const text = (label || el.textContent || el.getAttribute("title") || el.getAttribute("placeholder") || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 80)
  const cs = getComputedStyle(el)
  const outline = cs.outlineStyle !== "none" && Number.parseFloat(cs.outlineWidth) > 0
  const shadow = cs.boxShadow !== "none" && cs.boxShadow !== ""
  const href = el.getAttribute("href") ?? ""
  let landmark = null
  if (tid === "nav-menu-button") landmark = "menu"
  else if (tid === "nav-search-button" || tid === "nav-search-field" || /^search\b/i.test(label)) landmark = "search"
  else if (tid === "nav-cart-link") landmark = "cart"
  else if (tid === "nav-account-link") landmark = "account"
  else if (tid === "add-product-button") landmark = "add-to-cart"
  else if (href.startsWith("#") && /skip/i.test(text)) landmark = "skip-link"
  return { id, tag: el.tagName.toLowerCase(), role: el.getAttribute("role"), name: text, visibleFocus: outline || shadow, landmark }
}

function activeTestId() {
  const el = document.activeElement
  return el && el !== document.body ? el.getAttribute("data-testid") ?? el.getAttribute("aria-label") ?? el.tagName.toLowerCase() : null
}

// ---- drivers ----

/** @param {any} page */
async function scrollThroughPage(page) {
  await page.evaluate(async () => {
    const step = Math.max(300, window.innerHeight * 0.8)
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 120))
    }
    window.scrollTo(0, 0)
  })
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const t0 = Date.now()
        const tick = () =>
          Array.from(document.images).every((i) => i.complete || getComputedStyle(i).display === "none") || Date.now() - t0 > 4000
            ? resolve(null)
            : setTimeout(tick, 150)
        tick()
      })
  )
  await page.waitForTimeout(300)
}

/** @param {any} page @param {Map<string, string>} types */
async function checkImages(page, types) {
  const top = await page.evaluate(collectImages) // at scrollY 0: inViewport is only valid here
  await scrollThroughPage(page)
  const after = await page.evaluate(collectImages)
  const merged = after.map((a, i) => {
    const t = top[i]?.src === a.src ? top[i] : null
    return { ...a, inViewport: t ? t.inViewport : false }
  })
  const visible = merged.filter((i) => i.visible && !i.src.startsWith("data:"))
  const samples = visible.map(({ visible: _v, ...i }) => ({ ...i, format: (types.get(i.src) ?? "").split(";")[0].trim() || null }))
  const result = evaluateImages(samples)
  return {
    ...result,
    hiddenSkipped: merged.length - visible.length,
    problemCount: result.problems.length,
    problems: result.problems.slice(0, 25),
  }
}

/** @param {any} page @param {string[]} expectedBase */
async function tabThrough(page, expectedBase) {
  await page.evaluate(() => {
    ;(/** @type {HTMLElement | null} */ (document.activeElement))?.blur?.()
    window.scrollTo(0, 0)
  })
  const stops = []
  /** @type {Set<string>} */
  const seen = new Set()
  for (let i = 0; i < MAX_TABS; i++) {
    await page.keyboard.press("Tab")
    const s = await page.evaluate(describeActive)
    if (!s) break // focus left the document: the cycle is complete
    if (isRevisit(seen, s.id)) break // focus wrapped back to an element already visited
    seen.add(String(s.id))
    stops.push(s)
  }
  const skipLinkPresent = await page.evaluate(() =>
    Array.from(document.querySelectorAll('a[href^="#"]')).some((a) => /skip/i.test(a.textContent ?? ""))
  )
  const expected = skipLinkPresent ? ["skip-link", ...expectedBase] : expectedBase
  const order = evaluateTabOrder(stops, expected)
  return {
    stopsVisited: stops.length,
    skipLinkPresent,
    expected,
    ...order,
    noFocusRingStops: stops.filter((s) => !s.visibleFocus).map((s) => `${s.tag}: ${s.name}`).slice(0, 15),
    firstStops: stops.slice(0, 12).map((s) => `${s.landmark ?? s.tag}: ${s.name}`),
  }
}

/** @param {any} page @param {string} sel */
const isVisible = async (page, sel) => page.locator(sel).first().isVisible().catch(() => false)

/** Wait for a selector to disappear (transitions), up to ms. @param {any} page @param {string} sel @param {"hidden" | "detached"} [state] */
async function waitGone(page, sel, state = "hidden", ms = 2000) {
  try {
    await page.locator(sel).first().waitFor({ state, timeout: ms })
    return true
  } catch {
    return false
  }
}

/** @param {unknown} err */
const firstLine = (err) => String(err instanceof Error ? err.message : err).split("\n")[0]

/** @param {any} page @param {number} width */
async function checkOverlays(page, width) {
  /** @type {Record<string, unknown>} */
  const out = {}
  // side menu
  try {
    const trigger = '[data-testid="nav-menu-button"]'
    const panel = '[data-testid="nav-menu-popup"]'
    await page.click(trigger)
    await page.locator(panel).waitFor({ state: "visible", timeout: 3000 })
    await page.waitForTimeout(400)
    const focusInside = await page.evaluate((p) => !!document.querySelector(p)?.contains(document.activeElement), panel)
    await page.keyboard.press("Escape")
    const escapeCloses = await waitGone(page, panel)
    await page.waitForTimeout(300)
    const returnsAfterEscape = (await page.evaluate(activeTestId)) === "nav-menu-button"
    await page.click(trigger)
    await page.locator(panel).waitFor({ state: "visible", timeout: 3000 })
    await page.waitForTimeout(400)
    await page.click('[data-testid="close-menu-button"]')
    const buttonCloses = await waitGone(page, panel)
    await page.waitForTimeout(300)
    const returnsAfterButton = (await page.evaluate(activeTestId)) === "nav-menu-button"
    out.menu = {
      opens: true,
      focusMovesInside: focusInside,
      escapeCloses,
      focusReturnsAfterEscape: returnsAfterEscape,
      closeButtonCloses: buttonCloses,
      focusReturnsAfterCloseButton: returnsAfterButton,
    }
  } catch (err) {
    out.menu = { opens: false, error: firstLine(err) }
  }
  // search overlay
  try {
    const trigger = width >= SMALL_BREAKPOINT ? '[data-testid="nav-search-field"]' : '[data-testid="nav-search-button"]'
    await page.click(trigger)
    await page.locator(OPEN_DIALOG).first().waitFor({ state: "attached", timeout: 3000 })
    await page.waitForTimeout(400)
    await page.keyboard.press("Escape")
    const escapeCloses = await waitGone(page, OPEN_DIALOG, "detached")
    await page.waitForTimeout(300)
    const returned = await page.evaluate((t) => document.activeElement === document.querySelector(t), trigger)
    out.search = { opens: true, escapeCloses, focusReturnsAfterEscape: returned }
  } catch (err) {
    out.search = { opens: false, error: firstLine(err) }
  }
  // cart dropdown (desktop only: hidden below the small breakpoint, where the link just goes to /cart)
  if (width < SMALL_BREAKPOINT) {
    out.cart = { applicable: false, note: "dropdown is hidden below 1024px; the cart link navigates to /cart" }
  } else {
    try {
      const link = '[data-testid="nav-cart-link"]'
      const panel = '[data-testid="nav-cart-dropdown"]'
      await page.focus(link)
      await page.waitForTimeout(500)
      const opensOnKeyboardFocus = await isVisible(page, panel)
      await page.hover(link)
      await page.locator(panel).waitFor({ state: "visible", timeout: 3000 })
      await page.keyboard.press("Escape")
      await page.waitForTimeout(500)
      const escapeCloses = !(await isVisible(page, panel))
      const focusOnTriggerAfterEscape = (await page.evaluate(activeTestId)) === "nav-cart-link"
      await page.mouse.move(5, 500)
      const closesOnMouseLeave = await waitGone(page, panel)
      out.cart = { applicable: true, opensOnKeyboardFocus, opensOnHover: true, escapeCloses, focusOnTriggerAfterEscape, closesOnMouseLeave }
    } catch (err) {
      out.cart = { applicable: true, opensOnHover: false, error: firstLine(err) }
    }
  }
  return out
}

/** @param {any} page @param {string} axeSource */
async function runAxe(page, axeSource) {
  await page.evaluate(axeSource)
  return page.evaluate(async (tags) => {
    // @ts-ignore injected global
    const r = await window.axe.run(document, { runOnly: { type: "tag", values: tags } })
    return {
      violations: r.violations.map((/** @type {any} */ v) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        nodes: v.nodes.map((/** @type {any} */ n) => String(n.target).slice(0, 160)),
      })),
      passes: r.passes.map((/** @type {any} */ p) => p.id),
    }
  }, AXE_TAGS)
}

/**
 * @param {{ config: any, pages: Array<{ id: string, path: string, kind: string }> }} ctx
 */
export async function run(ctx) {
  const widths = widthList(process.env.AUDIT_WIDTHS, [320, 360, 390, 768, 1280])
  const deep = new Set(widthList(process.env.AUDIT_DEEP_WIDTHS, [390, 1280]))
  const only = (process.env.AUDIT_PAGES ?? "").split(",").map((s) => s.trim()).filter(Boolean)
  const pages = only.length ? ctx.pages.filter((p) => only.includes(p.id)) : ctx.pages
  const axeSource = loadAxeSource()
  const browser = await launchBrowser(ctx.config)
  const out = []
  try {
    for (const spec of pages) {
      const url = spec.path === "/" ? ctx.config.baseUrl : `${ctx.config.baseUrl}${spec.path}`
      const perWidth = []
      for (const width of widths) {
        const page = await newPage(browser, { width })
        /** @type {Map<string, string>} */
        const types = new Map()
        page.on("response", (/** @type {any} */ res) => {
          const ct = res.headers()["content-type"] ?? ""
          if (ct.startsWith("image/")) types.set(res.url(), ct)
        })
        const row = { width, status: /** @type {number | null} */ (null), failed: /** @type {string | null} */ (null) }
        try {
          const nav = await gotoSettled(page, url)
          row.status = nav.status
          row.failed = navigationFailure(nav)
          if (row.failed) {
            console.log(`[audit] a11y ${spec.id} @${width}: failed (${row.failed})`)
            perWidth.push(row)
            continue
          }
          const overflow = evaluateOverflow(await page.evaluate(measureOverflow))
          const tapTargets = await page.evaluate(measureTapTargets, MIN_TAP)
          const images = await checkImages(page, types)
          const entry = { ...row, overflow, images, tapTargets }
          if (deep.has(width)) {
            const raw = await runAxe(page, axeSource)
            const summary = summariseAxe(
              { violations: raw.violations.map((/** @type {any} */ v) => ({ ...v })), passes: raw.passes },
              nav.status ?? 0
            )
            const examples = Object.fromEntries(raw.violations.map((/** @type {any} */ v) => [v.id, v.nodes.slice(0, 3)]))
            Object.assign(entry, { axe: { ...summary, passCount: raw.passes.length, tags: AXE_TAGS, examples } })
            const expected = ["search", "cart", "menu"]
            if (width >= SMALL_BREAKPOINT) expected.push("account")
            if (spec.kind === "product") expected.push("add-to-cart")
            Object.assign(entry, { keyboard: await tabThrough(page, expected) })
            await page.evaluate(() => window.scrollTo(0, 0))
            Object.assign(entry, { overlays: await checkOverlays(page, width) })
          }
          perWidth.push(entry)
          console.log(`[audit] a11y ${spec.id} @${width}: ok`)
        } catch (err) {
          row.failed = firstLine(err)
          perWidth.push(row)
          console.log(`[audit] a11y ${spec.id} @${width}: failed (${row.failed})`)
        } finally {
          await page.context().close().catch(() => {})
        }
      }
      out.push({ id: spec.id, path: spec.path, kind: spec.kind, widths: perWidth })
    }
  } finally {
    await close(browser)
  }
  return {
    kind: "a11y",
    generatedAt: new Date().toISOString(),
    label:
      "local run on this machine's production build; axe-core automated checks cover only part of WCAG, so a clean result is not a conformance claim.",
    tool: { axe: AXE_VERSION, axeTags: AXE_TAGS, widths, deepWidths: [...deep], maxTabs: MAX_TABS, minTapTargetPx: MIN_TAP },
    pages: out,
  }
}

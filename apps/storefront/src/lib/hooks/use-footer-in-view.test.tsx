// @vitest-environment jsdom
import { act, cleanup, render } from "../../test/render"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { useFooterInView } from "./use-footer-in-view"

let callback: (entries: { isIntersecting: boolean }[]) => void
const disconnect = vi.fn()
const observed: Element[] = []

const Probe = () => <span data-testid="p">{String(useFooterInView())}</span>

describe("useFooterInView", () => {
  beforeEach(() => {
    observed.length = 0
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(cb: typeof callback) {
          callback = cb
        }
        observe(el: Element) {
          observed.push(el)
        }
        disconnect = disconnect
      }
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    document.body.innerHTML = ""
  })

  it("is false without a footer", () => {
    const { container } = render(<Probe />)
    expect(container.textContent).toBe("false")
  })

  it("follows the footer's visibility and disconnects", () => {
    document.body.appendChild(document.createElement("footer"))
    const site = document.createElement("footer")
    site.setAttribute("data-site-footer", "")
    document.body.appendChild(site)
    const { container, unmount } = render(<Probe />)
    expect(observed).toEqual([site])
    act(() => callback([{ isIntersecting: false }, { isIntersecting: true }]))
    expect(container.textContent).toBe("true")
    act(() => callback([{ isIntersecting: true }, { isIntersecting: false }]))
    expect(container.textContent).toBe("false")
    unmount()
    expect(disconnect).toHaveBeenCalled()
  })
})

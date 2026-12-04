// @vitest-environment jsdom
import { act, cleanup, render } from "../../test/render"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { useFooterInView } from "./use-footer-in-view"

let callback: (entries: { isIntersecting: boolean }[]) => void
const disconnect = vi.fn()

const Probe = () => <span data-testid="p">{String(useFooterInView())}</span>

describe("useFooterInView", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(cb: typeof callback) {
          callback = cb
        }
        observe() {}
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
    const { container, unmount } = render(<Probe />)
    act(() => callback([{ isIntersecting: true }]))
    expect(container.textContent).toBe("true")
    act(() => callback([{ isIntersecting: false }]))
    expect(container.textContent).toBe("false")
    unmount()
    expect(disconnect).toHaveBeenCalled()
  })
})

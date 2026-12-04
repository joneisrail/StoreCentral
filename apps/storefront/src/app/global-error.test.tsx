// @vitest-environment jsdom
import { act } from "react"
import { createRoot } from "react-dom/client"
import { describe, expect, it, vi } from "vitest"

import GlobalError from "./global-error"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true

describe("global error page", () => {
  it("global error renders one h1, Try again calls reset and links home", () => {
    // GlobalError renders <html>, which React only accepts as the document root.
    const reset = vi.fn()
    const root = createRoot(document)
    act(() => {
      root.render(
        <GlobalError error={new Error("secret detail")} reset={reset} />
      )
    })
    const body = document.body
    expect(body.querySelectorAll("h1")).toHaveLength(1)
    expect(body.textContent).not.toContain("secret detail")
    const button = body.querySelector("button") as HTMLButtonElement
    expect(button.textContent).toBe("Try again")
    act(() => button.click())
    expect(reset).toHaveBeenCalledTimes(1)
    expect(
      Array.from(body.querySelectorAll("a")).map((a) => a.getAttribute("href"))
    ).toEqual(["/"])
    act(() => root.unmount())
  })
})

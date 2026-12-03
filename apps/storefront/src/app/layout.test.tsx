import { beforeEach, describe, expect, it, vi } from "vitest"

const cookieGet = vi.fn()

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: cookieGet }),
}))
vi.mock("next/font/google", () => ({
  Cormorant_Garamond: () => ({ variable: "serif-var" }),
  Jost: () => ({ variable: "sans-var" }),
}))
vi.mock("styles/globals.css", () => ({}))
vi.mock("@modules/common/components/toast", () => ({
  ToastProvider: ({ children }: { children: unknown }) => children,
}))
vi.mock("@lib/util/env", () => ({ getBaseURL: () => "http://localhost:8000" }))

import RootLayout from "./layout"

const render = async () => {
  const el = (await RootLayout({ children: null })) as {
    type: string
    props: Record<string, string>
  }
  return el
}

describe("RootLayout", () => {
  beforeEach(() => cookieGet.mockReset())

  it("defaults to dark with no cookie", async () => {
    cookieGet.mockReturnValue(undefined)
    expect((await render()).props["data-mode"]).toBe("dark")
  })

  it("renders light for sc-mode=light", async () => {
    cookieGet.mockReturnValue({ name: "sc-mode", value: "light" })
    expect((await render()).props["data-mode"]).toBe("light")
  })

  it("renders dark for junk values", async () => {
    for (const value of ["%00", "LIGHT ", "x".repeat(500)]) {
      cookieGet.mockReturnValue({ name: "sc-mode", value })
      expect((await render()).props["data-mode"]).toBe("dark")
    }
  })

  it("keeps lang=en and puts the font variables on html", async () => {
    cookieGet.mockReturnValue(undefined)
    const el = await render()
    expect(el.type).toBe("html")
    expect(el.props.lang).toBe("en")
    expect(el.props.className).toBe("serif-var sans-var dark")
  })

  it("puts the dark class on html only in dark mode", async () => {
    cookieGet.mockReturnValue(undefined)
    expect((await render()).props.className.split(" ")).toContain("dark")
    cookieGet.mockReturnValue({ name: "sc-mode", value: "light" })
    expect((await render()).props.className.split(" ")).not.toContain("dark")
    expect((await render()).props.className).toBe("serif-var sans-var")
  })
})

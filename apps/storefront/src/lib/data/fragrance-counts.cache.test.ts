import { describe, expect, it, vi } from "vitest"

// Vitest resolves the client build of React, where cache() does not memoise.
// The Next server build memoises per request; stand it in with a simple memo
// so this test proves the exported wrapper is built with cache() and that one
// memoised call reaches the client once.
vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  cache: <T extends (...a: never[]) => unknown>(fn: T) => {
    let memo: ReturnType<T> | undefined
    let done = false
    return ((...a: Parameters<T>) => {
      if (!done) {
        memo = fn(...a) as ReturnType<T>
        done = true
      }
      return memo
    }) as T
  },
}))
vi.mock("@lib/config", () => ({
  sdk: {
    client: {
      fetch: vi.fn().mockResolvedValue({
        results: [{ facets: { fragrance_family: { values: [{ value: "Woody", count: 2 }] } } }],
      }),
    },
  },
}))

import { sdk } from "@lib/config"
import { fetchFamilyCounts, getFamilyCounts } from "./fragrance-counts"

describe("getFamilyCounts per-request memo", () => {
  it("is a different function from the raw fetcher", () => {
    expect(getFamilyCounts).not.toBe(fetchFamilyCounts)
  })

  it("two calls in one request reach the client once and agree", async () => {
    const [a, b] = await Promise.all([getFamilyCounts(), getFamilyCounts()])
    expect(sdk.client.fetch).toHaveBeenCalledTimes(1)
    expect(a).toBe(b)
  })
})

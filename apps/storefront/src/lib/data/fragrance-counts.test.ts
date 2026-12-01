import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@lib/config", () => ({ sdk: { client: { fetch: vi.fn() } } }))

import { sdk } from "@lib/config"
import { getFamilyCounts } from "./fragrance-counts"

const fetchMock = sdk.client.fetch as unknown as ReturnType<typeof vi.fn>

const reply = (values: { value: string; count: number }[] | undefined) => ({
  results: [{ hits: [], facets: values ? { fragrance_family: { type: "value", values } } : {} }],
})

describe("getFamilyCounts", () => {
  beforeEach(() => vi.resetAllMocks())

  it("sends one zero-hit facet query with revalidate", async () => {
    fetchMock.mockResolvedValue(reply([]))
    await getFamilyCounts()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [path, init] = fetchMock.mock.calls[0]
    expect(path).toBe("/store/search")
    expect(init.method).toBe("POST")
    expect(init.next).toEqual({ revalidate: 300 })
    const q = init.body.queries[0]
    expect(q.entity).toBe("product")
    expect(q.pagination).toEqual({ take: 0 })
    expect(q.search_options.facets[0]).toEqual({ field: "fragrance_family", limit: 200 })
  })

  it("keys counts by label, folds case variants and ignores unknown values", async () => {
    fetchMock.mockResolvedValue(
      reply([
        { value: "Woody", count: 3 },
        { value: "woody", count: 2 },
        { value: "Oud", count: 1 },
        { value: "Smoky", count: 9 },
      ])
    )
    expect(await getFamilyCounts()).toEqual({
      ok: true,
      counts: { Woody: 5, Oud: 1 },
    })
  })

  it("is ok with an empty or absent distribution", async () => {
    fetchMock.mockResolvedValue(reply([]))
    expect(await getFamilyCounts()).toEqual({ ok: true, counts: {} })
    fetchMock.mockResolvedValue(reply(undefined))
    expect(await getFamilyCounts()).toEqual({ ok: true, counts: {} })
  })

  it("returns ok:false on a throw or a bad shape", async () => {
    fetchMock.mockRejectedValue(new Error("HTTP 500"))
    expect(await getFamilyCounts()).toEqual({ ok: false })
    fetchMock.mockResolvedValue({ nope: true })
    expect(await getFamilyCounts()).toEqual({ ok: false })
    fetchMock.mockResolvedValue(null)
    expect(await getFamilyCounts()).toEqual({ ok: false })
  })
})

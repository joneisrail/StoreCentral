import { describe, expect, it, vi } from "vitest"

vi.mock("@lib/config", () => ({ sdk: { client: { fetch: vi.fn() } } }))

import {
  createRequiredFilterSearchClient,
  hasFamilyFilter,
} from "./search-client"

const ATTR = "fragrance_family"

const req = (facetFilters: unknown, extra: Record<string, unknown> = {}) => ({
  indexName: "product",
  params: { facetFilters, ...extra },
})

const makeInner = () => ({
  search: vi.fn(async (rs: unknown[]) => ({
    results: rs.map(() => ({ hits: [{ id: "x" }], nbHits: 1 })),
  })),
  searchForFacetValues: vi.fn(async (rs: unknown[]) =>
    rs.map(() => ({ facetHits: [{ value: "Woody", count: 1 }] }))
  ),
})

describe("hasFamilyFilter", () => {
  it("accepts a string entry or a group of vocabulary labels only", () => {
    expect(hasFamilyFilter(req(["fragrance_family:Woody"]), ATTR)).toBe(true)
    expect(
      hasFamilyFilter(
        req([["fragrance_family:Woody", "fragrance_family:Oud"]]),
        ATTR
      )
    ).toBe(true)
  })

  it("rejects look-alikes", () => {
    for (const f of [
      undefined,
      [],
      ["notes:fragrance_family:x"],
      ["fragrance_family:Nope"],
      ["fragrance_family:woody"],
      [["fragrance_family:Woody", "notes:Rose"]],
      ["fragrance_family:"],
      "fragrance_family:Woody",
    ]) {
      expect(hasFamilyFilter(req(f), ATTR)).toBe(false)
    }
  })

  it("parses the string params form structurally", () => {
    const good = new URLSearchParams({
      facetFilters: JSON.stringify(["fragrance_family:Oud"]),
    }).toString()
    const bad = new URLSearchParams({
      facetFilters: JSON.stringify(["notes:fragrance_family:x"]),
    }).toString()
    expect(hasFamilyFilter({ params: good }, ATTR)).toBe(true)
    expect(hasFamilyFilter({ params: bad }, ATTR)).toBe(false)
  })
})

describe("createRequiredFilterSearchClient", () => {
  it("answers a non-qualifying request in a mixed batch with an empty result", async () => {
    const inner = makeInner()
    const client = createRequiredFilterSearchClient(ATTR, inner)
    const { results } = (await client.search([
      req(["fragrance_family:Woody"]),
      req(["notes:fragrance_family:x"], { hitsPerPage: 7, page: 2 }),
    ])) as { results: Array<Record<string, unknown>> }

    expect(inner.search).toHaveBeenCalledTimes(1)
    expect(inner.search.mock.calls[0][0]).toHaveLength(1)
    expect(results[0].nbHits).toBe(1)
    expect(results[1]).toMatchObject({
      nbHits: 0,
      hits: [],
      hitsPerPage: 7,
      page: 2,
    })
  })

  it("never calls the network when nothing qualifies", async () => {
    const inner = makeInner()
    const client = createRequiredFilterSearchClient(ATTR, inner)
    await client.search([req(undefined), req([])])
    expect(inner.search).not.toHaveBeenCalled()
  })

  it("guards facet-value searches", async () => {
    const inner = makeInner()
    const client = createRequiredFilterSearchClient(ATTR, inner)
    const out = await client.searchForFacetValues([
      req(undefined, { facetName: "notes", facetQuery: "r" }),
    ])
    expect(inner.searchForFacetValues).not.toHaveBeenCalled()
    expect(out).toEqual([
      { facetHits: [], exhaustiveFacetsCount: true, processingTimeMS: 0 },
    ])
  })
})

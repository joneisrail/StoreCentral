import { beforeEach, describe, expect, it, vi } from "vitest"

type Q = { filters?: Record<string, { $eq?: string }> }
type Body = { queries: Q[] }
const bodies = vi.hoisted(() => [] as Body[])

vi.mock("@lib/config", () => ({
  sdk: {
    client: {
      fetch: async (_path: string, init: { body: Body }) => {
        bodies.push(init.body)
        return {
          results: init.body.queries.map(() => ({
            hits: [],
            metadata: { skip: 0, take: 12, count: 0, query: "" },
          })),
        }
      },
    },
  },
}))

import { createLockedSearchClient, searchClient } from "./search-client"

beforeEach(() => {
  bodies.length = 0
})

const sent = (i = 0) => bodies[0].queries[i]

describe("createLockedSearchClient", () => {
  it("sends the lock as a backend filter on every search", async () => {
    const client = createLockedSearchClient({
      attribute: "fragrance_family",
      value: "Woody",
    })
    await client.search([{ indexName: "product", params: { hitsPerPage: 12 } }])
    expect(sent().filters).toEqual({ fragrance_family: { $eq: "Woody" } })
  })

  it("ANDs the lock with the shopper's refinements instead of replacing it", async () => {
    const client = createLockedSearchClient({
      attribute: "fragrance_family",
      value: "Woody",
    })
    await client.search([
      {
        indexName: "product",
        params: { facetFilters: [["brand:Lattafa"], ["fragrance_family:Oud"]] },
      },
    ])
    const text = JSON.stringify(sent().filters)
    expect(text).toContain('"fragrance_family":{"$eq":"Woody"}')
    expect(text).toContain('"brand"')
  })

  it("applies the lock to facet-value searches too", async () => {
    const client = createLockedSearchClient({
      attribute: "fragrance_family",
      value: "Woody",
    })
    await client.searchForFacetValues?.([
      { indexName: "product", params: { facetName: "brand", facetQuery: "la" } },
    ])
    expect(sent().filters).toEqual({ fragrance_family: { $eq: "Woody" } })
  })

  it("passes a label with a quote and a backslash through unmangled", async () => {
    const value = 'a"b\\c'
    const client = createLockedSearchClient({ attribute: "fragrance_family", value })
    await client.search([{ indexName: "product", params: {} }])
    expect(value).toHaveLength(5)
    expect(value.includes("\\")).toBe(true)
    expect(sent().filters?.fragrance_family?.$eq).toBe(value)
    expect(sent().filters).toEqual({ fragrance_family: { $eq: 'a"b\\c' } })
    // escaped for Meilisearch by the backend, from the JSON body
    expect(JSON.parse(JSON.stringify(bodies[0])).queries[0].filters.fragrance_family.$eq).toBe(value)
  })

  it("keeps the lock when the sort control switches the index", async () => {
    const client = createLockedSearchClient({
      attribute: "fragrance_family",
      value: "Woody",
    })
    await client.search([
      { indexName: "product/sort/min_price_usd:asc", params: { hitsPerPage: 12 } },
    ])
    await client.searchForFacetValues?.([
      {
        indexName: "product/sort/min_price_usd:asc",
        params: { facetName: "brand", facetQuery: "la" },
      },
    ])
    expect(bodies).toHaveLength(2)
    for (const body of bodies) {
      expect(body.queries[0].filters).toEqual({ fragrance_family: { $eq: "Woody" } })
    }
  })

  it("leaves the shared client unfiltered", async () => {
    await searchClient.search([{ indexName: "product", params: {} }])
    expect(sent().filters).toBeUndefined()
  })
})

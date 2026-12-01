import { cache } from "react"

import { sdk } from "@lib/config"
import { FRAGRANCE_FAMILIES } from "@lib/fragrance-families"

const REVALIDATE_SECONDS = 300
const TIMEOUT_MS = 2500

type FacetResponse = {
  results?: {
    facets?: {
      fragrance_family?: { values?: { value?: unknown; count?: unknown }[] }
    }
  }[]
}

export type FamilyCounts =
  | { ok: true; counts: Record<string, number> }
  | { ok: false }

const BY_LOWER = new Map(
  FRAGRANCE_FAMILIES.map((f) => [f.label.toLowerCase(), f.label])
)

/**
 * Product count per family from one zero-hit search with the
 * `fragrance_family` facet. Counts are keyed by canonical label; index values
 * that differ in case are summed into the family and values outside the
 * vocabulary are ignored. A family with no products is simply absent. Never
 * throws. Server-side only. The facet limit matches the index's
 * maxValuesPerFacet (200) so no late family can be cut off.
 */
export async function fetchFamilyCounts(): Promise<FamilyCounts> {
  try {
    const res = await sdk.client.fetch<FacetResponse>("/store/search", {
      method: "POST",
      body: {
        queries: [
          {
            entity: "product",
            pagination: { take: 0 },
            search_options: {
              facets: [{ field: "fragrance_family", limit: 200 }],
              count: "none",
            },
          },
        ],
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: REVALIDATE_SECONDS },
    } as Parameters<typeof sdk.client.fetch>[1])

    if (!res || !Array.isArray(res.results) || !res.results[0]) {
      return { ok: false }
    }

    const values = res.results[0].facets?.fragrance_family?.values ?? []
    const counts: Record<string, number> = {}
    for (const v of Array.isArray(values) ? values : []) {
      if (typeof v?.value !== "string" || typeof v?.count !== "number") continue
      const label = BY_LOWER.get(v.value.trim().toLowerCase())
      if (!label || !Number.isFinite(v.count) || v.count <= 0) continue
      counts[label] = (counts[label] ?? 0) + v.count
    }
    return { ok: true, counts }
  } catch {
    return { ok: false }
  }
}

/**
 * Per-request memo: generateMetadata and the page both ask, and the noindex
 * decision must never disagree with what the page lists.
 */
export const getFamilyCounts = cache(fetchFamilyCounts)

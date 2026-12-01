"use server"

import { sdk } from "@lib/config"
import { WISHLIST_ERROR_TEXT } from "@lib/util/wishlist-text"
import { requireCustomerAuth } from "./require-customer"

export type WishlistResult =
  | { ok: true; data: { product_ids: string[] } }
  | { ok: false; error: string }

const fail = (): WishlistResult => ({ ok: false, error: WISHLIST_ERROR_TEXT })

// The only shape a route may answer with; anything else is a failure.
const idsOf = (body: unknown): WishlistResult => {
  const ids = (body as { product_ids?: unknown } | null)?.product_ids
  if (!Array.isArray(ids)) return fail()
  return {
    ok: true,
    data: {
      product_ids: ids.filter((id): id is string => typeof id === "string"),
    },
  }
}

// Every action needs the customer's token and never throws; error text is
// fixed so no backend wording reaches the page.
async function call(
  path: string,
  method: "GET" | "POST" | "DELETE",
  body?: Record<string, unknown>
): Promise<WishlistResult> {
  try {
    const authHeaders = await requireCustomerAuth()
    if (!authHeaders) return fail()
    const res = await sdk.client.fetch<unknown>(path, {
      method,
      headers: { ...authHeaders },
      ...(body ? { body } : {}),
      cache: "no-store",
    })
    return idsOf(res)
  } catch {
    return fail()
  }
}

export async function listWishlistAction(): Promise<WishlistResult> {
  return call("/store/customers/me/wishlist", "GET")
}

export async function toggleWishlistAction(
  productId: string,
  on: boolean
): Promise<WishlistResult> {
  if (typeof productId !== "string" || !productId) return fail()
  return on
    ? call("/store/customers/me/wishlist", "POST", { product_id: productId })
    : call(
        `/store/customers/me/wishlist/${encodeURIComponent(productId)}`,
        "DELETE"
      )
}

export async function mergeGuestWishlistAction(
  ids: string[]
): Promise<WishlistResult> {
  if (!Array.isArray(ids)) return fail()
  const clean = Array.from(
    new Set(ids.filter((id): id is string => typeof id === "string" && !!id))
  ).slice(0, 100)
  return call("/store/customers/me/wishlist/merge", "POST", {
    product_ids: clean,
  })
}

import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { Modules } from "@medusajs/framework/utils"
import { WISHLIST_MODULE } from "../../modules/wishlist"
import type WishlistModuleService from "../../modules/wishlist/service"

export const MAX_WISHLIST_INPUT = 100

export type AddToWishlistInput = { customer_id: string; product_ids: string[] }
export type RemoveFromWishlistInput = { customer_id: string; product_id: string }

type ProductLister = {
  listProducts: (filter: any, config?: any) => Promise<{ id: string }[]>
}
type WishlistService = Pick<
  WishlistModuleService,
  "listProductIds" | "addItems" | "removeItem"
>

type AddCompensation = { customer_id: string; product_ids: string[] }
type RemoveCompensation = { customer_id: string; product_id: string } | null

/** Dedupes, caps at 100 and keeps only ids that exist as products. */
export async function filterExistingProductIds(
  productModule: ProductLister,
  ids: string[]
): Promise<string[]> {
  const capped = [
    ...new Set(ids.filter((id) => typeof id === "string" && id !== "")),
  ].slice(0, MAX_WISHLIST_INPUT)
  if (!capped.length) {
    return []
  }
  const found = await productModule.listProducts(
    { id: capped, status: "published" },
    { select: ["id"], take: capped.length }
  )
  const exists = new Set(found.map((p) => p.id))
  return capped.filter((id) => exists.has(id))
}

async function addToWishlist(
  wishlist: WishlistService,
  products: ProductLister,
  input: AddToWishlistInput
): Promise<{ result: { added: number }; compensation: AddCompensation }> {
  const valid = await filterExistingProductIds(products, input.product_ids)
  const before = new Set(await wishlist.listProductIds(input.customer_id, 1000))
  const added = await wishlist.addItems(input.customer_id, valid)
  return {
    result: { added },
    compensation: {
      customer_id: input.customer_id,
      product_ids: valid.filter((id) => !before.has(id)),
    },
  }
}

async function undoAdd(wishlist: WishlistService, comp?: AddCompensation | null) {
  if (!comp) {
    return
  }
  for (const id of comp.product_ids) {
    await wishlist.removeItem(comp.customer_id, id)
  }
}

async function removeFromWishlist(
  wishlist: WishlistService,
  input: RemoveFromWishlistInput
): Promise<{ result: { removed: boolean }; compensation: RemoveCompensation }> {
  const had = (await wishlist.listProductIds(input.customer_id, 1000)).includes(
    input.product_id
  )
  await wishlist.removeItem(input.customer_id, input.product_id)
  return {
    result: { removed: had },
    compensation: had
      ? { customer_id: input.customer_id, product_id: input.product_id }
      : null,
  }
}

async function undoRemove(wishlist: WishlistService, comp?: RemoveCompensation) {
  if (comp) {
    await wishlist.addItems(comp.customer_id, [comp.product_id])
  }
}

/** Test seam: the step bodies bound to fake services. */
export function createWishlistStepsForTest(
  wishlist: WishlistService,
  products: ProductLister
) {
  return {
    add: (input: AddToWishlistInput) => addToWishlist(wishlist, products, input),
    undoAdd: (comp?: AddCompensation | null) => undoAdd(wishlist, comp),
    remove: (input: RemoveFromWishlistInput) => removeFromWishlist(wishlist, input),
    undoRemove: (comp?: RemoveCompensation) => undoRemove(wishlist, comp),
  }
}

export const addToWishlistStep = createStep(
  "add-to-wishlist",
  async (input: AddToWishlistInput, { container }) => {
    const wishlist = container.resolve<WishlistModuleService>(WISHLIST_MODULE)
    const products = container.resolve(Modules.PRODUCT) as unknown as ProductLister
    const out = await addToWishlist(wishlist, products, input)
    return new StepResponse(out.result, out.compensation)
  },
  async (comp, { container }) => {
    await undoAdd(container.resolve<WishlistModuleService>(WISHLIST_MODULE), comp)
  }
)

export const removeFromWishlistStep = createStep(
  "remove-from-wishlist",
  async (input: RemoveFromWishlistInput, { container }) => {
    const wishlist = container.resolve<WishlistModuleService>(WISHLIST_MODULE)
    const out = await removeFromWishlist(wishlist, input)
    return new StepResponse(out.result, out.compensation)
  },
  async (comp, { container }) => {
    await undoRemove(container.resolve<WishlistModuleService>(WISHLIST_MODULE), comp)
  }
)

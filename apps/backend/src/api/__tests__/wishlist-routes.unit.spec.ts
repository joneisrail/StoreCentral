const runAdd = jest.fn(async (_arg: any) => ({ result: { added: 1 } }))
const runRemove = jest.fn(async (_arg: any) => ({ result: { removed: true } }))
jest.mock("../../workflows/add-to-wishlist", () => ({
  __esModule: true,
  default: () => ({ run: runAdd }),
}))
jest.mock("../../workflows/remove-from-wishlist", () => ({
  __esModule: true,
  default: () => ({ run: runRemove }),
}))

import middlewares from "../middlewares"
import {
  AddWishlistItemSchema,
  MergeWishlistSchema,
  wishlistMiddlewares,
} from "../store/customers/me/wishlist/middlewares"
import { GET, POST } from "../store/customers/me/wishlist/route"
import { DELETE } from "../store/customers/me/wishlist/[product_id]/route"
import { POST as MERGE } from "../store/customers/me/wishlist/merge/route"

const listProductIds = jest.fn(async (_c: string) => ["prod_1"])

function makeReq(extra: Record<string, unknown> = {}): any {
  return {
    auth_context: { actor_id: "cus_actor" },
    scope: { resolve: () => ({ listProductIds }) },
    ...extra,
  }
}
function makeRes(): any {
  return { json: jest.fn() }
}

beforeEach(() => jest.clearAllMocks())

describe("wishlist route handlers use the authenticated actor", () => {
  it("GET lists for the actor and ignores a query customer_id", async () => {
    const res = makeRes()
    await GET(makeReq({ query: { customer_id: "cus_evil" } }), res)
    expect(listProductIds).toHaveBeenCalledWith("cus_actor")
    expect(res.json).toHaveBeenCalledWith({ product_ids: ["prod_1"] })
  })

  it("POST passes actor_id, not a body customer_id", async () => {
    const body = AddWishlistItemSchema.parse({ product_id: "prod_1", customer_id: "cus_evil" })
    const res = makeRes()
    await POST(makeReq({ validatedBody: body, body: { customer_id: "cus_evil" } }), res)
    expect(runAdd).toHaveBeenCalledWith({
      input: { customer_id: "cus_actor", product_ids: ["prod_1"] },
    })
    expect(res.json).toHaveBeenCalledWith({ product_ids: ["prod_1"] })
  })

  it("DELETE passes actor_id and the path product id", async () => {
    const res = makeRes()
    await DELETE(makeReq({ params: { product_id: "prod_9" }, query: { customer_id: "cus_evil" } }), res)
    expect(runRemove).toHaveBeenCalledWith({
      input: { customer_id: "cus_actor", product_id: "prod_9" },
    })
    expect(res.json).toHaveBeenCalledWith({ product_ids: ["prod_1"] })
  })

  it("MERGE passes actor_id and the validated ids", async () => {
    const body = MergeWishlistSchema.parse({ product_ids: ["a", "b"], customer_id: "cus_evil" })
    const res = makeRes()
    await MERGE(makeReq({ validatedBody: body }), res)
    expect(runAdd).toHaveBeenCalledWith({
      input: { customer_id: "cus_actor", product_ids: ["a", "b"] },
    })
  })
})

describe("wishlist schemas", () => {
  it("strips customer_id from bodies", () => {
    expect(AddWishlistItemSchema.parse({ product_id: "p", customer_id: "x" })).toEqual({
      product_id: "p",
    })
    expect(MergeWishlistSchema.parse({ product_ids: ["p"], customer_id: "x" })).toEqual({
      product_ids: ["p"],
    })
  })

  it("accepts 100 ids and rejects 101", () => {
    const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`)
    expect(MergeWishlistSchema.safeParse({ product_ids: ids(100) }).success).toBe(true)
    expect(MergeWishlistSchema.safeParse({ product_ids: ids(101) }).success).toBe(false)
  })

  it("rejects non-string ids", () => {
    expect(MergeWishlistSchema.safeParse({ product_ids: ["p", 5] }).success).toBe(false)
    expect(MergeWishlistSchema.safeParse({ product_ids: "p" }).success).toBe(false)
    expect(AddWishlistItemSchema.safeParse({ product_id: 5 }).success).toBe(false)
  })
})

describe("middleware config", () => {
  const routes: any[] = (middlewares as any).routes
  it("authenticates every wishlist route via a wildcard matcher", () => {
    const auth = routes.find((r) => r.matcher === "/store/customers/me/wishlist*")
    expect(auth).toBeDefined()
    expect(auth.method).toBeUndefined()
    expect(auth.middlewares).toHaveLength(1)
    // The wildcard covers all four routes.
    const re = new RegExp("^" + auth.matcher.replace("*", ".*") + "$")
    for (const p of [
      "/store/customers/me/wishlist",
      "/store/customers/me/wishlist/prod_1",
      "/store/customers/me/wishlist/merge",
    ]) {
      expect(re.test(p)).toBe(true)
    }
  })

  it("registers body validation for add and merge", () => {
    const post = wishlistMiddlewares.filter((r) => [r.method].flat().includes("POST"))
    expect(post.map((r) => String(r.matcher)).sort()).toEqual([
      "/store/customers/me/wishlist",
      "/store/customers/me/wishlist/merge",
    ])
  })
})

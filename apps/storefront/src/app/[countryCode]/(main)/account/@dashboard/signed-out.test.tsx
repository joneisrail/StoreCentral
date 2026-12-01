// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../../test/render"

// Signed out: no auth cookie. Any backend call at all fails the test.
vi.mock("@lib/data/cookies", () => ({
  getAuthHeaders: vi.fn().mockResolvedValue({}),
  getCacheOptions: vi.fn().mockResolvedValue({}),
  getCacheTag: vi.fn().mockResolvedValue("tag"),
  getCartId: vi.fn().mockResolvedValue(undefined),
}))

const backend = vi.hoisted(() => ({ fetch: vi.fn(), any: vi.fn() }))
vi.mock("@lib/config", () => ({
  sdk: {
    client: { fetch: backend.fetch },
    store: new Proxy(
      {},
      {
        get: () =>
          new Proxy(
            {},
            { get: () => (...args: unknown[]) => backend.any(...args) }
          ),
      }
    ),
    auth: {},
  },
}))
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }))
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND")
  }),
  usePathname: () => "/account",
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode
    href: string
  }) => <a href={href}>{children}</a>,
}))

import Overview from "./page"
import Addresses from "./addresses/page"
import Orders from "./orders/page"
import Profile from "./profile/page"
import Wishlist from "./wishlist/page"
import OrderDetail, { generateMetadata } from "./orders/details/[id]/page"

afterEach(cleanup)
beforeEach(() => vi.clearAllMocks())

const params = Promise.resolve({ countryCode: "us", id: "order_1" })

const pages: Array<[string, () => Promise<React.ReactElement>]> = [
  ["overview", () => Overview() as Promise<React.ReactElement>],
  ["addresses", () => Addresses({ params }) as Promise<React.ReactElement>],
  ["orders", () => Orders() as Promise<React.ReactElement>],
  ["profile", () => Profile() as Promise<React.ReactElement>],
  ["wishlist", () => Wishlist({ params }) as Promise<React.ReactElement>],
  ["order detail", () => OrderDetail({ params }) as Promise<React.ReactElement>],
]

describe("@dashboard pages signed out", () => {
  it.each(pages)("%s shows the login view and calls no backend", async (_n, run) => {
    const { container } = render(await run())
    expect(container.querySelector('[data-testid="login-page"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="sign-in-button"]')).not.toBeNull()
    expect(backend.fetch).not.toHaveBeenCalled()
    expect(backend.any).not.toHaveBeenCalled()
  })

  it("order detail metadata makes no backend call", async () => {
    const meta = await generateMetadata({ params })
    expect(meta).toEqual({ title: "Order" })
    expect(backend.fetch).not.toHaveBeenCalled()
    expect(backend.any).not.toHaveBeenCalled()
  })
})

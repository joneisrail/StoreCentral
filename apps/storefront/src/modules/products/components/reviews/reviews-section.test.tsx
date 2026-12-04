// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"

const listReviews = vi.fn()
vi.mock("@lib/data/reviews", () => ({
  listReviews: (...args: unknown[]) => listReviews(...args),
}))
vi.mock("@lib/data/customer", () => ({ retrieveCustomer: async () => null }))
vi.mock("@lib/data/review-actions", () => ({
  createReview: vi.fn(),
  loadMore: vi.fn(),
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    href,
    children,
  }: {
    href: string
    children: React.ReactNode
  }) => <a href={href}>{children}</a>,
}))

import ProductReviews from "./index"

beforeEach(() => listReviews.mockReset())
afterEach(cleanup)

describe("ProductReviews", () => {
  it("shows the h2 heading and the empty state", async () => {
    listReviews.mockResolvedValue({ reviews: [], count: 0, average: null })
    const ui = await ProductReviews({ productId: "p1" })
    const { container } = render(<>{ui}</>)
    expect(container.querySelector("h2")?.id).toBe("reviews-heading")
    expect(container.textContent).toContain("No reviews yet.")
    expect(container.textContent).toContain("Sign in to write a review")
  })

  it("shows the summary with the rating as text", async () => {
    listReviews.mockResolvedValue({
      reviews: [
        {
          id: "r1",
          rating: 4,
          title: "Lovely",
          comment: "Nice",
          author: "Ann",
          created_at: "2026-01-02T00:00:00Z",
        },
      ],
      count: 1,
      average: 4,
    })
    const ui = await ProductReviews({ productId: "p1" })
    const { container } = render(<>{ui}</>)
    expect(container.textContent).toContain("4 out of 5, 1 review")
    expect(
      container.querySelector("[class*='-mt-4'][class*='mb-8']")
    ).not.toBeNull()
    expect(container.querySelector("h3")?.textContent).toBe("Lovely")
  })
})

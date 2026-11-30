import { isValidElement, type ReactElement } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@lib/data/cart", () => ({ retrieveCart: vi.fn() }))
vi.mock("@lib/data/customer", () => ({ retrieveCustomer: vi.fn() }))
vi.mock("@modules/cart/templates", () => ({ default: () => null }))
vi.mock("next/navigation", () => ({ notFound: vi.fn() }))

import { retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import Cart from "./page"

type Props = { notice?: string | null }

const noticeFor = async (error?: string) => {
  const element = (await Cart({
    searchParams: Promise.resolve(error === undefined ? {} : { error }),
  })) as ReactElement<Props>
  expect(isValidElement(element)).toBe(true)
  return element.props.notice ?? null
}

describe("cart page notice", () => {
  beforeEach(() => {
    vi.mocked(retrieveCart).mockResolvedValue(null)
    vi.mocked(retrieveCustomer).mockResolvedValue(null)
  })

  it("passes the fixed text for payment_failed and order_failed", async () => {
    expect(await noticeFor("payment_failed")).toBe(
      CHECKOUT_ERROR_MESSAGES.authentication_failed
    )
    expect(await noticeFor("order_failed")).toBe(
      CHECKOUT_ERROR_MESSAGES.order_failed
    )
  })

  it("passes nothing for absent or unknown values", async () => {
    expect(await noticeFor()).toBeNull()
    expect(await noticeFor("<b>hacked</b>")).toBeNull()
  })
})

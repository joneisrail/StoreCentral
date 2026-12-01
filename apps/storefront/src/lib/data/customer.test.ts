import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@lib/config", () => ({
  sdk: {
    auth: { login: vi.fn(), register: vi.fn(), logout: vi.fn() },
    store: {
      customer: { retrieve: vi.fn(), create: vi.fn() },
      cart: { transferCart: vi.fn() },
    },
    client: { fetch: vi.fn() },
  },
}))
vi.mock("./cookies", () => ({
  getAuthHeaders: vi.fn(),
  getCacheOptions: vi.fn(),
  getCacheTag: vi.fn().mockResolvedValue("tag"),
  getCartId: vi.fn().mockResolvedValue(undefined),
  getPendingCustomer: vi.fn(),
  removeAuthToken: vi.fn(),
  removeCartId: vi.fn(),
  removePendingCustomer: vi.fn(),
  setAuthToken: vi.fn(),
  setPendingCustomer: vi.fn(),
}))
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }))
vi.mock("next/navigation", () => ({ redirect: vi.fn() }))

import { sdk } from "@lib/config"
import * as cookies from "./cookies"
import { login, signup } from "./customer"

const form = (values: Record<string, string>) => {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

const loginMock = vi.mocked(sdk.auth.login)
const registerMock = vi.mocked(sdk.auth.register)
const retrieveMock = vi.mocked(sdk.store.customer.retrieve)

beforeEach(() => {
  vi.clearAllMocks()
})

describe("login", () => {
  it("returns the fixed invalid-credentials text, not the raw error", async () => {
    loginMock.mockRejectedValueOnce(
      Object.assign(new Error("Invalid email or password secret-123"), {
        status: 401,
        statusText: "Unauthorized",
      })
    )
    const result = await login(
      null,
      form({ email: "a@b.co", password: "wrongpass" })
    )
    expect(result).toEqual({
      state: "error",
      error: "That email and password don't match.",
    })
  })

  it("keeps the verification_required state", async () => {
    loginMock.mockResolvedValueOnce({
      verification_required: true,
      token: "t",
    } as never)
    const result = await login(
      null,
      form({ email: "a@b.co", password: "rightpass" })
    )
    expect(result).toEqual({ state: "verification_required", email: "a@b.co" })
  })

  it("still succeeds for a valid login", async () => {
    loginMock.mockResolvedValueOnce("jwt" as never)
    retrieveMock.mockResolvedValueOnce({} as never)
    expect(
      await login(null, form({ email: "a@b.co", password: "rightpass" }))
    ).toEqual({ state: "success" })
  })
})

describe("login cart transfer failure", () => {
  it("maps a 401 from the cart transfer with the login context (credentials text)", async () => {
    loginMock.mockResolvedValueOnce("jwt" as never)
    retrieveMock.mockResolvedValueOnce({} as never)
    vi.mocked(cookies.getCartId).mockResolvedValueOnce("cart_1")
    vi.mocked(cookies.getAuthHeaders).mockResolvedValueOnce({
      authorization: "Bearer jwt",
    } as never)
    vi.mocked(sdk.store.cart.transferCart).mockRejectedValueOnce(
      Object.assign(new Error("Unauthorized"), { status: 401 })
    )
    expect(
      await login(null, form({ email: "a@b.co", password: "rightpass" }))
    ).toEqual({
      state: "error",
      error: "That email and password don't match.",
    })
  })
})

describe("signup", () => {
  it("returns the fixed email-taken text for an already registered email", async () => {
    registerMock.mockRejectedValueOnce(
      Object.assign(new Error("Email already exists in db 10.0.0.5"), {
        status: 400,
      })
    )
    const result = await signup(
      null,
      form({
        email: "a@b.co",
        password: "rightpass",
        first_name: "A",
        last_name: "B",
        phone: "",
      })
    )
    expect(result).toEqual({
      state: "error",
      error: "An account with this email already exists.",
    })
  })

  it("returns fixed unknown text for an unexpected register failure", async () => {
    registerMock.mockRejectedValueOnce(new Error("boom <script>"))
    const result = await signup(
      null,
      form({ email: "a@b.co", password: "rightpass" })
    )
    expect(result).toEqual({
      state: "error",
      error: "Something went wrong. Please try again.",
    })
  })
})

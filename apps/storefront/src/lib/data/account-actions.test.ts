import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@lib/config", () => ({
  sdk: { auth: { resetPassword: vi.fn(), updateProvider: vi.fn() } },
}))

import { sdk } from "@lib/config"
import {
  requestPasswordResetAction,
  resetPasswordAction,
} from "./account-actions"

const resetPassword = vi.mocked(sdk.auth.resetPassword)
const updateProvider = vi.mocked(sdk.auth.updateProvider)

const SENT = {
  ok: true,
  message: "If an account exists for that email, a reset link is on its way.",
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("requestPasswordResetAction", () => {
  it("answers identically for a known and an unknown email", async () => {
    resetPassword.mockResolvedValueOnce(undefined)
    const known = await requestPasswordResetAction("known@example.com")
    resetPassword.mockRejectedValueOnce(
      Object.assign(new Error("Not found"), { status: 404 })
    )
    const unknown = await requestPasswordResetAction("nobody@example.com")
    expect(known).toEqual(SENT)
    expect(unknown).toEqual(known)
    expect(resetPassword).toHaveBeenCalledWith("customer", "emailpass", {
      identifier: "known@example.com",
    })
  })

  it("answers the same for a 4xx on an unknown email", async () => {
    resetPassword.mockRejectedValueOnce(
      Object.assign(new Error("Unauthorized"), { status: 401 })
    )
    expect(await requestPasswordResetAction("a@b.co")).toEqual(SENT)
  })

  it("returns reset_unavailable on a network failure", async () => {
    resetPassword.mockRejectedValueOnce(new TypeError("fetch failed"))
    expect(await requestPasswordResetAction("a@b.co")).toEqual({
      ok: false,
      code: "reset_unavailable",
      error:
        "Password recovery is not available right now. Please try again later.",
    })
  })

  it("returns reset_unavailable when the backend reports a missing provider or fails", async () => {
    resetPassword.mockRejectedValueOnce(
      Object.assign(new Error("Could not resolve notification provider"), {
        status: 400,
      })
    )
    expect(await requestPasswordResetAction("a@b.co")).toMatchObject({
      ok: false,
      code: "reset_unavailable",
    })
    resetPassword.mockRejectedValueOnce(
      Object.assign(new Error("boom"), { status: 503 })
    )
    expect(await requestPasswordResetAction("a@b.co")).toMatchObject({
      ok: false,
      code: "reset_unavailable",
    })
  })

  it("rejects a malformed email without a request", async () => {
    const result = await requestPasswordResetAction("not-an-email")
    expect(result.ok).toBe(false)
    expect(resetPassword).not.toHaveBeenCalled()
  })
})

describe("resetPasswordAction", () => {
  it("sets the password with the reset token", async () => {
    updateProvider.mockResolvedValueOnce(undefined)
    expect(await resetPasswordAction("tok", "a@b.co", "longenough")).toEqual({
      ok: true,
    })
    expect(updateProvider).toHaveBeenCalledWith(
      "customer",
      "emailpass",
      { email: "a@b.co", password: "longenough" },
      "tok"
    )
  })

  it("returns reset_invalid for an expired token", async () => {
    updateProvider.mockRejectedValueOnce(
      Object.assign(new Error("Invalid token"), { status: 401 })
    )
    expect(await resetPasswordAction("old", "a@b.co", "longenough")).toEqual({
      ok: false,
      code: "reset_invalid",
      error: "This reset link is invalid or has expired. Request a new one.",
    })
  })

  it("rejects a short password before any request", async () => {
    expect(await resetPasswordAction("tok", "a@b.co", "short")).toEqual({
      ok: false,
      code: "weak_password",
      error: "Choose a password of at least 8 characters.",
    })
    expect(updateProvider).not.toHaveBeenCalled()
  })

  it("rejects a missing token or email as reset_invalid without a request", async () => {
    expect(
      await resetPasswordAction("", "a@b.co", "longenough")
    ).toMatchObject({ code: "reset_invalid" })
    expect(await resetPasswordAction("tok", "", "longenough")).toMatchObject({
      code: "reset_invalid",
    })
    expect(updateProvider).not.toHaveBeenCalled()
  })

  it("never throws and never echoes a raw message", async () => {
    updateProvider.mockRejectedValueOnce(new Error("secret-token-123 <b>"))
    const result = await resetPasswordAction("tok", "a@b.co", "longenough")
    expect(JSON.stringify(result)).not.toContain("secret-token-123")
  })
})

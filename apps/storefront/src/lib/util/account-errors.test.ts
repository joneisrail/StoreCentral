import { describe, expect, it } from "vitest"

import { ACCOUNT_ERROR_MESSAGES, mapAccountError } from "./account-errors"

describe("mapAccountError", () => {
  it("maps a 401 invalid email or password to invalid_credentials", () => {
    const error = Object.assign(new Error("Invalid email or password"), {
      status: 401,
      statusText: "Unauthorized",
    })
    expect(mapAccountError(error)).toEqual({
      code: "invalid_credentials",
      message: "That email and password don't match.",
    })
  })

  it("maps already exists to email_taken", () => {
    const error = Object.assign(
      new Error("Identity with email already exists"),
      { status: 401 }
    )
    expect(mapAccountError(error)).toEqual({
      code: "email_taken",
      message: "An account with this email already exists.",
    })
  })

  it("maps a bad or expired reset token to reset_invalid", () => {
    expect(
      mapAccountError({ status: 401, message: "Invalid token" }).code
    ).toBe("reset_invalid")
    expect(mapAccountError(new Error("jwt expired")).message).toBe(
      "This reset link is invalid or has expired. Request a new one."
    )
  })

  it("maps a weak password message to weak_password", () => {
    expect(
      mapAccountError(new Error("Password must be at least 8 characters")).code
    ).toBe("weak_password")
  })

  it("maps network failures to network", () => {
    expect(mapAccountError(new TypeError("fetch failed")).code).toBe("network")
    expect(mapAccountError({ noResponse: true }).code).toBe("network")
  })

  it("never echoes a hostile message", () => {
    const hostile = "<img src=x onerror=alert(1)> secret-token-123 SELECT *"
    for (const input of [
      new Error(hostile),
      { status: 500, message: hostile },
      { response: { status: 400, data: { message: hostile } } },
      hostile,
      null,
      undefined,
    ]) {
      const { code, message } = mapAccountError(input)
      expect(message).toBe(ACCOUNT_ERROR_MESSAGES[code])
      expect(message).not.toContain("secret-token-123")
      expect(message).not.toContain("<img")
    }
    expect(mapAccountError(new Error(hostile)).code).toBe("unknown")
  })
})

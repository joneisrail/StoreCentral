import handler, { config, resetPasswordResetThrottle } from "../password-reset"

const TOKEN = "tok.en+/=secret"
const EMAIL = "jane+x@example.com"
const create = jest.fn()
const info = jest.fn()
const warn = jest.fn()
const logger = { info, warn, error: jest.fn(), debug: jest.fn() }

function container(notification: any = { createNotifications: create }) {
  return {
    resolve: (k: string) => {
      if (k === "logger") return logger
      if (notification && k === "notification") return notification
      throw new Error("not registered")
    },
  } as any
}
const ev = (over: any = {}) =>
  ({ event: { name: "auth.password_reset", data: { entity_id: EMAIL, actor_type: "customer", token: TOKEN, ...over } } }) as any

const OLD = process.env.STOREFRONT_URL
beforeEach(() => {
  create.mockReset().mockResolvedValue({})
  info.mockReset()
  warn.mockReset()
  resetPasswordResetThrottle()
  process.env.STOREFRONT_URL = "https://shop.example.com"
})
afterAll(() => {
  if (OLD === undefined) delete process.env.STOREFRONT_URL
  else process.env.STOREFRONT_URL = OLD
})

describe("password-reset subscriber", () => {
  it("listens to auth.password_reset", () => {
    expect(config.event).toBe("auth.password_reset")
  })

  it("ignores admin users", async () => {
    await handler({ ...ev({ actor_type: "user" }), container: container() })
    expect(create).not.toHaveBeenCalled()
  })

  it("sends once to a customer with an encoded link", async () => {
    await handler({ ...ev(), container: container() })
    expect(create).toHaveBeenCalledTimes(1)
    const arg = create.mock.calls[0][0]
    const link = `https://shop.example.com/us/account/reset-password?token=${encodeURIComponent(TOKEN)}&email=${encodeURIComponent(EMAIL)}`
    expect(arg.to).toBe(EMAIL)
    expect(arg.channel).toBe("email")
    expect(arg.data.text).toContain(link)
    expect(arg.data.html).toContain(link.replace(/&/g, "&amp;"))
    expect(arg.data.text).toMatch(/ignore this email/i)
    expect(arg.data.subject).toBeTruthy()
  })

  it("never logs the token or the address", async () => {
    await handler({ ...ev(), container: container() })
    const logged = JSON.stringify([info.mock.calls, warn.mock.calls])
    expect(logged).not.toContain(TOKEN)
    expect(logged).not.toContain(encodeURIComponent(TOKEN))
    expect(logged).not.toContain("example.com")
  })

  it("does nothing and does not throw when the notification module is absent", async () => {
    await expect(handler({ ...ev(), container: container(null) })).resolves.toBeUndefined()
    expect(create).not.toHaveBeenCalled()
  })

  it("does not throw when sending fails and logs nothing sensitive", async () => {
    create.mockRejectedValue(new Error(`bad ${TOKEN} ${EMAIL}`))
    await expect(handler({ ...ev(), container: container() })).resolves.toBeUndefined()
    expect(JSON.stringify([info.mock.calls, warn.mock.calls])).not.toContain(TOKEN)
  })

  it("does not send and warns when STOREFRONT_URL is missing", async () => {
    process.env.STOREFRONT_URL = "  "
    await handler({ ...ev(), container: container() })
    expect(create).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledTimes(1)
  })

  describe("throttle", () => {
    afterEach(() => jest.restoreAllMocks())

    it("skips a second event for the same address within five minutes, then sends again", async () => {
      let now = 1_000_000
      jest.spyOn(Date, "now").mockImplementation(() => now)
      await handler({ ...ev(), container: container() })
      now += 4 * 60 * 1000
      await handler({ ...ev({ entity_id: EMAIL.toUpperCase() }), container: container() })
      expect(create).toHaveBeenCalledTimes(1)
      expect(JSON.stringify([info.mock.calls, warn.mock.calls])).not.toContain("example.com")
      now += 2 * 60 * 1000
      await handler({ ...ev(), container: container() })
      expect(create).toHaveBeenCalledTimes(2)
    })

    it("does not throttle a different address", async () => {
      jest.spyOn(Date, "now").mockReturnValue(5_000_000)
      await handler({ ...ev(), container: container() })
      await handler({ ...ev({ entity_id: "other@example.com" }), container: container() })
      expect(create).toHaveBeenCalledTimes(2)
    })
  })
})

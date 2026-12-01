import { GET } from "../store/password-recovery/status/route"

const run = async () => {
  const json = jest.fn()
  await GET({} as any, { json } as any)
  return json.mock.calls[0][0]
}

describe("GET /store/password-recovery/status", () => {
  const saved = { ...process.env }
  afterEach(() => {
    process.env = { ...saved }
  })

  it("is available when both Resend settings are set", async () => {
    process.env.RESEND_API_KEY = "re_secret_key"
    process.env.RESEND_FROM_EMAIL = "shop@example.com"
    process.env.STOREFRONT_URL = "https://shop.example.com"
    const body = await run()
    expect(body).toEqual({ available: true })
    expect(JSON.stringify(body)).not.toContain("re_secret_key")
  })

  it("is unavailable when STOREFRONT_URL is not set", async () => {
    process.env.RESEND_API_KEY = "re_x"
    process.env.RESEND_FROM_EMAIL = "shop@example.com"
    delete process.env.STOREFRONT_URL
    expect(await run()).toEqual({ available: false })
  })

  it("is unavailable when the settings are absent or blank", async () => {
    delete process.env.RESEND_API_KEY
    delete process.env.RESEND_FROM_EMAIL
    expect(await run()).toEqual({ available: false })
    process.env.RESEND_API_KEY = "  "
    process.env.RESEND_FROM_EMAIL = "shop@example.com"
    expect(await run()).toEqual({ available: false })
    process.env.RESEND_API_KEY = "re_x"
    process.env.RESEND_FROM_EMAIL = ""
    expect(await run()).toEqual({ available: false })
  })
})

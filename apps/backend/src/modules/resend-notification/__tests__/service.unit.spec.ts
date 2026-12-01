import { ResendNotificationService } from "../service"

const KEY = "re_unit_secret_key"
const BODY = "upstream-secret-body"

function make(fetchImpl: any) {
  const svc: any = new ResendNotificationService({}, { apiKey: KEY, from: "Shop <s@x.com>" })
  svc.fetch_ = fetchImpl
  return svc
}

describe("ResendNotificationService", () => {
  it("has identifier resend", () => {
    expect(ResendNotificationService.identifier).toBe("resend")
  })

  it("posts the exact payload with a bearer header", async () => {
    const f = jest.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ id: "m1" }) })
    const res = await make(f).send({
      to: "a@b.com",
      channel: "email",
      template: "password-reset",
      data: { subject: "S", html: "<p>h</p>", text: "t" },
    })
    expect(res).toEqual({ id: "m1" })
    expect(f).toHaveBeenCalledTimes(1)
    const [url, init] = f.mock.calls[0]
    expect(url).toBe("https://api.resend.com/emails")
    expect(init.method).toBe("POST")
    expect(init.headers.Authorization).toBe(`Bearer ${KEY}`)
    expect(init.headers["Content-Type"]).toBe("application/json")
    expect(JSON.parse(init.body)).toEqual({
      from: "Shop <s@x.com>",
      to: "a@b.com",
      subject: "S",
      html: "<p>h</p>",
      text: "t",
    })
  })

  it.each([400, 401, 500])("throws a fixed message on %s without key or body", async (status) => {
    const f = jest.fn().mockResolvedValue({ ok: false, status, text: async () => BODY, json: async () => ({ m: BODY }) })
    const p = make(f).send({ to: "a@b.com", channel: "email", template: "t", data: { subject: "S", text: "t" } })
    await expect(p).rejects.toThrow("Resend rejected the email")
    await p.catch((e: Error) => {
      expect(e.message).not.toContain(KEY)
      expect(e.message).not.toContain(BODY)
      expect(e.message).not.toContain("a@b.com")
    })
  })

  it("throws a fixed message when the request itself fails", async () => {
    const f = jest.fn().mockRejectedValue(new Error(`boom ${KEY}`))
    await expect(
      make(f).send({ to: "a@b.com", channel: "email", template: "t", data: { subject: "S", text: "t" } })
    ).rejects.toThrow("Resend request failed")
  })

  it("validateOptions requires apiKey and from", () => {
    expect(() => ResendNotificationService.validateOptions({})).toThrow()
    expect(() => ResendNotificationService.validateOptions({ apiKey: "k", from: "f" })).not.toThrow()
  })
})

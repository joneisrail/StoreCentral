import { buildNotificationModule } from "../../config/notification-providers"

const KEY = "re_unit_key"
const FROM = "Shop <shop@example.com>"

describe("buildNotificationModule", () => {
  it.each([
    ["no env", {}],
    ["blank key", { RESEND_API_KEY: "  ", RESEND_FROM_EMAIL: FROM }],
    ["blank from", { RESEND_API_KEY: KEY, RESEND_FROM_EMAIL: " " }],
    ["missing from", { RESEND_API_KEY: KEY }],
    ["missing key", { RESEND_FROM_EMAIL: FROM }],
  ])("returns null for %s", (_l, env) => {
    expect(buildNotificationModule(env)).toBeNull()
  })

  it("registers one resend email provider with trimmed options", () => {
    expect(
      buildNotificationModule({ RESEND_API_KEY: ` ${KEY} `, RESEND_FROM_EMAIL: ` ${FROM} ` })
    ).toEqual({
      resolve: "@medusajs/medusa/notification",
      options: {
        providers: [
          {
            resolve: "./src/modules/resend-notification",
            id: "resend",
            options: { channels: ["email"], apiKey: KEY, from: FROM },
          },
        ],
      },
    })
  })
})

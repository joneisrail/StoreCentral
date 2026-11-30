import { AbstractNotificationProviderService, MedusaError } from "@medusajs/framework/utils"

type Options = { apiKey: string; from: string }

const RESEND_URL = "https://api.resend.com/emails"

/**
 * Sends email through Resend. There is no template engine: the caller puts
 * `subject`, `html` and `text` in the notification `data`. Errors carry fixed
 * messages only, never the API key, the recipient or Resend's response body.
 */
export class ResendNotificationService extends AbstractNotificationProviderService {
  static identifier = "resend"

  protected options_: Options
  // Overridable in tests.
  protected fetch_: typeof fetch = (input, init) => fetch(input, init)

  constructor(_container: Record<string, unknown>, options: Options) {
    super()
    this.options_ = options
  }

  static validateOptions(options: Record<any, any>) {
    if (!options?.apiKey || !options?.from) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Resend notification provider needs apiKey and from options."
      )
    }
  }

  async send(notification: { to: string; data?: Record<string, unknown> | null }) {
    const data = (notification.data ?? {}) as Record<string, unknown>
    const body = JSON.stringify({
      from: this.options_.from,
      to: notification.to,
      subject: data.subject,
      html: data.html,
      text: data.text,
    })

    let res: Awaited<ReturnType<typeof fetch>>
    try {
      res = await this.fetch_(RESEND_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.options_.apiKey}`,
          "Content-Type": "application/json",
        },
        body,
      })
    } catch {
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Resend request failed")
    }

    if (!res.ok) {
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Resend rejected the email")
    }

    let id: string | undefined
    try {
      id = ((await res.json()) as { id?: string })?.id
    } catch {
      id = undefined
    }
    return id ? { id } : {}
  }
}

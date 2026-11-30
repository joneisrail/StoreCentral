import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

type ResetPayload = { entity_id: string; actor_type: string; token: string }

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

// Emails customers a reset link. Best-effort: never throws, and the logs hold
// fixed lines only (no token, no address).
export default async function passwordResetHandler({
  event,
  container,
}: SubscriberArgs<ResetPayload>) {
  const { entity_id, actor_type, token } = event?.data ?? ({} as Partial<ResetPayload>)
  if (actor_type !== "customer" || !entity_id || !token) {
    return
  }

  let logger: { info: (m: string) => void; warn: (m: string) => void } | undefined
  try {
    logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  } catch {
    logger = undefined
  }

  try {
    const base = process.env.STOREFRONT_URL?.trim().replace(/\/+$/, "")
    if (!base) {
      logger?.warn("Password reset email not sent: STOREFRONT_URL is not set")
      return
    }

    let notification: any
    try {
      notification = container.resolve(Modules.NOTIFICATION)
    } catch {
      return
    }

    const link = `${base}/us/account/reset-password?token=${encodeURIComponent(token)}&email=${encodeURIComponent(entity_id)}`
    const subject = "Reset your Fragrance House password"
    const text = [
      "We received a request to reset your Fragrance House password.",
      "",
      `Choose a new password: ${link}`,
      "",
      "This link expires in 15 minutes.",
      "Please ignore this email if you did not ask for a reset.",
    ].join("\n")
    const html =
      `<p>We received a request to reset your Fragrance House password.</p>` +
      `<p><a href="${escapeHtml(link)}">Choose a new password</a></p>` +
      `<p>This link expires in 15 minutes.</p>` +
      `<p>Please ignore this email if you did not ask for a reset.</p>`

    await notification.createNotifications({
      to: entity_id,
      channel: "email",
      template: "password-reset",
      data: { subject, html, text },
    })
    logger?.info("Password reset email sent")
  } catch {
    logger?.warn("Password reset email could not be sent")
  }
}

export const config: SubscriberConfig = {
  event: "auth.password_reset",
}

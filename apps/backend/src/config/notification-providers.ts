import type { InputConfigModules } from "@medusajs/framework/types"

type NotificationEnv = Record<string, string | undefined>

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

/**
 * Notification Module entry that registers the Resend email provider, or null
 * unless both RESEND_API_KEY and RESEND_FROM_EMAIL are non-blank, so the
 * backend boots without it (no email is sent; the subscriber skips quietly).
 */
export function buildNotificationModule(
  env: NotificationEnv
): InputConfigModules[number] | null {
  const apiKey = clean(env.RESEND_API_KEY)
  const from = clean(env.RESEND_FROM_EMAIL)
  if (!apiKey || !from) {
    return null
  }

  return {
    resolve: "@medusajs/medusa/notification",
    options: {
      providers: [
        {
          resolve: "./src/modules/resend-notification",
          id: "resend",
          options: { channels: ["email"], apiKey, from },
        },
      ],
    },
  }
}

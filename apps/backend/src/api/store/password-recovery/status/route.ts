import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { isPasswordRecoveryAvailable } from "../../../../config/notification-providers"

// Reports whether password reset emails can be sent, derived from the same
// config that registers the Resend provider. Never returns keys or env values.
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json({ available: isPasswordRecoveryAvailable(process.env) })
}

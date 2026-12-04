import { Metadata } from "next"

import { getRecoveryAvailabilityAction } from "@lib/data/account-actions"
import ForgotPassword from "@modules/account/components/forgot-password"

export const metadata: Metadata = {
  title: "Forgot your password",
  description: "Request a link to reset your account password.",
  robots: { index: false, follow: false },
}

export default async function ForgotPasswordPage() {
  const available = await getRecoveryAvailabilityAction()

  return (
    <div className="w-full flex justify-center py-4 small:py-8">
      <ForgotPassword available={available} />
    </div>
  )
}

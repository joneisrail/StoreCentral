import { Metadata } from "next"

import ForgotPassword from "@modules/account/components/forgot-password"

export const metadata: Metadata = {
  title: "Forgot your password",
  description: "Request a link to reset your account password.",
  robots: { index: false, follow: false },
}

export default function ForgotPasswordPage() {
  return (
    <div className="w-full flex justify-start px-8 py-8">
      <ForgotPassword />
    </div>
  )
}

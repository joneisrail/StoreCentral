import { Metadata } from "next"

import ResetPassword from "@modules/account/components/reset-password"

export const metadata: Metadata = {
  title: "Choose a new password",
  description: "Choose a new password for your account.",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
}

type SearchParams = Promise<{
  token?: string | string[]
  email?: string | string[]
}>

const first = (value?: string | string[]) =>
  (Array.isArray(value) ? value[0] : value) || undefined

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: SearchParams
}) {
  const params = await searchParams

  return (
    <div className="w-full flex justify-center py-4 small:py-8">
      <ResetPassword token={first(params.token)} email={first(params.email)} />
    </div>
  )
}

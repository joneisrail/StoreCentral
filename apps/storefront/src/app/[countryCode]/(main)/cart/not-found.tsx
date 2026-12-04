import StatusPage from "@modules/common/components/status-page"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "404",
  description: "Page not found",
}

export default function NotFound() {
  return (
    <StatusPage
      title="Page not found"
      message="The cart you tried to access does not exist. Clear your cookies and try again."
    />
  )
}

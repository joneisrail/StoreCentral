import StatusPage from "@modules/common/components/status-page"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "404",
  description: "Page not found",
}

export default async function NotFound() {
  return (
    <StatusPage
      title="Page not found"
      message="The page you are looking for does not exist."
    />
  )
}

import { getStoreName } from "@lib/util/store-name"
import LoginTemplate from "./login-template"

// Rendered by an account page when the auth cookie is missing, before any
// customer data is requested.
export default function SignedOutAccount() {
  return <LoginTemplate storeName={getStoreName()} />
}

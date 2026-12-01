import { getAuthHeaders } from "./cookies"

export type CustomerAuthHeaders = { authorization: string }

/**
 * The gate for everything in the account area. Returns the customer's auth
 * headers, or `null` when the auth cookie is missing. Callers must return (a
 * login view, `{ ok: false }`, ...) on `null` BEFORE making any backend call,
 * so a signed-out request never reaches the store API with or without
 * credentials.
 *
 * This is not a "use server" module on purpose: its exports are plain
 * helpers, not actions.
 */
export async function requireCustomerAuth(): Promise<CustomerAuthHeaders | null> {
  const headers = await getAuthHeaders()
  return "authorization" in headers && headers.authorization
    ? { authorization: headers.authorization }
    : null
}

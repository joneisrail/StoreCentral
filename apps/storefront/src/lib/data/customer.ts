"use server"

import { sdk } from "@lib/config"
import {
  type AccountActionResult,
  type AccountErrorCode,
  ACCOUNT_ERROR_MESSAGES,
  accountErrorStatus,
  mapAccountError,
} from "@lib/util/account-errors"
import { HttpTypes } from "@medusajs/types"
import { FetchError } from "@medusajs/js-sdk"
import { revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import {
  getCacheOptions,
  getCacheTag,
  getCartId,
  getPendingCustomer,
  removeAuthToken,
  removeCartId,
  removePendingCustomer,
  setAuthToken,
  setPendingCustomer,
} from "./cookies"
import { requireCustomerAuth } from "./require-customer"

export type CustomerAuthState =
  | { state: "error"; error: string }
  | { state: "verification_required"; email: string }
  | { state: "success" }
  | null

// Requests a verification email for the given customer. The request must be
// authenticated with a token tied to the auth identity (the token returned by
// register or by a login that requires verification).
async function requestVerificationEmail(email: string, token: string) {
  await sdk.auth.verification.request(
    {
      entity_id: email,
      entity_type: "email",
    },
    {
      authorization: `Bearer ${token}`,
    }
  )
}

export const retrieveCustomer =
  async (): Promise<HttpTypes.StoreCustomer | null> => {
    const headers = await requireCustomerAuth()

    if (!headers) return null

    const next = {
      ...(await getCacheOptions("customers")),
    }

    return await sdk.client
      .fetch<{ customer: HttpTypes.StoreCustomer }>(`/store/customers/me`, {
        method: "GET",
        query: {
          fields: "*orders",
        },
        headers,
        next,
        cache: "force-cache",
      })
      .then(({ customer }) => customer)
      .catch(() => null)
  }

export const updateCustomer = async (
  body: HttpTypes.StoreUpdateCustomer
): Promise<AccountActionResult> => {
  const headers = await requireCustomerAuth()

  // Signed out: no backend call.
  if (!headers) {
    return {
      ok: false,
      code: "session_expired",
      error: ACCOUNT_ERROR_MESSAGES.session_expired,
    }
  }

  try {
    await sdk.store.customer.update(body, {}, headers)
  } catch (error) {
    console.error("Account profile update failed", accountErrorStatus(error) ?? "")
    return {
      ok: false,
      code: "profile_failed",
      error: ACCOUNT_ERROR_MESSAGES.profile_failed,
    }
  }

  const cacheTag = await getCacheTag("customers")
  revalidateTag(cacheTag)

  return { ok: true }
}

export async function signup(
  _currentState: unknown,
  formData: FormData
): Promise<CustomerAuthState> {
  const password = formData.get("password") as string
  const customerForm = {
    email: formData.get("email") as string,
    first_name: formData.get("first_name") as string,
    last_name: formData.get("last_name") as string,
    phone: formData.get("phone") as string,
  }

  try {
    await sdk.auth.register("customer", "emailpass", {
      email: customerForm.email,
      password,
    })
  } catch (error) {
    const fetchError = error as FetchError
    // An existing identity (for example, an admin user with the same email) is
    // expected and handled: the customer can still log in to link a customer
    // record. Any other error is surfaced.
    if (
      fetchError.statusText !== "Unauthorized" ||
      fetchError.message !== "Identity with email already exists"
    ) {
      return { state: "error", error: mapAccountError(error, "signup").message }
    }
  }

  // Persist the extra signup fields. The customer record is created during
  // login, which is deferred until after email verification when the backend
  // requires it.
  await setPendingCustomer(customerForm)

  // Continue by logging in. The login response tells us whether the backend
  // requires email verification — we don't need a storefront-side flag.
  return completeLogin(customerForm.email, password, "signup")
}

export async function login(
  _currentState: unknown,
  formData: FormData
): Promise<CustomerAuthState> {
  const email = formData.get("email") as string
  const password = formData.get("password") as string

  return completeLogin(email, password)
}

// Logs the customer in and reconciles the customer record. The behavior is
// driven entirely by the backend's login response, so it works whether or not
// email verification is enabled.
async function completeLogin(
  email: string,
  password: string,
  context: "login" | "signup" = "login"
): Promise<CustomerAuthState> {
  let result: Awaited<ReturnType<typeof sdk.auth.login>>

  try {
    result = await sdk.auth.login("customer", "emailpass", { email, password })
  } catch (error) {
    return { state: "error", error: mapAccountError(error, context).message }
  }

  // A `location` is returned by third-party auth providers, which this flow
  // doesn't support.
  if (typeof result === "object" && "location" in result) {
    return {
      state: "error",
      error: "This login method isn't supported by the storefront.",
    }
  }

  // The backend requires email verification and the customer hasn't verified
  // yet. Send the verification email and ask them to check their inbox.
  if (
    typeof result === "object" &&
    "verification_required" in result &&
    result.verification_required
  ) {
    try {
      await requestVerificationEmail(email, result.token)
    } catch {
      // Ignore: the customer can resend from the verification page.
    }
    return { state: "verification_required", email }
  }

  if (typeof result !== "string") {
    return {
      state: "error",
      error: "Authentication requires additional steps that aren't supported.",
    }
  }

  let token = result

  // The token may not be tied to a customer record yet — right after
  // registration, or after verifying a brand-new account. Ask the backend:
  // `/store/customers/me` rejects tokens without a registered actor, so a
  // failed retrieve means we still need to create the customer, then log in
  // again to obtain a customer-bound token.
  const customerExists = await sdk.store.customer
    .retrieve({}, { authorization: `Bearer ${token}` })
    .then(() => true)
    .catch(() => false)

  if (!customerExists) {
    const pending = await getPendingCustomer()

    try {
      await sdk.store.customer.create(
        {
          email,
          first_name: pending?.first_name,
          last_name: pending?.last_name,
          phone: pending?.phone,
        },
        {},
        { authorization: `Bearer ${token}` }
      )

      token = (await sdk.auth.login("customer", "emailpass", {
        email,
        password,
      })) as string
    } catch (error) {
      return { state: "error", error: mapAccountError(error, "signup").message }
    }

    await removePendingCustomer()
  }

  await setAuthToken(token)

  const customerCacheTag = await getCacheTag("customers")
  revalidateTag(customerCacheTag)

  try {
    await transferCart()
  } catch (error) {
    return { state: "error", error: mapAccountError(error, "signup").message }
  }

  return { state: "success" }
}

// Confirms a customer's email using the token from the verification link.
//
// The confirm route doesn't require authentication, so this works even when the
// customer opens the link on a different device than the one they signed up on.
export async function confirmEmailVerification(
  token: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await sdk.auth.verification.confirm({ code: token })
    return { success: true }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

export async function signout() {
  await sdk.auth.logout()

  await removeAuthToken()

  const customerCacheTag = await getCacheTag("customers")
  revalidateTag(customerCacheTag)

  await removeCartId()

  const cartCacheTag = await getCacheTag("carts")
  revalidateTag(cartCacheTag)

  redirect("/account")
}

export async function transferCart() {
  const cartId = await getCartId()

  if (!cartId) {
    return
  }

  const headers = await requireCustomerAuth()

  if (!headers) {
    return
  }

  await sdk.store.cart.transferCart(cartId, {}, headers)

  const cartCacheTag = await getCacheTag("carts")
  revalidateTag(cartCacheTag)
}


export type AddressActionState = AccountActionResult & {
  isDefaultBilling?: boolean
  isDefaultShipping?: boolean
  addressId?: string
}

const addressFail = (
  code: AccountErrorCode,
  carry: Record<string, unknown> = {}
): AddressActionState => ({
  ok: false,
  code,
  error: ACCOUNT_ERROR_MESSAGES[code],
  ...carriedFlags(carry),
})

// The form state is replaced by every result, so the flags the next submit
// reads from it are carried over.
const carriedFlags = (state: Record<string, unknown>) => ({
  ...(typeof state.isDefaultBilling === "boolean"
    ? { isDefaultBilling: state.isDefaultBilling }
    : {}),
  ...(typeof state.isDefaultShipping === "boolean"
    ? { isDefaultShipping: state.isDefaultShipping }
    : {}),
  ...(typeof state.addressId === "string"
    ? { addressId: state.addressId }
    : {}),
})

const addressOk = (carry: Record<string, unknown>): AddressActionState => ({
  ok: true,
  ...carriedFlags(carry),
})

// Logs a fixed label and the HTTP status only: messages and bodies can carry
// customer data.
const logAddressFailure = (label: string, error: unknown) => {
  console.error(`Account ${label} failed`, accountErrorStatus(error) ?? "")
}

const readAddress = (formData: FormData) => ({
  first_name: formData.get("first_name") as string,
  last_name: formData.get("last_name") as string,
  company: formData.get("company") as string,
  address_1: formData.get("address_1") as string,
  address_2: formData.get("address_2") as string,
  city: formData.get("city") as string,
  postal_code: formData.get("postal_code") as string,
  province: formData.get("province") as string,
  country_code: formData.get("country_code") as string,
})

export const addCustomerAddress = async (
  currentState: Record<string, unknown>,
  formData: FormData
): Promise<AddressActionState> => {
  const headers = await requireCustomerAuth()

  if (!headers) {
    return addressFail("signed_out", currentState)
  }

  const isDefaultBilling = (currentState.isDefaultBilling as boolean) || false
  const isDefaultShipping = (currentState.isDefaultShipping as boolean) || false

  const address = {
    ...readAddress(formData),
    phone: formData.get("phone") as string,
    is_default_billing: isDefaultBilling,
    is_default_shipping: isDefaultShipping,
  }

  try {
    await sdk.store.customer.createAddress(address, {}, headers)
    const customerCacheTag = await getCacheTag("customers")
    revalidateTag(customerCacheTag)
    return addressOk(currentState)
  } catch (error) {
    logAddressFailure("address create", error)
    return addressFail("address_failed", currentState)
  }
}

export const deleteCustomerAddress = async (
  addressId: string
): Promise<AccountActionResult> => {
  const headers = await requireCustomerAuth()

  if (!headers) {
    return {
      ok: false,
      code: "signed_out",
      error: ACCOUNT_ERROR_MESSAGES.signed_out,
    }
  }

  try {
    await sdk.store.customer.deleteAddress(addressId, headers)
    const customerCacheTag = await getCacheTag("customers")
    revalidateTag(customerCacheTag)
    return { ok: true }
  } catch (error) {
    logAddressFailure("address delete", error)
    return {
      ok: false,
      code: "address_failed",
      error: ACCOUNT_ERROR_MESSAGES.address_failed,
    }
  }
}

export const updateCustomerAddress = async (
  currentState: Record<string, unknown>,
  formData: FormData
): Promise<AddressActionState> => {
  const headers = await requireCustomerAuth()

  if (!headers) {
    return addressFail("signed_out", currentState)
  }

  const addressId =
    (currentState.addressId as string) || (formData.get("addressId") as string)

  if (!addressId) {
    return addressFail("address_failed", currentState)
  }

  const address = readAddress(formData) as HttpTypes.StoreUpdateCustomerAddress

  const phone = formData.get("phone") as string

  if (phone) {
    address.phone = phone
  }

  try {
    await sdk.store.customer.updateAddress(addressId, address, {}, headers)
    const customerCacheTag = await getCacheTag("customers")
    revalidateTag(customerCacheTag)
    return addressOk({ ...currentState, addressId })
  } catch (error) {
    logAddressFailure("address update", error)
    return addressFail("address_failed", { ...currentState, addressId })
  }
}

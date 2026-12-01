"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import {
  ACCOUNT_ERROR_MESSAGES,
} from "@lib/util/account-errors"
import { ORDER_DETAIL_FIELDS, ORDER_LIST_FIELDS } from "@lib/util/order-fields"
import { type OrderTracking, projectTracking } from "@lib/util/tracking"
import { getAuthHeaders, getCacheOptions } from "./cookies"
import { requireCustomerAuth } from "./require-customer"
import { HttpTypes } from "@medusajs/types"

export const retrieveOrder = async (id: string) => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  const next = {
    ...(await getCacheOptions("orders")),
  }

  return sdk.client
    .fetch<HttpTypes.StoreOrderResponse>(`/store/orders/${id}`, {
      method: "GET",
      query: {
        fields: ORDER_DETAIL_FIELDS,
      },
      headers,
      next,
      cache: "force-cache",
    })
    .then(({ order }) => order)
    .catch((err) => medusaError(err))
}

/**
 * Tracking for one of the signed-in customer's orders, from the customer-only
 * tracking route. Only called by the account order page. Never throws: signed
 * out, unknown order or any failure gives an empty list.
 */
export const retrieveOrderTracking = async (
  orderId: string
): Promise<OrderTracking[]> => {
  const headers = await requireCustomerAuth()

  if (!headers || typeof orderId !== "string" || !orderId) {
    return []
  }

  try {
    const raw = await sdk.client.fetch<unknown>(
      `/store/customers/me/orders/${encodeURIComponent(orderId)}/tracking`,
      { method: "GET", headers, cache: "no-store" }
    )
    return projectTracking(raw)
  } catch {
    return []
  }
}

export const listOrders = async (
  limit: number = 10,
  offset: number = 0,
  filters?: Record<string, unknown>
) => {
  const headers = await requireCustomerAuth()

  // Signed out: no backend call, nothing to list.
  if (!headers) {
    return []
  }

  const next = {
    ...(await getCacheOptions("orders")),
  }

  return sdk.client
    .fetch<HttpTypes.StoreOrderListResponse>(`/store/orders`, {
      method: "GET",
      query: {
        limit,
        offset,
        order: "-created_at",
        fields: ORDER_LIST_FIELDS,
        ...filters,
      },
      headers,
      next,
      cache: "force-cache",
    })
    .then(({ orders }) => orders)
    .catch((err) => medusaError(err))
}

export const createTransferRequest = async (
  state: {
    success: boolean
    error: string | null
    order: HttpTypes.StoreOrder | null
  },
  formData: FormData
): Promise<{
  success: boolean
  error: string | null
  order: HttpTypes.StoreOrder | null
}> => {
  const id = formData.get("order_id") as string

  if (!id) {
    return { success: false, error: "Order ID is required", order: null }
  }

  const headers = await requireCustomerAuth()

  if (!headers) {
    return {
      success: false,
      error: ACCOUNT_ERROR_MESSAGES.signed_out,
      order: null,
    }
  }

  return await sdk.store.order
    .requestTransfer(
      id,
      {},
      {
        fields: "id, email",
      },
      headers
    )
    .then(({ order }) => ({ success: true, error: null, order }))
    .catch(() => ({
      success: false,
      error: ACCOUNT_ERROR_MESSAGES.transfer_failed,
      order: null,
    }))
}

export const acceptTransferRequest = async (id: string, token: string) => {
  const headers = await requireCustomerAuth()

  if (!headers) {
    return {
      success: false,
      error: ACCOUNT_ERROR_MESSAGES.signed_out,
      order: null,
    }
  }

  return await sdk.store.order
    .acceptTransfer(id, { token }, {}, headers)
    .then(({ order }) => ({ success: true, error: null, order }))
    .catch(() => ({
      success: false,
      error: ACCOUNT_ERROR_MESSAGES.transfer_action_failed,
      order: null,
    }))
}

export const declineTransferRequest = async (id: string, token: string) => {
  const headers = await requireCustomerAuth()

  if (!headers) {
    return {
      success: false,
      error: ACCOUNT_ERROR_MESSAGES.signed_out,
      order: null,
    }
  }

  return await sdk.store.order
    .declineTransfer(id, { token }, {}, headers)
    .then(({ order }) => ({ success: true, error: null, order }))
    .catch(() => ({
      success: false,
      error: ACCOUNT_ERROR_MESSAGES.transfer_action_failed,
      order: null,
    }))
}

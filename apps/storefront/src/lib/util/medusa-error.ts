type MedusaErrorBody = { message?: string; type?: unknown; code?: unknown }

type MedusaError = {
  // axios-style errors
  response?: {
    data: MedusaErrorBody | string
    status: number
  }
  request?: unknown
  config?: { url: string; baseURL: string }
  // @medusajs/js-sdk FetchError
  status?: number
  statusText?: string
  message?: string
  type?: unknown
  code?: unknown
}

/**
 * Facts `medusaError` keeps on the Error it throws, so callers such as the
 * checkout error mapper can classify a failure without parsing its message.
 */
export type MedusaErrorFacts = {
  status?: number
  medusaType?: string
  medusaCode?: string
  noResponse?: boolean
}

const sentence = (text: string) => {
  const trimmed = text.trim()
  if (!trimmed) {
    return "Something went wrong."
  }
  const capitalized = trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
  return /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`
}

const text = (value: unknown) => (typeof value === "string" ? value : undefined)

const withFacts = (message: string, facts: MedusaErrorFacts) => {
  const defined = Object.fromEntries(
    Object.entries(facts).filter(([, value]) => value !== undefined)
  )
  return Object.assign(new Error(message), defined) as Error & MedusaErrorFacts
}

/**
 * Turns whatever a Medusa call threw into an Error with a readable message.
 * Never returns, and never throws anything but an Error, so callers and error
 * boundaries always have a message to show. The thrown Error also carries the
 * HTTP `status` and the Medusa error `type`/`code` when known (see
 * `MedusaErrorFacts`). Headers and bodies are not logged (they can carry
 * cookies and customer data); only the status and URL are.
 */
export default function medusaError(error: unknown): never {
  const err = (error ?? {}) as MedusaError

  if (err.response) {
    const data = err.response.data
    const body = typeof data === "object" && data !== null ? data : undefined
    const message = body
      ? body.message || "Request failed"
      : String(data ?? "Request failed")

    console.error(
      "Medusa request failed:",
      err.config?.url ?? "(unknown url)",
      err.response.status
    )
    throw withFacts(sentence(message), {
      status: err.response.status,
      medusaType: text(body?.type),
      medusaCode: text(body?.code),
    })
  }

  if (typeof err.status === "number") {
    console.error("Medusa request failed with status", err.status)
    throw withFacts(
      sentence(err.message || err.statusText || "Request failed"),
      {
        status: err.status,
        medusaType: text(err.type),
        medusaCode: text(err.code),
      }
    )
  }

  if (err.request) {
    throw withFacts("No response received from the store backend.", {
      noResponse: true,
    })
  }

  throw new Error(sentence(err.message || "Error setting up the request"))
}

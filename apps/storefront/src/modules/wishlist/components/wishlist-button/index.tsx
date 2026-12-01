"use client"

import { toggleWishlistAction } from "@lib/data/wishlist"
import { addGuest, removeGuest } from "@lib/util/guest-wishlist"
import { WISHLIST_ERROR_TEXT } from "@lib/util/wishlist-text"
import { useToast } from "@modules/common/components/toast"
import clsx from "clsx"
import { useRef, useState } from "react"
import { useWishlistState } from "../wishlist-provider"

type WishlistButtonProps = {
  productId: string
  /** Overrides the provider's signed-in state. */
  signedIn?: boolean
}

// The toast is a convenience; the error text is also rendered in the DOM.
const useOptionalToast = () => {
  try {
    return useToast().toast
  } catch {
    return undefined
  }
}

const WishlistButton = ({
  productId,
  signedIn: signedInProp,
}: WishlistButtonProps) => {
  const state = useWishlistState()
  const toast = useOptionalToast()
  const signedIn = signedInProp ?? state.signedIn
  const [optimistic, setOptimistic] = useState<boolean | null>(null)
  const [failed, setFailed] = useState(false)
  const busy = useRef(false)
  const saved = optimistic ?? state.ids.includes(productId)
  // Until the first list is back the saved state is unknown, so an add could
  // be sent for a product that is already saved.
  const pendingList = signedIn && state.status === "loading"

  const onClick = async (event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    if (busy.current) return
    busy.current = true
    const next = !saved
    setFailed(false)
    setOptimistic(next)

    if (!signedIn) {
      // Guests never reach the server.
      if (next) addGuest(productId)
      else removeGuest(productId)
      state.apply(productId, next)
      setOptimistic(null)
      busy.current = false
      return
    }

    let ids: string[] | null = null
    try {
      const res = await toggleWishlistAction(productId, next)
      ids = res.ok ? res.data.product_ids : null
    } catch {
      ids = null
    }
    if (ids) {
      state.replace(ids)
      toast?.({
        title: next ? "Added to wishlist" : "Removed from wishlist",
        tone: "info",
      })
    } else {
      setFailed(true)
      toast?.({ title: WISHLIST_ERROR_TEXT, tone: "error" })
    }
    setOptimistic(null)
    busy.current = false
  }

  return (
    <>
      <button
        type="button"
        aria-pressed={saved}
        aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
        onClick={onClick}
        disabled={pendingList}
        aria-disabled={pendingList}
        className={clsx(
          "inline-flex h-11 w-11 items-center justify-center rounded-full bg-paper text-charcoal transition-colors motion-reduce:transition-none hover:bg-line disabled:cursor-wait disabled:opacity-60",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
        )}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill={saved ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={saved ? "text-gold-deep" : undefined}
        >
          <path d="M12 20.5s-7.5-4.6-9.2-9.3C1.7 8 3.6 4.8 6.9 4.8c1.9 0 3.5 1 5.1 3 1.6-2 3.2-3 5.1-3 3.3 0 5.2 3.2 4.1 6.4-1.7 4.7-9.2 9.3-9.2 9.3z" />
        </svg>
      </button>
      {failed && (
        <span role="alert" className="sr-only">
          {WISHLIST_ERROR_TEXT}
        </span>
      )}
    </>
  )
}

export default WishlistButton

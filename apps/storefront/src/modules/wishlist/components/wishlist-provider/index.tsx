"use client"

import {
  listWishlistAction,
  mergeGuestWishlistAction,
} from "@lib/data/wishlist"
import {
  clearGuestWishlist,
  readGuestWishlist,
} from "@lib/util/guest-wishlist"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"

/** loading: signed in, first list not back yet. failed: the list call failed. */
type Status = "loading" | "ready" | "failed"

type WishlistState = {
  signedIn: boolean
  ids: readonly string[]
  status: Status
  /** One toggle applied locally (guests). */
  apply: (id: string, on: boolean) => void
  /** Server truth after a successful toggle. */
  replace: (ids: string[]) => void
}

const WishlistContext = createContext<WishlistState>({
  signedIn: false,
  ids: [],
  status: "ready",
  apply: () => {},
  replace: () => {},
})

export const useWishlistState = () => useContext(WishlistContext)

/** Number of saved products; 0 until the wishlist provider has loaded. */
export const useWishlistCount = () => useWishlistState().ids.length

type Held = { key: string; ids: string[]; status: Status }

/**
 * Holds the saved ids for the page. `signedIn` and `customerId` come from the
 * server layout; the id list is fetched once here (never per card) after
 * hydration so the server-rendered card markup is identical for everyone.
 * Ids are held against the identity they were loaded for, so a different
 * customer never sees the previous one's list. A shopper who just signed in
 * has their guest items merged once (one shared in-flight request, so React
 * StrictMode or a remount cannot start a second one); the final ids always
 * come from after the merge, and the guest list is cleared only when the
 * server confirms.
 */
export function WishlistProvider({
  signedIn,
  customerId,
  children,
}: {
  signedIn: boolean
  customerId?: string | null
  children: ReactNode
}) {
  const currentKey = signedIn ? `customer:${customerId ?? ""}` : "guest"
  const [held, setHeld] = useState<Held>({ key: "guest", ids: [], status: "ready" })
  const keyRef = useRef(currentKey)
  const alive = useRef(true)
  const inflight = useRef<{ key: string; promise: Promise<string[] | null> } | null>(
    null
  )
  keyRef.current = currentKey

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    const key = currentKey
    if (key === "guest") {
      inflight.current = null
      setHeld({ key, ids: readGuestWishlist(), status: "ready" })
      return
    }
    if (inflight.current?.key !== key) {
      inflight.current = {
        key,
        promise: (async () => {
          const guest = readGuestWishlist()
          if (guest.length > 0) {
            const merged = await mergeGuestWishlistAction(guest)
            if (merged.ok) {
              clearGuestWishlist()
              return merged.data.product_ids
            }
            // Merge failed: the guest items stay in storage.
          }
          const listed = await listWishlistAction()
          return listed.ok ? listed.data.product_ids : null
        })(),
      }
    }
    void inflight.current.promise.then((result) => {
      if (!alive.current || keyRef.current !== key) return
      setHeld({
        key,
        ids: result ?? [],
        status: result ? "ready" : "failed",
      })
    })
  }, [currentKey])

  // Ids loaded for another identity are never shown.
  const current = held.key === currentKey
  const ids = useMemo(() => (current ? held.ids : []), [current, held.ids])
  const status: Status = current
    ? held.status
    : currentKey === "guest"
      ? "ready"
      : "loading"

  const apply = useCallback(
    (id: string, on: boolean) => {
      setHeld((prev) => {
        const base = prev.key === currentKey ? prev.ids : []
        const without = base.filter((x) => x !== id)
        return {
          key: currentKey,
          ids: on ? [...without, id] : without,
          status: prev.key === currentKey ? prev.status : "ready",
        }
      })
    },
    [currentKey]
  )

  const replace = useCallback(
    (next: string[]) => {
      setHeld({ key: currentKey, ids: next, status: "ready" })
    },
    [currentKey]
  )

  const value = useMemo(
    () => ({ signedIn, ids, status, apply, replace }),
    [signedIn, ids, status, apply, replace]
  )

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  )
}

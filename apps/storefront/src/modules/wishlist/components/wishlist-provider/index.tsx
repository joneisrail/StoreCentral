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

type WishlistState = {
  signedIn: boolean
  ids: readonly string[]
  apply: (id: string, on: boolean) => void
}

const WishlistContext = createContext<WishlistState>({
  signedIn: false,
  ids: [],
  apply: () => {},
})

export const useWishlistState = () => useContext(WishlistContext)

/**
 * Holds the saved ids for the page. `signedIn` comes from the server layout;
 * the id list is fetched once here (never per card) after hydration so the
 * server-rendered card markup is identical for everyone and stays cacheable.
 * A shopper who just signed in has their guest items merged once; the guest
 * list is cleared only when the server confirms.
 */
export function WishlistProvider({
  signedIn,
  children,
}: {
  signedIn: boolean
  children: ReactNode
}) {
  const [ids, setIds] = useState<string[]>([])
  const mergeStarted = useRef(false)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    if (!signedIn) {
      mergeStarted.current = false
      setIds(readGuestWishlist())
      return
    }
    const sync = async () => {
      const guest = readGuestWishlist()
      if (guest.length > 0 && !mergeStarted.current) {
        mergeStarted.current = true
        const merged = await mergeGuestWishlistAction(guest)
        if (merged.ok) {
          clearGuestWishlist()
          if (alive.current) setIds(merged.data.product_ids)
          return
        }
        // Merge failed: the guest items stay in storage for a later sign-in.
      }
      const listed = await listWishlistAction()
      if (listed.ok && alive.current) setIds(listed.data.product_ids)
    }
    void sync()
  }, [signedIn])

  const apply = useCallback((id: string, on: boolean) => {
    setIds((current) => {
      const without = current.filter((x) => x !== id)
      return on ? [...without, id] : without
    })
  }, [])

  const value = useMemo(
    () => ({ signedIn, ids, apply }),
    [signedIn, ids, apply]
  )

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  )
}

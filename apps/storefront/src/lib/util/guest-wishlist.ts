const KEY = "sc.wishlist.v1"
// Earlier builds stored the list here; it is still read and migrated.
const LEGACY_KEY = "sc-wishlist"

export const GUEST_WISHLIST_MAX = 100

const normalise = (data: unknown): string[] => {
  if (!Array.isArray(data)) return []
  const strings = data.filter(
    (id): id is string => typeof id === "string" && id.length > 0
  )
  return Array.from(new Set(strings)).slice(-GUEST_WISHLIST_MAX)
}

const parse = (raw: string | null): string[] => {
  if (!raw) return []
  try {
    return normalise(JSON.parse(raw))
  } catch {
    return []
  }
}

/** Every access is guarded: blocked or full storage yields an empty list. */
export function readGuestWishlist(): string[] {
  try {
    const raw =
      window.localStorage.getItem(KEY) ??
      window.localStorage.getItem(LEGACY_KEY)
    return parse(raw)
  } catch {
    return []
  }
}

function write(ids: string[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(ids))
    window.localStorage.removeItem(LEGACY_KEY)
  } catch {
    // Storage blocked: the caller keeps the list in memory.
  }
}

export function addGuest(id: string): void {
  if (typeof id !== "string" || !id) return
  const current = readGuestWishlist().filter((x) => x !== id)
  write([...current, id].slice(-GUEST_WISHLIST_MAX))
}

export function removeGuest(id: string): void {
  write(readGuestWishlist().filter((x) => x !== id))
}

export function clearGuestWishlist(): void {
  try {
    window.localStorage.removeItem(KEY)
    window.localStorage.removeItem(LEGACY_KEY)
  } catch {
    // Nothing to clear when storage is blocked.
  }
}

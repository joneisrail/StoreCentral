// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  addGuest,
  clearGuestWishlist,
  readGuestWishlist,
  removeGuest,
} from "./guest-wishlist"

beforeEach(() => window.localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe("guest wishlist", () => {
  it("adds, de-duplicates, removes and clears", () => {
    addGuest("a")
    addGuest("b")
    addGuest("a")
    expect(readGuestWishlist()).toEqual(["b", "a"])
    removeGuest("b")
    expect(readGuestWishlist()).toEqual(["a"])
    clearGuestWishlist()
    expect(readGuestWishlist()).toEqual([])
  })

  it("returns an empty list when storage throws on read", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied")
    })
    expect(readGuestWishlist()).toEqual([])
  })

  it("does not throw when storage throws on write or clear", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied")
    })
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("denied")
    })
    expect(() => addGuest("a")).not.toThrow()
    expect(() => removeGuest("a")).not.toThrow()
    expect(() => clearGuestWishlist()).not.toThrow()
  })

  it("ignores corrupt JSON and non-array JSON", () => {
    window.localStorage.setItem("sc.wishlist.v1", "{oops")
    expect(readGuestWishlist()).toEqual([])
    window.localStorage.setItem("sc.wishlist.v1", '{"a":1}')
    expect(readGuestWishlist()).toEqual([])
  })

  it("drops non-strings and duplicates from storage", () => {
    window.localStorage.setItem(
      "sc.wishlist.v1",
      '["a",1,null,"b","a",{"x":1},""]'
    )
    expect(readGuestWishlist()).toEqual(["a", "b"])
  })

  it("caps at 100 keeping the newest", () => {
    const ids = Array.from({ length: 101 }, (_, i) => `id${i}`)
    window.localStorage.setItem("sc.wishlist.v1", JSON.stringify(ids))
    const read = readGuestWishlist()
    expect(read).toHaveLength(100)
    expect(read[0]).toBe("id1")
    addGuest("new")
    const after = readGuestWishlist()
    expect(after).toHaveLength(100)
    expect(after[99]).toBe("new")
  })

  it("migrates the legacy key", () => {
    window.localStorage.setItem("sc-wishlist", '["old"]')
    expect(readGuestWishlist()).toEqual(["old"])
    addGuest("new")
    expect(window.localStorage.getItem("sc-wishlist")).toBeNull()
    expect(readGuestWishlist()).toEqual(["old", "new"])
  })
})

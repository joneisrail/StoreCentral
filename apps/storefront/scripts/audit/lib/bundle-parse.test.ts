import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"
import { largestRoutes, parseBuildTable } from "./bundle-parse.mjs"

const text = fs.readFileSync(path.join(__dirname, "__fixtures__", "build-output.txt"), "utf8")

describe("parseBuildTable", () => {
  const rows = parseBuildTable(text)
  const get = (route: string) => rows.find((r) => r.route === route)

  it("reads size and first-load size for dynamic and static routes", () => {
    expect(get("/[countryCode]/products/[handle]")).toEqual({ route: "/[countryCode]/products/[handle]", sizeKb: 12.6, firstLoadKb: 161 })
    expect(get("/[countryCode]/search")?.firstLoadKb).toBe(244)
    expect(get("/_not-found")?.sizeKb).toBeCloseTo(0.151, 3)
  })

  it("ignores shared-chunk, middleware and legend lines", () => {
    expect(rows.some((r) => /chunks|shared|Middleware|Static|Dynamic/.test(r.route))).toBe(false)
    expect(rows).toHaveLength(29)
  })

  it("converts MB to kB and handles all route markers", () => {
    const t = ["┌ ○ /a   1.5 MB   2 MB", "├ ● /b   10 kB   1.25 MB", "└ ƒ /c   0 B   0 B"].join("\n")
    expect(parseBuildTable(t)).toEqual([
      { route: "/a", sizeKb: 1500, firstLoadKb: 2000 },
      { route: "/b", sizeKb: 10, firstLoadKb: 1250 },
      { route: "/c", sizeKb: 0, firstLoadKb: 0 },
    ])
  })

  it("returns an empty list for text with no route table", () => {
    expect(parseBuildTable("nothing here")).toEqual([])
  })
})

describe("largestRoutes", () => {
  it("returns the n largest by first load, descending", () => {
    const top = largestRoutes(parseBuildTable(text), 3)
    expect(top.map((r) => r.firstLoadKb)).toEqual([244, 244, 244])
    expect(largestRoutes(parseBuildTable(text), 10)).toHaveLength(10)
  })
})

import { parseCsv, toCsv } from "../helpers/fragrance-csv"

describe("parseCsv", () => {
  it("handles BOM, CRLF, blank lines and lowercased headers", () => {
    const rows = parseCsv("﻿ SKU ,Families\r\nA1,Woody\r\n\r\nB2,Oud\r\n")
    expect(rows).toEqual([
      { sku: "A1", families: "Woody" },
      { sku: "B2", families: "Oud" },
    ])
    expect((rows[1] as any).__line).toBe(4)
  })

  it("handles quoted commas, doubled quotes and embedded newlines", () => {
    const rows = parseCsv('sku,title,families\nA1,"Say ""hi"", you","Woody, Oud"\nB2,"two\nlines",Fresh\n')
    expect(rows[0]).toEqual({ sku: "A1", title: 'Say "hi", you', families: "Woody, Oud" })
    expect(rows[1].title).toBe("two\nlines")
  })
})

describe("toCsv", () => {
  it("quotes cells that need it", () => {
    expect(toCsv(["a", "b"], [['x,y', 'q"r']])).toBe('a,b\r\n"x,y","q""r"\r\n')
  })
})

import { htmlToText, parseCsv, planItems } from "../helpers/ai-fragrance"

const HEADER = "sku,title,brand,gender,concentration,size,price,sale_price,stock,description,short_description,gtin,images"
const csv = (...lines: string[]) => [HEADER, ...lines].join("\r\n") + "\r\n"

describe("parseCsv", () => {
  it("reads quoted commas, doubled quotes, line breaks and a BOM", () => {
    const rows = parseCsv("﻿a,b\r\n\"x, y\",\"say \"\"hi\"\"\nthere\"\r\n")
    expect(rows).toEqual([{ a: "x, y", b: 'say "hi"\nthere' }])
  })

  it("ignores blank lines", () => {
    expect(parseCsv("a\r\n1\r\n\r\n")).toEqual([{ a: "1" }])
  })
})

describe("htmlToText", () => {
  it("turns paragraphs and lists into plain text and decodes entities", () => {
    expect(htmlToText("<p><b>Brand:</b> A &amp; B</p>\n<ul>\n<li>One</li>\n<li>Two</li>\n</ul>")).toBe(
      "Brand: A & B\n\n- One\n- Two"
    )
  })

  it("never leaves tags in the text", () => {
    expect(htmlToText("<script>x</script><p>ok</p>")).not.toMatch(/</)
  })
})

describe("planItems", () => {
  const good = "B00GR4CDSU,Eros by Versace,Versace,Men,Eau de Parfum,6.7oz,86.00,65.90,5,<p>Nice</p>,Short,8011003813858,https://cdn.shopify.com/a.jpg|https://cdn.shopify.com/b.jpg"

  it("plans an in-stock row with the lower sale price as the selling price", () => {
    const { items, skipped } = planItems(parseCsv(csv(good)))
    expect(skipped).toEqual([])
    expect(items[0]).toMatchObject({
      sku: "B00GR4CDSU",
      handle: "eros-by-versace-b00gr4cdsu",
      priceDollars: 65.9,
      listPriceDollars: 86,
      stock: 5,
      description: "Nice",
      imageUrls: ["https://cdn.shopify.com/a.jpg", "https://cdn.shopify.com/b.jpg"],
    })
  })

  it("uses the list price when there is no lower sale price", () => {
    const { items } = planItems(parseCsv(csv("S1,T,B,Men,,,50.00,60.00,2,,,,")))
    expect(items[0].priceDollars).toBe(50)
  })

  it("skips rows with no stock, no price, no title or a repeated sku", () => {
    const { items, skipped } = planItems(
      parseCsv(csv("S1,T,B,,,,10,,0,,,,", "S2,T,B,,,,,,3,,,,", "S3,,B,,,,10,,3,,,,", "S4,T,B,,,,10,,3,,,,", "S4,T,B,,,,10,,3,,,,"))
    )
    expect(items.map((i) => i.sku)).toEqual(["S4"])
    expect(skipped.map((s) => s.reason)).toEqual(["no-stock", "no-price", "no-title", "no-sku"])
  })

  it("keeps only https image urls", () => {
    const { items } = planItems(parseCsv(csv("S1,T,B,,,,10,,1,,,,http://x/a.jpg|https://x/b.jpg|javascript:alert(1)")))
    expect(items[0].imageUrls).toEqual(["https://x/b.jpg"])
  })
})

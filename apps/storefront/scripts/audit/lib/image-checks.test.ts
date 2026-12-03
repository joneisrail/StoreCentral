import { describe, expect, it } from "vitest"
import { evaluateImages } from "./image-checks.mjs"

const img = (over: Record<string, unknown> = {}) => ({
  src: "/_next/image?url=a.jpg&w=640&q=75",
  alt: "A bottle",
  width: 400,
  height: 400,
  naturalWidth: 640,
  renderedWidth: 400,
  loading: null,
  complete: true,
  inViewport: false,
  format: "image/webp",
  ...over,
})
const reasons = (r: ReturnType<typeof evaluateImages>) => r.problems.map((p) => p.reason)

describe("evaluateImages", () => {
  it("does not pass vacuously when there are no images", () => {
    expect(evaluateImages([])).toEqual({ checked: 0, problems: [], passed: false })
  })
  it("passes a clean image", () => {
    const r = evaluateImages([img()])
    expect(r).toEqual({ checked: 1, problems: [], passed: true })
  })
  it("flags a missing alt but accepts an empty decorative alt", () => {
    expect(reasons(evaluateImages([img({ alt: null })]))).toEqual(["missing-alt"])
    expect(evaluateImages([img({ alt: "" })]).passed).toBe(true)
  })
  it("flags lazy loading on an in-viewport image only", () => {
    expect(reasons(evaluateImages([img({ loading: "lazy", inViewport: true })]))).toEqual(["lazy-above-fold"])
    expect(evaluateImages([img({ loading: "lazy", inViewport: false })]).passed).toBe(true)
  })
  it("flags oversized only when natural width is more than 2x rendered", () => {
    expect(reasons(evaluateImages([img({ naturalWidth: 2000, renderedWidth: 400 })]))).toEqual(["oversized"])
    expect(evaluateImages([img({ naturalWidth: 2000, renderedWidth: 1000 })]).passed).toBe(true)
  })
  it("flags incomplete or zero-width images as broken, not also oversized", () => {
    expect(reasons(evaluateImages([img({ complete: false })]))).toEqual(["broken"])
    expect(reasons(evaluateImages([img({ naturalWidth: 0 })]))).toEqual(["broken"])
  })
  it("flags missing dimensions", () => {
    expect(reasons(evaluateImages([img({ width: null })]))).toEqual(["no-dimensions"])
    expect(reasons(evaluateImages([img({ height: null })]))).toEqual(["no-dimensions"])
  })
  it("does not flag jpeg served through the optimiser, nor webp/avif", () => {
    expect(evaluateImages([img({ format: "image/jpeg" })]).passed).toBe(true)
    expect(evaluateImages([img({ src: "https://cdn/x.png", format: "image/avif" })]).passed).toBe(true)
  })
  it("flags a non-optimised png/jpg served as neither webp nor avif", () => {
    expect(reasons(evaluateImages([img({ src: "https://cdn/x.png", format: "image/png" })]))).toEqual(["legacy-format"])
    expect(reasons(evaluateImages([img({ src: "http://localhost:9000/static/x.jpg", format: "image/jpeg" })]))).toEqual(["legacy-format"])
  })
  it("does not flag an unknown format", () => {
    expect(evaluateImages([img({ src: "https://cdn/x.png", format: null })]).passed).toBe(true)
  })
  it("fails when any image has a problem", () => {
    const r = evaluateImages([img(), img({ alt: null })])
    expect(r.checked).toBe(2)
    expect(r.passed).toBe(false)
  })
})

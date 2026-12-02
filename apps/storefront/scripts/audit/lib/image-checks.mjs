/**
 * @typedef {{ src: string, alt: string | null, width: number | null, height: number | null, naturalWidth: number,
 *   renderedWidth: number, loading: string | null, complete: boolean, inViewport: boolean, format: string | null }} ImageSample
 * @typedef {"missing-alt" | "no-dimensions" | "lazy-above-fold" | "oversized" | "broken" | "legacy-format"} ImageProblem
 */

/** Optimiser URLs re-encode whatever the source is, so their served type is never a "legacy" finding. */
const isOptimiserUrl = (/** @type {string} */ src) => /\/_next\/image\b/.test(src)

/**
 * Pure. `passed` is false when nothing was checked (no vacuous pass). alt="" (decorative) is allowed;
 * a null alt (attribute absent) is not.
 * @param {ImageSample[]} images
 * @returns {{ checked: number, problems: Array<{ src: string, reason: ImageProblem }>, passed: boolean }}
 */
export function evaluateImages(images) {
  /** @type {Array<{ src: string, reason: ImageProblem }>} */
  const problems = []
  for (const im of images) {
    const add = (/** @type {ImageProblem} */ reason) => problems.push({ src: im.src, reason })
    if (im.alt === null) add("missing-alt")
    if (!im.width || !im.height) add("no-dimensions")
    if (im.loading === "lazy" && im.inViewport) add("lazy-above-fold")
    if (!im.complete || !im.naturalWidth) add("broken")
    else if (im.renderedWidth > 0 && im.naturalWidth > 2 * im.renderedWidth) add("oversized")
    if (
      im.format &&
      !isOptimiserUrl(im.src) &&
      /\.(png|jpe?g)(\?|$)/i.test(im.src) &&
      !/image\/(webp|avif)/.test(im.format)
    ) {
      add("legacy-format")
    }
  }
  return { checked: images.length, problems, passed: images.length > 0 && problems.length === 0 }
}

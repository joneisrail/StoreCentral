// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { act, cleanup, render } from "../../../../test/render"

import ImageGallery from "./index"

afterEach(() => {
  cleanup()
  document
    .querySelectorAll('link[rel="preload"][as="image"]')
    .forEach((link) => link.remove())
})

const all = (id: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`))
const one = (id: string) => {
  const el = all(id)[0]
  if (!el) throw new Error(`missing ${id}`)
  return el
}

const click = (el: Element) =>
  act(() => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }))
  })

const make = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `i${i + 1}`,
    url: `https://x.test/img${i + 1}.jpg`,
  }))

describe("ImageGallery", () => {
  it("renders a placeholder frame and no strip for 0 images", () => {
    const { container } = render(
      <ImageGallery images={[]} title="Oud" />
    )
    expect(container.querySelectorAll("img")).toHaveLength(0)
    expect(all("gallery-thumb")).toHaveLength(0)
    const main = one("gallery-main")
    expect(main.className).toContain("aspect-[4/5]")
    expect(main.querySelector("svg")).not.toBeNull()
  })

  it("renders the main image and no strip for 1 image", () => {
    const { container } = render(
      <ImageGallery images={make(1) as never} title="Khamrah" />
    )
    const imgs = container.querySelectorAll("img")
    expect(imgs).toHaveLength(1)
    expect(imgs[0].getAttribute("alt")).toBe("Khamrah image 1 of 1")
    expect(all("gallery-thumb")).toHaveLength(0)
  })

  it("renders thumbnails and switches the main image on click", () => {
    const { container } = render(
      <ImageGallery images={make(3) as never} title="Khamrah" />
    )
    const thumbs = all("gallery-thumb")
    expect(thumbs).toHaveLength(3)
    thumbs.forEach((t, i) => {
      expect(t.tagName).toBe("BUTTON")
      expect(t.getAttribute("type")).toBe("button")
      expect(t.getAttribute("aria-label")).toBe(`Show image ${i + 1} of 3`)
    })
    expect(thumbs[0].getAttribute("aria-current")).toBe("true")
    expect(thumbs[1].getAttribute("aria-current")).toBeNull()

    const mainImg = () => one("gallery-main").querySelector("img")
    expect(mainImg()?.getAttribute("alt")).toBe("Khamrah image 1 of 3")
    expect(mainImg()?.getAttribute("src")).toContain("img1.jpg")

    click(thumbs[1])

    expect(mainImg()?.getAttribute("alt")).toBe("Khamrah image 2 of 3")
    expect(mainImg()?.getAttribute("src")).toContain("img2.jpg")
    expect(thumbs[0].getAttribute("aria-current")).toBeNull()
    expect(thumbs[1].getAttribute("aria-current")).toBe("true")
    // only the selected image is in the main frame; thumbs keep their order
    expect(one("gallery-main").querySelectorAll("img")).toHaveLength(1)
    const thumbSrcs = Array.from(container.querySelectorAll("button img")).map(
      (i) => i.getAttribute("src")
    )
    expect(thumbSrcs[0]).toContain("img1.jpg")
    expect(thumbSrcs[1]).toContain("img2.jpg")
    expect(thumbSrcs[2]).toContain("img3.jpg")
  })

  it("gives priority only to the first image while it is selected", () => {
    render(
      <ImageGallery
        images={make(3).map((i) => ({ ...i, url: i.url + "?p=1" })) as never}
        title="Oud"
      />
    )
    const main = () => one("gallery-main").querySelector("img")
    expect(main()?.getAttribute("loading")).toBeNull()
    expect(
      document.querySelectorAll('link[rel="preload"][as="image"]')
    ).toHaveLength(1)
    click(all("gallery-thumb")[2])
    expect(main()?.getAttribute("loading")).toBe("lazy")
    expect(main()?.getAttribute("fetchpriority")).toBeNull()
  })

  it("clamps the selection when images shrink", () => {
    const { rerender } = render(
      <ImageGallery images={make(3) as never} title="Oud" />
    )
    click(all("gallery-thumb")[2])
    rerender(<ImageGallery images={make(2) as never} title="Oud" />)
    expect(
      one("gallery-main").querySelector("img")?.getAttribute("alt")
    ).toBe("Oud image 2 of 2")
    expect(all("gallery-thumb")[1].getAttribute("aria-current")).toBe(
      "true"
    )
  })

  it("renders the placeholder in the slot of an image without a url", () => {
    render(
      <ImageGallery
        images={[{ id: "a", url: "/a.jpg" }, { id: "b" }] as never}
        title="Oud"
      />
    )
    const thumbs = all("gallery-thumb")
    expect(thumbs[1].querySelector("img")).toBeNull()
    expect(thumbs[1].querySelector("svg")).not.toBeNull()
    click(thumbs[1])
    const main = one("gallery-main")
    expect(main.querySelector("img")).toBeNull()
    expect(main.querySelector("svg")).not.toBeNull()
  })

  it("shows the placeholder when the selected image fails to load", () => {
    render(
      <ImageGallery images={make(1) as never} title="Oud" />
    )
    const main = one("gallery-main")
    act(() => {
      main.querySelector("img")?.dispatchEvent(new Event("error"))
    })
    expect(main.querySelector("img")).toBeNull()
    expect(main.querySelector("svg")).not.toBeNull()
  })
})

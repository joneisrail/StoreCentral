// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { act, cleanup, render } from "../../../../test/render"

import Hero from "./index"

afterEach(cleanup)

describe("Hero", () => {
  it("renders headline and CTA without image", () => {
    const { container } = render(
      <Hero
        content={{
          headline: "Discover",
          cta: { label: "Shop all", href: "/store" },
        }}
      />
    )
    expect(container.querySelector("h1")?.textContent).toBe("Discover")
    expect(container.querySelector("a")?.getAttribute("href")).toBe("/store")
    expect(container.querySelector("img")).toBeNull()
    expect(container.querySelector('[data-testid="home-hero"]')).not.toBeNull()
  })

  it("hides the image on error but keeps the headline", () => {
    const { container } = render(
      <Hero
        content={{
          headline: "Discover",
          image: { src: "/hero.jpg", alt: "A bottle" },
        }}
      />
    )
    const img = container.querySelector("img") as HTMLImageElement
    expect(img.getAttribute("alt")).toBe("A bottle")
    act(() => {
      img.dispatchEvent(new Event("error"))
    })
    expect(container.querySelector("img")).toBeNull()
    expect(container.querySelector("h1")?.textContent).toBe("Discover")
  })

  it("switches to the no-image palette after an image error", () => {
    const { container } = render(
      <Hero
        content={{
          eyebrow: "New",
          headline: "Discover",
          cta: { label: "Shop", href: "/store" },
          image: { src: "/hero.jpg", alt: "A bottle" },
        }}
      />
    )
    const tone = () =>
      container
        .querySelector('[data-testid="home-hero"]')
        ?.getAttribute("data-tone")
    expect(tone()).toBe("light")
    act(() => {
      container.querySelector("img")!.dispatchEvent(new Event("error"))
    })
    expect(tone()).toBe("dark")
    const wrapper = container.querySelector("h1")!.parentElement!
    const cta = container.querySelector("a")!
    expect(wrapper.classList.contains("text-charcoal")).toBe(true)
    expect(wrapper.classList.contains("text-ivory")).toBe(false)
    expect(cta.classList.contains("bg-charcoal")).toBe(true)
    expect(cta.classList.contains("bg-ivory")).toBe(false)
  })

  it("renders a 200 character headline", () => {
    const headline = "x".repeat(200)
    const { container } = render(<Hero content={{ headline }} />)
    expect(container.querySelector("h1")?.textContent).toBe(headline)
  })

  it("renders the eyebrow, and the secondary CTA only when configured", () => {
    const base = {
      eyebrow: "New season",
      headline: "Discover",
      cta: { label: "Shop", href: "/store" },
    }
    const without = render(<Hero content={base} />)
    expect(without.container.textContent).toContain("New season")
    expect(without.container.querySelectorAll("a")).toHaveLength(1)
    cleanup()
    const { container } = render(
      <Hero
        content={{
          ...base,
          secondaryCta: { label: "Brands", href: "/brands" },
        }}
      />
    )
    const links = container.querySelectorAll("a")
    expect(links).toHaveLength(2)
    expect(links[0].getAttribute("href")).toBe("/store")
    expect(links[1].getAttribute("href")).toBe("/brands")
    expect(links[1].textContent).toBe("Brands")
    expect(links[1].classList.contains("border")).toBe(true)
  })

  it("eyebrow is gold-deep on dark and on-photo on light", () => {
    const { container } = render(
      <Hero
        content={{
          eyebrow: "New",
          headline: "Discover",
          image: { src: "/hero.jpg", alt: "A bottle" },
        }}
      />
    )
    const eyebrow = container.querySelector("span")!
    expect(eyebrow.classList.contains("text-gold-deep")).toBe(true)
    expect(
      eyebrow.classList.contains("group-data-[tone=light]:text-on-photo")
    ).toBe(true)
    expect(
      container
        .querySelector('[data-testid="home-hero"]')
        ?.getAttribute("data-tone")
    ).toBe("light")
    expect(eyebrow.className).not.toMatch(/(^|\s)text-(charcoal|ivory)(\s|$)/)
    act(() => {
      container.querySelector("img")!.dispatchEvent(new Event("error"))
    })
    expect(
      container
        .querySelector('[data-testid="home-hero"]')
        ?.getAttribute("data-tone")
    ).toBe("dark")
  })

  it("renders a plain h1 with a non-important light weight and a short-phone fold", () => {
    const { container } = render(<Hero content={{ headline: "Discover" }} />)
    const h1 = container.querySelector("h1")!
    expect(h1.textContent).toBe("Discover")
    expect(h1.className).toContain("font-light")
    expect(h1.className).not.toContain("!")
    expect(h1.className).toContain("text-4xl")
    expect(h1.className).toContain("xsmall:text-5xl")
    expect(h1.className).toContain("small:text-7xl")
    expect(h1.className).toContain("small:leading-[1.05]")
    const frame = container.querySelector('[data-testid="home-hero"]')!
    expect(frame.className).toContain("100svh")
    expect(frame.className).toContain("var(--bottom-bar-h)")
    expect(frame.className).toContain("small:min-h-[70vh]")
    expect(frame.firstElementChild!.className).toContain("py-12")
    expect(frame.firstElementChild!.className).toContain("small:py-20")
  })
})

describe("Hero banner mode", () => {
  it("shows the image whole with no overlay, a screen-reader headline and the CTA", () => {
    const { container } = render(
      <Hero
        content={{
          headline: "Discover",
          cta: { label: "Shop all", href: "/store" },
          image: { src: "/brand/hero-banner.jpg", alt: "Storefront" },
          banner: true,
        }}
      />
    )
    expect(container.querySelector("h1")?.className).toContain("sr-only")
    expect(container.querySelector("img")?.getAttribute("alt")).toBe(
      "Storefront"
    )
    expect(container.querySelector("a")?.getAttribute("href")).toBe("/store")
    expect(container.querySelector('[aria-hidden="true"]')).toBeNull()
  })
})

describe("Hero banner themes", () => {
  const content = {
    headline: "Discover",
    image: { src: "/dark.jpg", alt: "Dark" },
    imageLight: { src: "/light.jpg", alt: "Light" },
    banner: true,
  }
  it("uses the light artwork in light mode and the dark one in dark mode", () => {
    const light = render(<Hero content={content} mode="light" />)
    expect(light.container.querySelector("img")?.getAttribute("alt")).toBe(
      "Light"
    )
    cleanup()
    const dark = render(<Hero content={content} mode="dark" />)
    expect(dark.container.querySelector("img")?.getAttribute("alt")).toBe(
      "Dark"
    )
  })
  it("frames the dark banner in light mode when there is no light artwork", () => {
    const { container } = render(
      <Hero content={{ ...content, imageLight: undefined }} mode="light" />
    )
    expect(container.querySelector("img")?.getAttribute("alt")).toBe("Dark")
    expect(container.innerHTML).toContain("border-line-strong")
  })
})

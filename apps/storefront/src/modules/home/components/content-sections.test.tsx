// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, render } from "../../../test/render"

import AuthenticityStrip from "./authenticity-strip"
import DiscoverySpotlightSection from "./discovery-spotlight"
import Journal from "./journal"
import Occasions from "./occasions"
import QuizBanner from "./quiz-banner"
import SeoIntro from "./seo-intro"
import VideoReviews from "./video-reviews"
import Hero from "./hero"

afterEach(cleanup)

describe("content-driven homepage sections render nothing without content", () => {
  const empty: [string, () => React.ReactElement][] = [
    ["Occasions", () => <Occasions occasions={[]} />],
    [
      "DiscoverySpotlight",
      () => <DiscoverySpotlightSection spotlight={null} />,
    ],
    ["AuthenticityStrip", () => <AuthenticityStrip items={[]} />],
    ["VideoReviews", () => <VideoReviews videos={[]} />],
    ["Journal", () => <Journal posts={[]} />],
    ["SeoIntro", () => <SeoIntro intro={null} />],
    [
      "SeoIntro (no paragraphs)",
      () => <SeoIntro intro={{ heading: "H", paragraphs: [] }} />,
    ],
  ]
  it.each(empty)("%s", (_name, element) => {
    const { container } = render(element())
    expect(container.innerHTML).toBe("")
  })
})

describe("content-driven homepage sections render their content", () => {
  it("Occasions links each tile and uses an h2 heading", () => {
    const { container } = render(
      <Occasions
        occasions={[
          { id: "a", title: "Date night", href: "/collections/date-night" },
          { id: "b", title: "Office", href: "/collections/office" },
        ]}
      />
    )
    expect(container.querySelector("h2")?.textContent).toBe("Shop by occasion")
    const hrefs = Array.from(container.querySelectorAll("a")).map((a) =>
      a.getAttribute("href")
    )
    expect(hrefs).toEqual(["/collections/date-night", "/collections/office"])
  })

  it("DiscoverySpotlight shows title, text and the CTA link", () => {
    const { container } = render(
      <DiscoverySpotlightSection
        spotlight={{
          title: "Try first",
          text: "Samples",
          href: "/collections/samples",
          ctaLabel: "Shop samples",
        }}
      />
    )
    expect(container.querySelector("h2")?.textContent).toBe("Try first")
    expect(container.querySelector("a")?.getAttribute("href")).toBe(
      "/collections/samples"
    )
  })

  it("AuthenticityStrip lists each claim", () => {
    const { container } = render(
      <AuthenticityStrip items={["Claim one", "Claim two"]} />
    )
    expect(container.querySelectorAll("li")).toHaveLength(2)
  })

  it("VideoReviews does not preload video and labels each clip", () => {
    const { container } = render(
      <VideoReviews
        videos={[
          { id: "v", src: "/v.mp4", poster: "/p.jpg", caption: "Unboxing" },
        ]}
      />
    )
    const video = container.querySelector("video")!
    expect(video.getAttribute("preload")).toBe("none")
    expect(video.getAttribute("aria-label")).toBe("Unboxing")
  })

  it("Journal uses h3 post titles under an h2", () => {
    const { container } = render(
      <Journal
        posts={[
          { id: "p", title: "Guide", excerpt: "Text", href: "/journal/guide" },
        ]}
      />
    )
    expect(container.querySelector("h2")?.textContent).toBe(
      "The fragrance journal"
    )
    expect(container.querySelector("h3")?.textContent).toBe("Guide")
  })

  it("Journal opens external links in a new tab safely", () => {
    const { container } = render(
      <Journal
        posts={[
          {
            id: "x",
            title: "News",
            excerpt: "Text",
            href: "https://example.com/p",
          },
        ]}
      />
    )
    const a = container.querySelector("a")!
    expect(a.getAttribute("target")).toBe("_blank")
    expect(a.getAttribute("rel")).toBe("noopener noreferrer")
  })

  it("SeoIntro renders every paragraph", () => {
    const { container } = render(
      <SeoIntro intro={{ heading: "About", paragraphs: ["One", "Two"] }} />
    )
    expect(container.querySelectorAll("p")).toHaveLength(2)
  })
})

describe("QuizBanner", () => {
  it("links to the fragrance finder", () => {
    const { container } = render(<QuizBanner />)
    expect(container.querySelector("a")?.getAttribute("href")).toBe(
      "/fragrance/finder"
    )
  })
})

describe("Hero banner with two buttons", () => {
  it("renders the primary and secondary CTA", () => {
    const { container } = render(
      <Hero
        content={{
          headline: "Discover",
          cta: { label: "Shop all", href: "/store" },
          secondaryCta: {
            label: "Take the scent quiz",
            href: "/fragrance/finder",
          },
          image: { src: "/brand/hero-banner.jpg", alt: "Storefront" },
          banner: true,
        }}
      />
    )
    const hrefs = Array.from(container.querySelectorAll("a")).map((a) =>
      a.getAttribute("href")
    )
    expect(hrefs).toEqual(["/store", "/fragrance/finder"])
  })
})

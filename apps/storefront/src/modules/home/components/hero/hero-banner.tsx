"use client"

import Image from "next/image"
import { useState } from "react"

import type { HeroContent, Img } from "@lib/content/homepage"
import type { ColorMode } from "@lib/util/color-mode"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

// Banner artwork carries its own text, so it is shown whole (2:1 box, no
// crop, no overlay). The h1 stays in the DOM for screen readers and search.
// Light mode uses `imageLight` when supplied; otherwise the dark banner is
// framed on the ivory surface so it reads as a poster, not a black hole.
const HeroBanner = ({
  headline,
  cta,
  secondaryCta,
  image,
  imageLight,
  mode = "dark",
}: {
  headline: string
  cta?: HeroContent["cta"]
  secondaryCta?: HeroContent["secondaryCta"]
  image: Img
  imageLight?: Img
  mode?: ColorMode
}) => {
  const [failed, setFailed] = useState(false)
  const shown = mode === "light" && imageLight ? imageLight : image
  const framed = mode === "light" && !imageLight

  return (
    <section
      data-testid="home-hero"
      data-tone="dark"
      className="w-full border-b border-line bg-ivory"
    >
      <h1 className="sr-only">{headline}</h1>
      {failed ? null : (
        <div
          className={
            framed ? "mx-auto w-full max-w-[1600px] p-4 small:p-8" : "w-full"
          }
        >
          <div
            className={`relative mx-auto aspect-[2/1] w-full max-w-[2400px] overflow-hidden${
              framed ? " rounded-base border border-line-strong" : ""
            }`}
          >
            <Image
              key={shown.src}
              src={shown.src}
              alt={shown.alt}
              fill
              priority
              sizes="100vw"
              className="object-cover"
              onError={() => setFailed(true)}
            />
          </div>
        </div>
      )}
      {cta || secondaryCta ? (
        <div className="flex flex-wrap items-center justify-center gap-3 px-6 py-6">
          {cta ? (
            <LocalizedClientLink
              href={cta.href}
              className="inline-flex min-h-[44px] items-center justify-center rounded-base bg-charcoal px-8 font-sans font-medium text-ivory transition-colors hover:bg-gold-deep hover:text-paper motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
            >
              {cta.label}
            </LocalizedClientLink>
          ) : null}
          {secondaryCta ? (
            <LocalizedClientLink
              href={secondaryCta.href}
              className="inline-flex min-h-[44px] items-center justify-center rounded-base border border-charcoal px-8 font-sans font-medium text-charcoal transition-colors hover:bg-charcoal hover:text-ivory motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
            >
              {secondaryCta.label}
            </LocalizedClientLink>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}

export default HeroBanner

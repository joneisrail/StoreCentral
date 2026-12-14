import type { HeroContent } from "@lib/content/homepage"
import { Text } from "@modules/common/components/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

import HeroFrame from "./hero-frame"
import type { ColorMode } from "@lib/util/color-mode"

import HeroBanner from "./hero-banner"

const BUTTON_BASE =
  "inline-flex min-h-[44px] items-center justify-center rounded-base px-6 font-sans font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"

const Hero = ({
  content,
  mode,
}: {
  content: HeroContent
  mode?: ColorMode
}) => {
  const {
    eyebrow,
    headline,
    subheadline,
    cta,
    secondaryCta,
    image,
    imageLight,
    banner,
  } = content

  if (banner && image) {
    return (
      <HeroBanner
        headline={headline}
        cta={cta}
        secondaryCta={secondaryCta}
        image={image}
        imageLight={imageLight}
        mode={mode}
      />
    )
  }

  return (
    <HeroFrame image={image}>
      <div className="relative z-10 flex h-full min-h-[inherit] w-full flex-col items-center justify-center gap-5 px-6 py-12 text-center small:py-20 text-charcoal group-data-[tone=light]:text-on-photo">
        {eyebrow ? (
          <Text
            as="span"
            className="text-sm font-medium uppercase tracking-[0.3em] text-gold-deep group-data-[tone=light]:text-on-photo"
          >
            {eyebrow}
          </Text>
        ) : null}
        <h1 className="max-w-4xl break-words font-serif text-4xl font-light leading-[1.05] xsmall:text-5xl small:text-7xl small:leading-[1.05]">
          {headline}
        </h1>
        {subheadline ? (
          <Text className="max-w-xl text-lg">{subheadline}</Text>
        ) : null}
        {cta || secondaryCta ? (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
            {cta ? (
              <LocalizedClientLink
                href={cta.href}
                className={`${BUTTON_BASE} bg-charcoal text-ivory hover:bg-gold-deep hover:text-paper group-data-[tone=light]:bg-on-photo group-data-[tone=light]:text-on-gold group-data-[tone=light]:hover:bg-gold-deep group-data-[tone=light]:hover:text-paper`}
              >
                {cta.label}
              </LocalizedClientLink>
            ) : null}
            {secondaryCta ? (
              <LocalizedClientLink
                href={secondaryCta.href}
                className={`${BUTTON_BASE} border border-charcoal text-charcoal hover:bg-charcoal hover:text-ivory group-data-[tone=light]:border-on-photo group-data-[tone=light]:text-on-photo group-data-[tone=light]:hover:bg-on-photo group-data-[tone=light]:hover:text-on-gold`}
              >
                {secondaryCta.label}
              </LocalizedClientLink>
            ) : null}
          </div>
        ) : null}
      </div>
    </HeroFrame>
  )
}

export default Hero

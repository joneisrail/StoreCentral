import type { DiscoverySpotlight } from "@lib/content/homepage"
import { Text } from "@modules/common/components/ui"
import SafeImage from "@modules/common/components/safe-image"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

import Reveal from "../reveal"

const DiscoverySpotlightSection = ({
  spotlight,
}: {
  spotlight: DiscoverySpotlight | null
}) => {
  if (!spotlight) {
    return null
  }

  return (
    <Reveal>
      <section className="content-container py-12 small:py-24">
        <div className="grid overflow-hidden border border-line bg-paper small:grid-cols-2">
          {spotlight.image ? (
            <div className="relative aspect-[4/3] w-full small:aspect-auto small:min-h-[360px]">
              <SafeImage
                src={spotlight.image.src}
                alt={spotlight.image.alt}
                sizes="(min-width: 768px) 50vw, 100vw"
              />
            </div>
          ) : null}
          <div className="flex flex-col items-start justify-center gap-4 p-8 small:p-12">
            <h2 className="break-words font-serif text-3xl font-light text-charcoal small:text-4xl">
              {spotlight.title}
            </h2>
            <span aria-hidden="true" className="block h-px w-12 bg-gold" />
            <Text className="text-charcoal">{spotlight.text}</Text>
            <LocalizedClientLink
              href={spotlight.href}
              className="inline-flex min-h-[44px] items-center justify-center rounded-soft border border-gold-deep px-6 font-sans text-gold-deep transition-colors hover:bg-gold-deep hover:text-paper motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            >
              {spotlight.ctaLabel}
            </LocalizedClientLink>
          </div>
        </div>
      </section>
    </Reveal>
  )
}

export default DiscoverySpotlightSection

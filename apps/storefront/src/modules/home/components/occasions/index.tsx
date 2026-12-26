import type { LinkTile } from "@lib/content/homepage"
import SafeImage from "@modules/common/components/safe-image"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

import Reveal from "../reveal"
import SectionHeader from "../section-header"

// Swipeable row on phones, grid from the small breakpoint up.
const Occasions = ({
  occasions,
  title = "Shop by occasion",
}: {
  occasions: LinkTile[]
  title?: string
}) => {
  if (!occasions.length) {
    return null
  }

  return (
    <Reveal>
      <section className="content-container py-12 small:py-24">
        <SectionHeader title={title} />
        <ul className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 small:mx-0 small:grid small:grid-cols-3 small:overflow-visible small:px-0 medium:grid-cols-5">
          {occasions.map((occasion) => (
            <li
              key={occasion.id}
              className="w-[70%] shrink-0 snap-start small:w-auto"
            >
              <LocalizedClientLink
                href={occasion.href}
                className="group flex h-full flex-col overflow-hidden border border-line bg-paper transition-colors hover:border-gold-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep"
              >
                {occasion.image ? (
                  <div className="relative aspect-[4/5] w-full overflow-hidden">
                    <SafeImage
                      src={occasion.image.src}
                      alt={occasion.image.alt}
                      sizes="(min-width: 1024px) 20vw, (min-width: 768px) 33vw, 70vw"
                    />
                  </div>
                ) : null}
                <span className="p-4 font-serif text-xl font-light text-charcoal">
                  {occasion.title}
                </span>
              </LocalizedClientLink>
            </li>
          ))}
        </ul>
      </section>
    </Reveal>
  )
}

export default Occasions

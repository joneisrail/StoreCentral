import type { Promo } from "@lib/content/homepage"
import { Text } from "@modules/common/components/ui"
import SafeImage from "@modules/common/components/safe-image"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

import Reveal from "../reveal"

const PromoBanners = ({ promos }: { promos: Promo[] }) => {
  if (!promos.length) {
    return null
  }

  const count = promos.length
  const listClass =
    count === 1
      ? "grid grid-cols-1 gap-6 small:mx-auto small:max-w-3xl"
      : count === 3
      ? "grid grid-cols-1 gap-6 small:grid-cols-3"
      : "grid grid-cols-1 gap-6 small:grid-cols-2 small:[&>li:last-child:nth-child(odd)]:col-span-2"
  const sizes =
    count === 1
      ? "(min-width: 1024px) 768px, 100vw"
      : count === 3
      ? "(min-width: 1440px) 448px, (min-width: 1024px) 33vw, 100vw"
      : "(min-width: 1440px) 684px, (min-width: 1024px) 50vw, 100vw"

  return (
    <Reveal>
      <section className="content-container py-12 small:py-24">
        <ul className={listClass}>
          {promos.map((promo) => (
            <li
              key={promo.id}
              className="flex min-w-0 flex-col overflow-hidden border border-line bg-paper"
            >
              {promo.image ? (
                <div className="relative aspect-[16/9] w-full overflow-hidden">
                  <SafeImage
                    src={promo.image.src}
                    alt={promo.image.alt}
                    sizes={sizes}
                  />
                </div>
              ) : null}
              <div className="flex flex-col items-start gap-3 p-6">
                <h2 className="break-words font-serif text-2xl font-light text-charcoal small:text-3xl">
                  {promo.title}
                </h2>
                <span aria-hidden="true" className="block h-px w-12 bg-gold" />
                {promo.text ? (
                  <Text className="text-charcoal">{promo.text}</Text>
                ) : null}
                <LocalizedClientLink
                  href={promo.href}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-soft border border-gold-deep px-6 font-sans text-gold-deep transition-colors hover:bg-gold-deep hover:text-paper motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
                >
                  {promo.ctaLabel}
                </LocalizedClientLink>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </Reveal>
  )
}

export default PromoBanners

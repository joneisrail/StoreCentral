import { Text } from "@modules/common/components/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

import Reveal from "../reveal"

// Links to the fragrance finder. The parent only renders it when the catalogue
// has fragrance-family data, so the finder never opens onto an empty result.
const QuizBanner = () => (
  <Reveal>
    <section className="content-container py-12 small:py-24">
      <div className="flex flex-col items-start gap-4 border border-line bg-paper p-8 small:flex-row small:items-center small:justify-between small:p-12">
        <div className="flex max-w-2xl flex-col gap-3">
          <h2 className="break-words font-serif text-3xl font-light text-charcoal small:text-4xl">
            Find your signature scent
          </h2>
          <span aria-hidden="true" className="block h-px w-12 bg-gold" />
          <Text className="text-charcoal">
            Pick the fragrance families you love and who it is for, and see the
            matching perfumes.
          </Text>
        </div>
        <LocalizedClientLink
          href="/fragrance/finder"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-soft bg-charcoal px-8 font-sans font-medium text-ivory transition-colors hover:bg-gold-deep hover:text-paper motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
        >
          Take the scent quiz
        </LocalizedClientLink>
      </div>
    </section>
  </Reveal>
)

export default QuizBanner

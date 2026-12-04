import { ReactNode } from "react"

import LocalizedClientLink from "@modules/common/components/localized-client-link"

type SectionHeaderProps = {
  title: string
  eyebrow?: string
  href?: string
  linkLabel?: string
  as?: "h1" | "h2" | "h3"
  /** Id placed on the heading, for aria-labelledby. */
  id?: string
}

const SectionHeader = ({
  title,
  eyebrow,
  href,
  linkLabel = "View all",
  as: Tag = "h2",
  id,
}: SectionHeaderProps): ReactNode => (
  <div className="mb-8 flex items-end justify-between gap-4">
    <div className="min-w-0">
      {eyebrow ? (
        <p className="mb-2 font-sans text-xs uppercase tracking-[0.2em] text-gold-deep">
          {eyebrow}
        </p>
      ) : null}
      <Tag
        id={id}
        className="break-words font-serif text-3xl font-light text-charcoal small:text-4xl"
      >
        {title}
      </Tag>
      <span
        aria-hidden="true"
        data-testid="section-hairline"
        className="mt-4 block h-px w-12 bg-gold"
      />
    </div>
    {href ? (
      <LocalizedClientLink
        href={href}
        className="inline-flex min-h-[44px] shrink-0 items-center rounded-soft font-sans text-charcoal underline underline-offset-4 hover:text-gold-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
      >
        {linkLabel}
      </LocalizedClientLink>
    ) : null}
  </div>
)

export default SectionHeader

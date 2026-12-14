import type { SeoIntro as SeoIntroContent } from "@lib/content/homepage"

const SeoIntro = ({ intro }: { intro: SeoIntroContent | null }) => {
  if (!intro || !intro.paragraphs.length) {
    return null
  }

  return (
    <section className="content-container py-12 small:py-24">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <h2 className="break-words font-serif text-3xl font-light text-charcoal">
          {intro.heading}
        </h2>
        {intro.paragraphs.map((paragraph) => (
          <p key={paragraph} className="font-sans text-warm-grey">
            {paragraph}
          </p>
        ))}
      </div>
    </section>
  )
}

export default SeoIntro

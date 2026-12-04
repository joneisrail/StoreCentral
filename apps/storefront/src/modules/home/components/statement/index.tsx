type StatementProps = {
  statement: { text: string; attribution?: string } | null
}

const Statement = ({ statement }: StatementProps) => {
  if (!statement || !statement.text.trim()) {
    return null
  }

  return (
    <section className="content-container py-12 small:py-24">
      <figure className="mx-auto max-w-3xl border-y border-line py-12 text-center small:py-16">
        <blockquote className="break-words font-serif text-2xl font-light italic text-charcoal small:text-4xl">
          {statement.text}
        </blockquote>
        {statement.attribution?.trim() ? (
          <figcaption className="mt-6 font-sans text-xs uppercase tracking-[0.2em] text-gold-deep">
            {statement.attribution}
          </figcaption>
        ) : null}
      </figure>
    </section>
  )
}

export default Statement

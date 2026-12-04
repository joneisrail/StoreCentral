import type { TrustItem } from "@lib/content/product-page"

const TrustStrip = ({ items }: { items: TrustItem[] }) => {
  if (items.length === 0) {
    return null
  }

  return (
    <section
      aria-label="Why shop with us"
      data-testid="trust-strip"
      className="mt-12 border-y border-line py-6 small:mt-16"
    >
      <ul className="grid grid-cols-1 gap-6 xsmall:grid-cols-2 small:grid-cols-4">
        {items.map((item, index) => (
          <li key={`${index}-${item.title}`} data-testid="trust-item">
            <p className="font-serif text-lg text-charcoal">{item.title}</p>
            {item.text && (
              <p className="mt-1 text-sm text-warm-grey">{item.text}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default TrustStrip

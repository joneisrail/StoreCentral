import LocalizedClientLink from "@modules/common/components/localized-client-link"

const EmptyCartMessage = () => {
  return (
    <div
      className="mx-auto flex max-w-[32rem] flex-col items-center py-24 text-center small:py-32"
      data-testid="empty-cart-message"
    >
      <h1 className="font-serif text-4xl font-light text-charcoal">Cart</h1>
      <p className="mt-4 mb-8 font-serif text-xl font-light text-warm-grey">
        Your cart is empty. Let&apos;s change that: browse the collection and
        find something you love.
      </p>
      <LocalizedClientLink
        href="/store"
        className="inline-flex min-h-[44px] items-center rounded-soft text-charcoal underline underline-offset-4 hover:text-gold-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
      >
        Continue shopping
      </LocalizedClientLink>
    </div>
  )
}

export default EmptyCartMessage

const AuthenticityStrip = ({ items }: { items: string[] }) => {
  if (!items.length) {
    return null
  }

  return (
    <section
      aria-label="Our guarantee"
      className="border-y border-line bg-paper"
    >
      <ul className="content-container grid grid-cols-2 gap-x-6 gap-y-4 py-6 text-center small:flex small:flex-wrap small:items-center small:justify-between small:py-8">
        {items.map((item) => (
          <li
            key={item}
            className="font-sans text-xs font-medium uppercase tracking-[0.2em] text-charcoal"
          >
            {item}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default AuthenticityStrip

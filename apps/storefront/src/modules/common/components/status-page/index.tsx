import type { ReactNode } from "react"

import LocalizedClientLink from "@modules/common/components/localized-client-link"

const LINK_BASE =
  "inline-flex min-h-[44px] items-center justify-center rounded-soft px-4 font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"

/** Link styled like a primary Button. */
export const PRIMARY_LINK = `${LINK_BASE} bg-charcoal text-ivory hover:bg-gold-deep hover:text-paper`

/** Link styled like a secondary Button. */
export const SECONDARY_LINK = `${LINK_BASE} border border-line-strong bg-paper text-charcoal hover:bg-ivory`

type StatusPageProps = {
  title: string
  message: string
  /** Replaces the default Shop and Home links. */
  children?: ReactNode
  role?: "alert"
}

/**
 * The shared body of the 404 and error pages: a centred serif heading, one
 * neutral line and the actions. Without children it offers Shop and Home.
 */
const StatusPage = ({ title, message, children, role }: StatusPageProps) => (
  <div
    role={role}
    className="flex min-h-[calc(100vh-72px)] flex-col items-center justify-center gap-4 px-6 py-16 text-center"
  >
    <h1 className="font-serif text-3xl font-light text-charcoal small:text-4xl">
      {title}
    </h1>
    <span aria-hidden="true" className="block h-px w-12 bg-gold" />
    <p className="max-w-md text-warm-grey">{message}</p>
    <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
      {children ?? (
        <>
          <LocalizedClientLink href="/store" className={PRIMARY_LINK}>
            Shop
          </LocalizedClientLink>
          <LocalizedClientLink href="/" className={SECONDARY_LINK}>
            Home
          </LocalizedClientLink>
        </>
      )}
    </div>
  </div>
)

export default StatusPage

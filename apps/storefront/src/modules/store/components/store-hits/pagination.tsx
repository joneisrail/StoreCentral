"use client"

import { usePagination } from "react-instantsearch"

import { clx } from "@modules/common/components/ui"

const SearchPagination = () => {
  const { pages, currentRefinement, nbPages, refine } = usePagination({
    padding: 2,
  })

  if (nbPages <= 1) {
    return null
  }

  const renderPage = (page: number) => {
    const current = page === currentRefinement

    return (
      <button
        key={page}
        type="button"
        aria-label={`Page ${page + 1}`}
        aria-current={current ? "page" : undefined}
        disabled={current}
        onClick={() => refine(page)}
        className={clx(
          "inline-flex h-11 min-w-[44px] items-center justify-center rounded-soft border px-2 text-base",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory",
          current
            ? "border-charcoal bg-charcoal text-paper"
            : "border-line-strong bg-paper text-charcoal hover:bg-ivory"
        )}
      >
        {page + 1}
      </button>
    )
  }

  const renderEllipsis = (key: string) => (
    <span
      key={key}
      aria-hidden="true"
      className="inline-flex h-11 cursor-default items-center px-1 text-warm-grey"
    >
      ...
    </span>
  )

  const lastPage = nbPages - 1

  return (
    <nav
      aria-label="Pagination"
      className="mt-12 flex w-full justify-center"
    >
      <div
        className="flex flex-wrap items-center justify-center gap-1"
        data-testid="product-pagination"
      >
        {!pages.includes(0) && renderPage(0)}
        {!pages.includes(0) && !pages.includes(1) && renderEllipsis("start")}
        {pages.map(renderPage)}
        {!pages.includes(lastPage) &&
          !pages.includes(lastPage - 1) &&
          renderEllipsis("end")}
        {!pages.includes(lastPage) && renderPage(lastPage)}
      </div>
    </nav>
  )
}

export default SearchPagination

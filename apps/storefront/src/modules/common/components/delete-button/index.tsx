"use client"

import { removeLineAction } from "@lib/data/checkout-actions"
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import { clx } from "@modules/common/components/ui"
import Spinner from "@modules/common/icons/spinner"
import Trash from "@modules/common/icons/trash"
import { useState } from "react"

const DeleteButton = ({
  id,
  children,
  className,
  "data-testid": dataTestId,
}: {
  id: string
  children?: React.ReactNode
  className?: string
  "data-testid"?: string
}) => {
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleDelete = async () => {
    if (isDeleting) {
      return
    }
    setError(null)
    setIsDeleting(true)
    try {
      const result = await removeLineAction(id)
      if (!result.ok) {
        setError(result.error)
        setIsDeleting(false)
      }
      // On success the revalidated cart drops this line, unmounting it.
    } catch {
      setError(CHECKOUT_ERROR_MESSAGES.unknown)
      setIsDeleting(false)
    }
  }

  return (
    <div
      className={clx("flex flex-col text-small-regular", className)}
      data-testid={dataTestId}
    >
      <button
        type="button"
        className="flex gap-x-1 items-center min-h-[44px] min-w-[44px] text-warm-grey hover:text-gold-deep cursor-pointer disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2"
        onClick={handleDelete}
        disabled={isDeleting}
        aria-label={children ? undefined : "Remove item"}
      >
        {isDeleting ? <Spinner /> : <Trash />}
        {children && <span>{children}</span>}
      </button>
      {error && (
        <span role="alert" className="text-rose-700 text-small-regular">
          {error}
        </span>
      )}
    </div>
  )
}

export default DeleteButton

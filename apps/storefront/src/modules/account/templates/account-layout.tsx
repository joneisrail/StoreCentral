import React from "react"

import { getSitePageHref } from "@lib/content/site-pages"
import UnderlineLink from "@modules/common/components/interactive-link"

import AccountNav from "../components/account-nav"
import { HttpTypes } from "@medusajs/types"

interface AccountLayoutProps {
  customer: HttpTypes.StoreCustomer | null
  children: React.ReactNode
}

const AccountLayout: React.FC<AccountLayoutProps> = ({
  customer,
  children,
}) => {
  const customerServiceHref = getSitePageHref("customerService")

  return (
    <div className="flex-1 small:py-12" data-testid="account-page">
      <div className="flex-1 content-container h-full max-w-5xl mx-auto flex flex-col min-w-0">
        <div
          className={`grid grid-cols-1 gap-y-8 py-12${
            customer ? " small:grid-cols-[240px_minmax(0,1fr)] small:gap-x-12" : ""
          }`}
        >
          {customer && (
            <div>
              <AccountNav customer={customer} />
            </div>
          )}
          <div className="flex-1 min-w-0 break-words">{children}</div>
        </div>
        {customerServiceHref && (
          <div className="flex flex-col small:flex-row items-end justify-between small:border-t border-line py-12 gap-8">
            <div>
              <h2 className="font-serif font-light text-2xl text-charcoal mb-4">Got questions?</h2>
              <span className="txt-medium text-warm-grey">
                You can find frequently asked questions and answers on our
                customer service page.
              </span>
            </div>
            <div>
              <UnderlineLink href={customerServiceHref} prefetch={false}>
                Customer Service
              </UnderlineLink>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default AccountLayout

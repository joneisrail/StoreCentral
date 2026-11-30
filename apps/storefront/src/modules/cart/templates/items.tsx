import repeat from "@lib/util/repeat"
import { HttpTypes } from "@medusajs/types"
import { Heading, Table } from "@modules/common/components/ui"

import Item from "@modules/cart/components/item"
import SkeletonLineItem from "@modules/skeletons/components/skeleton-line-item"

type ItemsTemplateProps = {
  cart?: HttpTypes.StoreCart
}

const ItemsTemplate = ({ cart }: ItemsTemplateProps) => {
  const items = cart?.items
  return (
    <div>
      <div className="pb-3 flex items-center">
        <Heading className="text-[2rem] leading-[2.75rem] text-charcoal">Cart</Heading>
      </div>
      {/* Below `small` the table has a fixed layout: these header widths set
          the thumbnail, quantity and total columns, the title takes the rest
          and wraps, and the Price column is hidden, so the cart fits 390px. */}
      <Table className="table-fixed small:table-auto" data-testid="cart-items-table">
        <Table.Header className="border-t-0">
          <Table.Row className="text-warm-grey txt-medium-plus">
            <Table.HeaderCell className="!pl-0 pr-2 small:pr-4 w-12 small:w-auto">
              Item
            </Table.HeaderCell>
            <Table.HeaderCell className="px-2 small:px-4"></Table.HeaderCell>
            <Table.HeaderCell className="px-1 small:px-4 w-[100px] small:w-auto">
              Quantity
            </Table.HeaderCell>
            <Table.HeaderCell
              className="hidden small:table-cell"
              data-testid="cart-price-header"
            >
              Price
            </Table.HeaderCell>
            <Table.HeaderCell className="!pr-0 pl-2 small:pl-4 text-right w-20 small:w-auto">
              Total
            </Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {items
            ? [...items]
                .sort((a, b) => {
                  return (a.created_at ?? "") > (b.created_at ?? "") ? -1 : 1
                })
                .map((item) => {
                  return (
                    <Item
                      key={item.id}
                      item={item}
                      currencyCode={cart?.currency_code}
                    />
                  )
                })
            : repeat(5).map((i) => {
                return <SkeletonLineItem key={i} />
              })}
        </Table.Body>
      </Table>
    </div>
  )
}

export default ItemsTemplate

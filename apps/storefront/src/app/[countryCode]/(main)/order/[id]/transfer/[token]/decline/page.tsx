import { declineTransferRequest } from "@lib/data/orders"
import { Text } from "@modules/common/components/ui"
import TransferImage from "@modules/order/components/transfer-image"

export default async function TransferPage({
  params,
}: {
  params: { id: string; token: string }
}) {
  const { id, token } = params

  const { success, error } = await declineTransferRequest(id, token)

  return (
    <div className="flex flex-col gap-y-4 items-start w-full max-w-md mx-auto mt-10 mb-20 px-4 min-w-0">
      <TransferImage />
      <div className="flex flex-col gap-y-6">
        {success && (
          <>
            <h1 className="font-serif font-light text-3xl text-charcoal">Order transfer declined!</h1>
            <Text className="text-warm-grey">
              Transfer of order {id} has been successfully declined.
            </Text>
          </>
        )}
        {!success && (
          <>
            <h1 className="font-serif font-light text-3xl text-charcoal">Transfer not completed</h1>
            <Text className="text-warm-grey">
              There was an error declining the transfer. Please try again.
            </Text>
            {error && (
              <Text className="text-error">Error message: {error}</Text>
            )}
          </>
        )}
      </div>
    </div>
  )
}

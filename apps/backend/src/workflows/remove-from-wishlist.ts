import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import {
  removeFromWishlistStep,
  type RemoveFromWishlistInput,
} from "./steps/wishlist-steps"

const removeFromWishlistWorkflow = createWorkflow(
  "remove-from-wishlist",
  function (input: RemoveFromWishlistInput) {
    return new WorkflowResponse(removeFromWishlistStep(input))
  }
)

export default removeFromWishlistWorkflow

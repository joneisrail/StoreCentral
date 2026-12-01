import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { addToWishlistStep, type AddToWishlistInput } from "./steps/wishlist-steps"

const addToWishlistWorkflow = createWorkflow(
  "add-to-wishlist",
  function (input: AddToWishlistInput) {
    return new WorkflowResponse(addToWishlistStep(input))
  }
)

export default addToWishlistWorkflow

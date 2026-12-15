import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { deleteProductCategoriesWorkflow } from "@medusajs/medusa/core-flows"
import type { ExecArgs } from "@medusajs/framework/types"

const DEMO_HANDLES = ["shirts", "sweatshirts", "pants", "merch"]

export default async function removeDemoCategories({ container }: ExecArgs) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: categories } = await query.graph({
    entity: "product_category",
    fields: ["id", "name", "handle"],
    filters: { handle: DEMO_HANDLES },
  })

  if (!categories.length) {
    console.log("No demo categories found.")
    return
  }

  await deleteProductCategoriesWorkflow(container).run({
    input: categories.map((c) => c.id),
  })

  console.log(
    `Deleted ${categories.length} demo categor${categories.length === 1 ? "y" : "ies"}: ${categories
      .map((c) => c.name)
      .join(", ")}`
  )
}

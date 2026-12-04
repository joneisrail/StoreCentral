import type { TileCategory } from "@lib/data/homepage"

import Reveal from "../reveal"
import SectionHeader from "../section-header"
import Tile from "./tile"

const CategoryGrid = ({ categories }: { categories: TileCategory[] }) => {
  if (!categories.length) {
    return null
  }

  return (
    <Reveal>
      <section className="content-container py-12 small:py-24">
        <SectionHeader title="Shop by category" />
        <ul className="grid grid-cols-2 gap-4 small:grid-cols-3 lg:grid-cols-4">
          {categories.map((category) => (
            <li key={category.id} className="min-w-0">
              <Tile tile={category} />
            </li>
          ))}
        </ul>
      </section>
    </Reveal>
  )
}

export default CategoryGrid

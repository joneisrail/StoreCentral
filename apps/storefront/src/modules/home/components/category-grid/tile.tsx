import type { TileCategory } from "@lib/data/homepage"
import SafeImage from "@modules/common/components/safe-image"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const Tile = ({ tile }: { tile: TileCategory }) => (
  <LocalizedClientLink
    href={`/categories/${tile.handle}`}
    className="group block min-w-0 overflow-hidden rounded-soft border border-line bg-paper transition-colors hover:border-line-strong motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
  >
    {tile.imageUrl ? (
      <div className="relative aspect-[4/3] w-full overflow-hidden">
        <SafeImage
          src={tile.imageUrl}
          alt=""
          className="object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.03]"
          sizes="(min-width: 1440px) 336px, (min-width: 1024px) 25vw, 50vw"
        />
      </div>
    ) : null}
    <span className="flex min-h-[44px] min-w-0 items-center justify-center break-words px-4 py-4 text-center font-serif text-lg text-charcoal">
      {tile.name}
    </span>
  </LocalizedClientLink>
)

export default Tile

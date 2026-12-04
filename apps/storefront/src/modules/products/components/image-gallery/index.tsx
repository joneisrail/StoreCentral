"use client"

import { HttpTypes } from "@medusajs/types"
import { useState } from "react"

import SafeImage from "@modules/common/components/safe-image"
import PlaceholderImage from "@modules/common/icons/placeholder-image"

type ImageGalleryProps = {
  images: HttpTypes.StoreProductImage[]
  title: string
}

const Placeholder = ({ size }: { size: number }) => (
  <div className="absolute inset-0 flex h-full w-full items-center justify-center">
    <span className="text-warm-grey">
      <PlaceholderImage size={size} />
    </span>
  </div>
)

const ImageGallery = ({ images, title }: ImageGalleryProps) => {
  const [selected, setSelected] = useState(0)
  const total = images.length
  const index = Math.min(selected, Math.max(total - 1, 0))
  const current = total > 0 ? images[index] : undefined

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-xl flex-col gap-4 small:max-w-none">
      <div
        data-testid="gallery-main"
        className="relative aspect-[4/5] w-full overflow-hidden rounded-soft border border-line bg-paper"
      >
        {current?.url ? (
          <SafeImage
            src={current.url}
            priority={index === 0}
            className="object-cover"
            alt={`${title} image ${index + 1} of ${total}`}
            sizes="(min-width: 1024px) 50vw, (min-width: 576px) 576px, 100vw"
          />
        ) : (
          <Placeholder size={40} />
        )}
      </div>
      {total > 1 && (
        <ul className="flex min-w-0 max-w-full snap-x gap-3 overflow-x-auto scroll-px-1 px-1 py-1">
          {images.map((image, i) => (
            <li key={image.id} className="shrink-0 snap-start">
              <button
                type="button"
                data-testid="gallery-thumb"
                aria-label={`Show image ${i + 1} of ${total}`}
                aria-current={i === index ? "true" : undefined}
                onClick={() => setSelected(i)}
                className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-soft border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory ${
                  i === index ? "border-charcoal" : "border-line-strong"
                }`}
              >
                {image.url ? (
                  <SafeImage
                    src={image.url}
                    className="object-cover"
                    alt=""
                    sizes="64px"
                    placeholderSize={16}
                  />
                ) : (
                  <Placeholder size={16} />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default ImageGallery

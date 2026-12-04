"use client"

import Image from "next/image"
import { ReactNode, useState } from "react"

import type { Img } from "@lib/content/homepage"

// Owns the image-failed state so the text palette follows whether the image
// actually loaded. Children are server-rendered and inherit colour from the
// data-tone attribute through group variants.
const HeroFrame = ({
  image,
  children,
}: {
  image?: Img
  children: ReactNode
}) => {
  const [failed, setFailed] = useState(false)
  const showImage = Boolean(image) && !failed

  return (
    <section
      data-testid="home-hero"
      data-tone={showImage ? "light" : "dark"}
      className="group relative w-full border-b border-line bg-gradient-to-b from-ivory to-line min-h-[min(480px,calc(100svh-72px-var(--bottom-bar-h)-env(safe-area-inset-bottom)))] small:min-h-[70vh]"
    >
      {showImage && image ? (
        <div className="absolute inset-0 overflow-hidden">
          <Image
            src={image.src}
            alt={image.alt}
            fill
            priority
            sizes="100vw"
            className="object-cover"
            onError={() => setFailed(true)}
          />
          {/* Flat 0.65 charcoal overlay: worst case (white photo) composites
              to about rgb(109 108 106); the on-photo ivory (#f4efe6) text on
              it is about 4.57:1 on a pure white photo. */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[rgb(30_29_27/0.65)]"
          />
        </div>
      ) : null}
      {children}
    </section>
  )
}

export default HeroFrame

import type { VideoReview } from "@lib/content/homepage"

import Reveal from "../reveal"
import SectionHeader from "../section-header"

// Own-hosted clips, not loaded until played (preload="none"), so they cost
// nothing on first paint. Swipeable on phones.
const VideoReviews = ({ videos }: { videos: VideoReview[] }) => {
  if (!videos.length) {
    return null
  }

  return (
    <Reveal>
      <section className="content-container py-12 small:py-24">
        <SectionHeader title="Real reviews" />
        <ul className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 small:mx-0 small:grid small:grid-cols-4 small:overflow-visible small:px-0">
          {videos.map((video) => (
            <li
              key={video.id}
              className="w-[60%] shrink-0 snap-start small:w-auto"
            >
              <video
                controls
                playsInline
                preload="none"
                poster={video.poster}
                aria-label={video.caption}
                className="aspect-[9/16] w-full bg-paper object-cover"
              >
                <source src={video.src} />
              </video>
              <p className="mt-2 font-sans text-sm text-warm-grey">
                {video.caption}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </Reveal>
  )
}

export default VideoReviews

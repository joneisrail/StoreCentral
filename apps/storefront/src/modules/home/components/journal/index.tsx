import type { JournalPost } from "@lib/content/homepage"
import SafeImage from "@modules/common/components/safe-image"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

import Reveal from "../reveal"
import SectionHeader from "../section-header"

const Journal = ({ posts }: { posts: JournalPost[] }) => {
  if (!posts.length) {
    return null
  }

  return (
    <Reveal>
      <section className="content-container py-12 small:py-24">
        <SectionHeader title="The fragrance journal" />
        <ul className="grid grid-cols-1 gap-6 small:grid-cols-3">
          {posts.map((post) => (
            <li key={post.id} className="min-w-0">
              <LocalizedClientLink
                href={post.href}
                {...(post.href.startsWith("http")
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
                className="group flex h-full flex-col overflow-hidden border border-line bg-paper transition-colors hover:border-gold-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep"
              >
                {post.image ? (
                  <div className="relative aspect-[16/9] w-full overflow-hidden">
                    <SafeImage
                      src={post.image.src}
                      alt={post.image.alt}
                      sizes="(min-width: 768px) 33vw, 100vw"
                    />
                  </div>
                ) : null}
                <div className="flex flex-col gap-2 p-6">
                  <h3 className="break-words font-serif text-2xl font-light text-charcoal">
                    {post.title}
                  </h3>
                  <p className="font-sans text-sm text-warm-grey">
                    {post.excerpt}
                  </p>
                </div>
              </LocalizedClientLink>
            </li>
          ))}
        </ul>
      </section>
    </Reveal>
  )
}

export default Journal

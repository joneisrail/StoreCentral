export type Img = { src: string; alt: string }

export type HeroContent = {
  eyebrow?: string
  headline: string
  subheadline?: string
  cta?: { label: string; href: string }
  secondaryCta?: { label: string; href: string }
  image?: Img
  // The image is a finished 2:1 banner with its own text: shown whole, no
  // overlay, headline kept for screen readers, CTA under the image.
  banner?: boolean
  // Optional light-theme artwork for banner mode (2400x1200).
  imageLight?: Img
}

export type Promo = {
  id: string
  title: string
  text?: string
  href: string
  ctaLabel: string
  image?: Img
}

export type EditorialBlock = {
  id: string
  title: string
  text: string
  href?: string
  linkLabel?: string
  image?: Img
}

export type LinkTile = {
  id: string
  title: string
  href: string
  image?: Img
}

export type DiscoverySpotlight = {
  title: string
  text: string
  href: string
  ctaLabel: string
  image?: Img
}

export type VideoReview = {
  id: string
  src: string
  poster: string
  caption: string
}

export type JournalPost = {
  id: string
  title: string
  excerpt: string
  href: string
  image?: Img
}

export type SeoIntro = { heading: string; paragraphs: string[] }

export type HomepageContent = {
  description: string
  announcement: { text: string; href?: string } | null
  hero: HeroContent
  promos: Promo[]
  editorial: EditorialBlock[]
  statement: { text: string; attribution?: string } | null
  // Everything below renders only when it has content. Fill these with claims
  // that are true for the store; nothing is invented here.
  occasionsTitle: string
  occasions: LinkTile[]
  discoverySpotlight: DiscoverySpotlight | null
  authenticity: string[]
  videoReviews: VideoReview[]
  journal: JournalPost[]
  seoIntro: SeoIntro | null
}

export const homepageContent: HomepageContent = {
  description: "Fine fragrance, delivered.",
  announcement: null,
  hero: {
    headline: "Discover your signature scent",
    cta: { label: "Shop all", href: "/store" },
    image: {
      src: "/brand/hero-banner.jpg",
      alt: "AI Fragrance storefront at night: authentic, branded, luxury. All branded perfumes under one roof.",
    },
    banner: true,
    imageLight: {
      src: "/brand/hero-banner-light.jpg",
      alt: "AI Fragrance storefront by day: authentic, branded, luxury. All branded perfumes under one roof.",
    },
  },
  promos: [
    {
      id: "lattafa-new-arrival",
      title: "New arrival: Lattafa",
      text: "The latest Lattafa perfumes have just landed.",
      href: "/categories/lattafa-perfumes",
      ctaLabel: "Shop Lattafa",
    },
  ],
  editorial: [],
  statement: null,
  occasionsTitle: "Find your match",
  occasions: [
    {
      id: "womens-sets",
      title: "Sets for her",
      href: "/categories/womens-sets",
    },
    { id: "mens-sets", title: "Sets for him", href: "/categories/mens-sets" },
    { id: "unisex", title: "Unisex", href: "/categories/unisex" },
    {
      id: "womens-body-mists",
      title: "Body mists",
      href: "/categories/womens-body-mists",
    },
    {
      id: "mens-deodorants-body-sprays",
      title: "Deodorants & body sprays",
      href: "/categories/mens-deodorants-body-sprays",
    },
  ],
  discoverySpotlight: null,
  authenticity: [
    "Branded perfumes",
    "100% authentic products",
    "Secure checkout",
    "Free shipping",
  ],
  videoReviews: [],
  journal: [
    {
      id: "rahway-ribbon-cutting",
      title: "Our ribbon cutting in Rahway",
      excerpt:
        "Mayor Giacobbe welcomed us to Rahway with an official ribbon cutting at 1474 Main Street.",
      href: "https://www.instagram.com/p/Defa8pilIVw/",
    },
  ],
  seoIntro: {
    heading: "Branded perfumes, online and in Rahway",
    paragraphs: [
      "AI Fragrance is a perfume shop at 1474 Main Street in Rahway, New Jersey, with an online store for branded fragrances.",
      "Browse perfumes for women, men and unisex, along with gift sets, body mists and deodorants and body sprays. Shop by brand to find the scents you already love.",
    ],
  },
}

export const getNewsletterAction = (
  env: Record<string, string | undefined> = process.env
): string | null => {
  const value = env.NEXT_PUBLIC_NEWSLETTER_ACTION_URL?.trim()
  if (!value) {
    return null
  }
  try {
    return new URL(value).protocol === "https:" ? value : null
  } catch {
    return null
  }
}

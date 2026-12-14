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

export type HomepageContent = {
  description: string
  announcement: { text: string; href?: string } | null
  hero: HeroContent
  promos: Promo[]
  editorial: EditorialBlock[]
  statement: { text: string; attribution?: string } | null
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
  },
  promos: [],
  editorial: [],
  statement: null,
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

import { Metadata } from "next"
import { cookies } from "next/headers"

import { homepageContent } from "@lib/content/homepage"
import { MODE_COOKIE, parseMode } from "@lib/util/color-mode"
import { getStoreName } from "@lib/util/store-name"
import Hero from "@modules/home/components/hero"
import HomeSections from "@modules/home/templates/home-sections"

export function generateMetadata(): Metadata {
  return {
    title: getStoreName(),
    description: homepageContent.description,
  }
}

export default async function Home(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const mode = parseMode((await cookies()).get(MODE_COOKIE)?.value)

  return (
    <>
      <Hero content={homepageContent.hero} mode={mode} />
      <HomeSections countryCode={countryCode} />
    </>
  )
}

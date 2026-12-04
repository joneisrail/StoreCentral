import { getBaseURL } from "@lib/util/env"
import { Metadata, Viewport } from "next"
import { Cormorant_Garamond, Jost } from "next/font/google"
import { cookies } from "next/headers"
import { MODE_COOKIE, parseMode } from "@lib/util/color-mode"
import { ToastProvider } from "@modules/common/components/toast"
import "styles/globals.css"

const serif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-serif",
})

const sans = Jost({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-sans",
})

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

// viewport-fit=cover makes env(safe-area-inset-*) real on notched phones.
export const viewport: Viewport = {
  viewportFit: "cover",
}

export default async function RootLayout(props: {
  children: React.ReactNode
}) {
  const cookieStore = await cookies()
  const mode = parseMode(cookieStore.get(MODE_COOKIE)?.value)

  return (
    <html
      lang="en"
      data-mode={mode}
      className={`${serif.variable} ${sans.variable}${
        mode === "dark" ? " dark" : ""
      }`}
    >
      <body>
        <ToastProvider>
          <main className="relative">{props.children}</main>
        </ToastProvider>
      </body>
    </html>
  )
}

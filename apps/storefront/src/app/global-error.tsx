"use client"

// Last resort for errors in the root layout, where the regular error boundary
// cannot render. It replaces the whole document, so it carries its own html,
// and the root layout's fonts, CSS variables and providers are not available:
// it stays self-contained, with system colours and a system serif face.
const CONTROL = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: "44px",
  padding: "0 1rem",
  borderRadius: "2px",
  border: "1px solid currentColor",
  font: "inherit",
  fontWeight: 500,
  color: "inherit",
  background: "transparent",
  textDecoration: "none",
  cursor: "pointer",
} as const

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily: "system-ui, sans-serif",
          colorScheme: "light dark",
        }}
      >
        <div
          role="alert"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "1rem",
            minHeight: "100vh",
            padding: "4rem 1.5rem",
            textAlign: "center",
          }}
        >
          <h1
            style={{
              margin: 0,
              fontFamily: "Georgia, 'Times New Roman', serif",
              fontWeight: 300,
              fontSize: "2.25rem",
            }}
          >
            Something went wrong
          </h1>
          <p style={{ margin: 0, maxWidth: "28rem", opacity: 0.75 }}>
            The store is temporarily unavailable. Please try again shortly.
          </p>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.75rem",
              justifyContent: "center",
            }}
          >
            <button type="button" onClick={reset} style={CONTROL}>
              Try again
            </button>
            {/* A plain anchor: this page has no router or providers. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={CONTROL}>
              Home
            </a>
          </div>
        </div>
      </body>
    </html>
  )
}

import { defineCloudflareConfig } from "@opennextjs/cloudflare"

// Minimal config: no KV/R2 cache bindings yet. ISR/data-cache falls back to
// in-memory per-isolate caching, which is fine for the storefront (Medusa is
// the source of truth; cached pages revalidate on the configured intervals).
// Add an incrementalCache backed by R2 or KV later if staleness becomes an
// issue under multiple concurrent isolates.
export default defineCloudflareConfig()

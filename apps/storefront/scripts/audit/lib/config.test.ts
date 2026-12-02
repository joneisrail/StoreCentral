import { describe, expect, it } from "vitest"
import { loadConfig } from "./config.mjs"

const none = () => null

describe("loadConfig", () => {
  it("applies defaults and null key when no files exist", () => {
    const c = loadConfig({}, none)
    expect(c.baseUrl).toBe("http://localhost:8000/us")
    expect(c.backendUrl).toBe("http://localhost:9000")
    expect(c.publishableKey).toBeNull()
    expect(c.chromePath).toBeNull()
  })
  it("strips trailing slashes", () => {
    const c = loadConfig({ AUDIT_BASE_URL: "http://x/us/", AUDIT_BACKEND_URL: "http://b:9000//" }, none)
    expect(c.baseUrl).toBe("http://x/us")
    expect(c.backendUrl).toBe("http://b:9000")
  })
  it("falls back to NEXT_PUBLIC_MEDUSA_BACKEND_URL", () => {
    expect(loadConfig({ NEXT_PUBLIC_MEDUSA_BACKEND_URL: "http://m:1/" }, none).backendUrl).toBe("http://m:1")
  })
  it("parses .env.local then .env, unquoting values", () => {
    const files: Record<string, string> = {
      ".env.local": '# comment\nNEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY="pk_local"\n',
      ".env": "NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_env\nNEXT_PUBLIC_MEDUSA_BACKEND_URL='http://file:9000/'\n",
    }
    const read = (p: string) => {
      const norm = p.replace(/\\/g, "/")
      const name = Object.keys(files).find((k) => norm.endsWith("/" + k))
      return name ? files[name] : null
    }
    const c = loadConfig({}, read)
    expect(c.publishableKey).toBe("pk_local")
    expect(c.backendUrl).toBe("http://file:9000")
  })
  it("lets the environment win over files", () => {
    const read = () => "NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_file\n"
    expect(loadConfig({ NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY: "pk_env" }, read).publishableKey).toBe("pk_env")
  })
  it("honours CHROME_PATH", () => {
    expect(loadConfig({ CHROME_PATH: "C:/chrome.exe" }, none).chromePath).toBe("C:/chrome.exe")
  })
})

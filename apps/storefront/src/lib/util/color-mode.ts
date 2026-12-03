export type ColorMode = "dark" | "light"

export const MODE_COOKIE = "sc-mode"

export const DEFAULT_MODE: ColorMode = "dark"

export const parseMode = (value: string | undefined | null): ColorMode =>
  value === "light" ? "light" : "dark"

export const otherMode = (mode: ColorMode): ColorMode =>
  mode === "light" ? "dark" : "light"

export const modeCookieString = (mode: ColorMode, secure = false): string =>
  `${MODE_COOKIE}=${mode}; Path=/; Max-Age=31536000; SameSite=Lax${
    secure ? "; Secure" : ""
  }`

// @vitest-environment jsdom
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"

import { cleanup, render, userEvent } from "../../../../test/render"
import { Badge, Button, Checkbox, Input } from "./index"

afterEach(cleanup)

describe("Button", () => {
  it("renders four variants with distinct classes", () => {
    const variants = ["primary", "secondary", "transparent", "gold"] as const
    const classes = variants.map((variant) => {
      const { container, unmount } = render(
        <Button variant={variant}>Go</Button>
      )
      const value = container.querySelector("button")!.className
      unmount()
      return value
    })
    expect(new Set(classes).size).toBe(4)
  })

  it("gold variant is on-gold text on gold fill", () => {
    const { container } = render(<Button variant="gold">Go</Button>)
    const cls = container.querySelector("button")!.className
    expect(cls).toContain("bg-gold")
    expect(cls).toContain("text-on-gold")
  })

  it("isLoading disables and shows Loading...", () => {
    const { container } = render(<Button isLoading>Go</Button>)
    const button = container.querySelector("button")!
    expect(button.disabled).toBe(true)
    expect(button.textContent).toBe("Loading...")
  })

  it("respects disabled", () => {
    const { container } = render(<Button disabled>Go</Button>)
    expect(container.querySelector("button")!.disabled).toBe(true)
  })

  it("gives every size a 44px minimum (48px large) and no shrink or fixed heights", () => {
    const mins = { small: "min-h-[44px]", medium: "min-h-[44px]", large: "min-h-[48px]" } as const
    for (const size of ["small", "medium", "large"] as const) {
      const { container, unmount } = render(<Button size={size}>Go</Button>)
      const cls = container.querySelector("button")!.className
      expect(cls, size).toContain(mins[size])
      expect(cls, size).not.toContain("lg:min-h-0")
      for (const h of ["h-8", "h-10", "h-12"]) {
        expect(cls.split(" "), `${size} ${h}`).not.toContain(h)
      }
      expect(cls, size).not.toContain("small:")
      unmount()
    }
  })

  it("uses the soft shape, not the base radius", () => {
    const { container } = render(<Button>Go</Button>)
    const cls = container.querySelector("button")!.className.split(" ")
    expect(cls).toContain("rounded-soft")
    expect(cls).not.toContain("rounded-base")
  })

  it("keeps variant colour classes", () => {
    const { container, unmount } = render(<Button variant="primary">Go</Button>)
    expect(container.querySelector("button")!.className).toContain("bg-charcoal")
    unmount()
    const r = render(<Button variant="secondary">Go</Button>)
    expect(r.container.querySelector("button")!.className).toContain("border-line-strong")
  })

  it("shows no desktop shrink on inputs, checkboxes or radios", () => {
    const { container } = render(
      <div>
        <Input label="Name" />
        <Checkbox label="Agree" id="c" />
      </div>
    )
    expect(container.innerHTML).not.toMatch(/lg:min-h-0|lg:h-|lg:w-/)
  })

  it("has focus ring, touch target and reduced motion classes", () => {
    const { container } = render(<Button>Go</Button>)
    const cls = container.querySelector("button")!.className
    expect(cls).toContain("focus-visible:ring-gold-deep")
    expect(cls).toContain("min-h-[44px]")
    expect(cls).toContain("motion-reduce:transition-none")
  })
})

describe("Input", () => {
  it("shows its label and passes data-testid through", () => {
    const { container } = render(
      <Input label="Email" data-testid="email-input" />
    )
    expect(container.textContent).toContain("Email")
    expect(
      container.querySelector("[data-testid='email-input']")
    ).not.toBeNull()
  })
})

describe("Checkbox", () => {
  it("toggles with the keyboard (Space)", async () => {
    const user = userEvent.setup()
    const { container } = render(<Checkbox label="Agree" id="agree" />)
    const input = container.querySelector("input")!
    expect(input.checked).toBe(false)
    input.focus()
    await user.keyboard(" ")
    expect(input.checked).toBe(true)
  })
})

describe("Badge contrast", () => {
  // Token values come from tokens.css so both modes are checked.
  const css = readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8")
  const palette = (selector: string) => {
    const open = css.indexOf(selector + " {")
    const body = css.slice(open, css.indexOf("}", open))
    return Object.fromEntries(
      Array.from(body.matchAll(/--sc-([a-z-]+):\s*(#[0-9a-fA-F]{6})/g)).map(
        (m) => [m[1], m[2].toLowerCase()]
      )
    )
  }
  const modes = {
    dark: palette(':root, html[data-mode="dark"]'),
    light: palette('html[data-mode="light"]'),
  }
  const lum = (h: string) => {
    const c = [1, 3, 5]
      .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const ratio = (a: string, b: string) => {
    const [x, y] = [lum(a), lum(b)]
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
  }

  for (const mode of ["dark", "light"] as const) {
    it.each(["green", "red", "blue", "orange", "grey", "purple"] as const)(
      `%s badge text has at least 4.5:1 contrast in ${mode} mode`,
      (color) => {
        const { container } = render(<Badge color={color}>x</Badge>)
        const classes = container.querySelector("span")!.className.split(" ")
        const bg = classes.find((c) => c.startsWith("bg-"))!.slice(3)
        const fg = classes
          .find((c) => c.startsWith("text-") && c !== "text-xs")!
          .slice(5)
        const tokens = modes[mode]
        expect(tokens[bg], bg).toBeDefined()
        expect(tokens[fg], fg).toBeDefined()
        expect(ratio(tokens[bg], tokens[fg])).toBeGreaterThanOrEqual(4.5)
      }
    )
  }
})

// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { act, cleanup, render } from "../../../../test/render"
import Modal from "./index"

afterEach(cleanup)

describe("Modal.Title", () => {
  it("names the dialog by the title only, with the close button beside it", async () => {
    await act(async () => {
      render(
        <Modal isOpen close={() => {}}>
          <Modal.Title>Edit address</Modal.Title>
        </Modal>
      )
    })
    const dialog = document.querySelector("[role=dialog]") as HTMLElement
    const label = document.getElementById(
      dialog.getAttribute("aria-labelledby") as string
    ) as HTMLElement
    expect(label.textContent).toBe("Edit address")
    const close = document.querySelector(
      "[data-testid=close-modal-button]"
    ) as HTMLElement
    expect(label.contains(close)).toBe(false)
    expect(close.className).toContain("h-11 w-11")
    expect(close.className).not.toContain("lg:")
  })
})

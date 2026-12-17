import { cleanup, render } from "@testing-library/react"
import { afterEach, expect, it } from "vitest"
import { canLeave } from "../canLeave"
import { useUnsavedWork } from "../useUnsavedWork"

afterEach(cleanup)

it("holds the page while a component has unsaved work, and lets go once it is saved", () => {
  const { rerender } = render(<Work unsaved />)
  expect(canLeave()).toBe(false)
  rerender(<Work unsaved={false} />)
  expect(canLeave()).toBe(true)
})

it("lets go when the component with unsaved work closes", () => {
  const { unmount } = render(<Work unsaved />)
  unmount()
  expect(canLeave()).toBe(true)
})

it("honors the page's own leave guards", () => {
  const guard = (event: Event) => event.preventDefault()
  window.addEventListener("beforeunload", guard)
  try {
    expect(canLeave()).toBe(false)
  } finally {
    window.removeEventListener("beforeunload", guard)
  }
  expect(canLeave()).toBe(true)
})

// HELPERS

/** A component holding work only it has. */
function Work(
  /** The component props. */
  { unsaved }: { unsaved: boolean },
) {
  useUnsavedWork(unsaved)
  return null
}

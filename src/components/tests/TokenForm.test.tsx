import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { updateHolds } from "../updateHolds"
import { TokenForm } from "../TokenForm"

afterEach(cleanup)

it("holds app updates while a token is typed but not saved", () => {
  render(<TokenForm onSave={vi.fn()} />)
  expect(updateHolds.size).toBe(0)
  fireEvent.change(screen.getByLabelText("NYT token"), { target: { value: "abc" } })
  expect([...updateHolds].map(hold => hold.message)).toEqual([
    "Save or clear your token, then try again.",
  ])
  fireEvent.change(screen.getByLabelText("NYT token"), { target: { value: "" } })
  expect(updateHolds.size).toBe(0)
})

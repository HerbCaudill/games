import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { canLeave } from "@/lib/canLeave"
import { TokenForm } from "../TokenForm"

afterEach(cleanup)

it("holds app updates while a token is typed but not saved", () => {
  render(<TokenForm onSave={vi.fn()} />)
  expect(canLeave()).toBe(true)
  fireEvent.change(screen.getByLabelText("NYT token"), { target: { value: "abc" } })
  expect(canLeave()).toBe(false)
  fireEvent.change(screen.getByLabelText("NYT token"), { target: { value: "" } })
  expect(canLeave()).toBe(true)
})

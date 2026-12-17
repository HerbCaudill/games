import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { updateHolds } from "@/components/updateHolds"
import type { ConnectionsPuzzle } from "@/types"
import { Connections } from "../Connections"

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise<Response>(() => {})),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("holds app updates while words are selected, since only submitted guesses are saved", () => {
  render(<Connections puzzle={puzzle} token="" />)
  expect(updateHolds.size).toBe(0)
  fireEvent.click(screen.getByRole("button", { name: "APPLE" }))
  fireEvent.click(screen.getByRole("button", { name: "PEAR" }))
  expect([...updateHolds].map(hold => hold.message)).toEqual([
    "Submit or deselect your words, then try again.",
  ])
  fireEvent.click(screen.getByRole("button", { name: "Deselect all" }))
  expect(updateHolds.size).toBe(0)
})

const puzzle: ConnectionsPuzzle = {
  id: 1,
  date: "2026-01-02",
  editor: "Test Editor",
  groups: [
    { title: "FRUIT", words: ["APPLE", "PEAR", "PLUM", "FIG"], level: 0 },
    { title: "COLORS", words: ["RED", "BLUE", "GREEN", "PINK"], level: 1 },
    { title: "PETS", words: ["CAT", "DOG", "FISH", "BIRD"], level: 2 },
    { title: "TOOLS", words: ["SAW", "AXE", "AWL", "FILE"], level: 3 },
  ],
  layout: "APPLE RED CAT SAW PEAR BLUE DOG AXE PLUM GREEN FISH AWL FIG PINK BIRD FILE".split(" "),
}

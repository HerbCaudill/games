import { cleanup, fireEvent, render } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { updateHolds } from "@/components/updateHolds"
import type { SpellingBeePuzzle } from "@/types"
import { SpellingBee } from "../SpellingBee"

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise<Response>(() => {})),
  )
  vi.stubGlobal("matchMedia", () => ({ matches: true }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("holds app updates while a word is half typed, since only the found words are saved", () => {
  render(<SpellingBee puzzle={puzzle} token="" toolbar={null} />)
  expect(updateHolds.size).toBe(0)
  for (const key of "moa") fireEvent.keyDown(document.body, { key })
  expect([...updateHolds].map(hold => hold.message)).toEqual([
    "Finish or clear your word, then try again.",
  ])
  fireEvent.keyDown(document.body, { key: "t" })
  fireEvent.keyDown(document.body, { key: "Enter" })
  expect(updateHolds.size).toBe(0)
})

const puzzle: SpellingBeePuzzle = {
  id: 1,
  date: "2026-01-02",
  editor: "Test Editor",
  center: "t",
  outer: ["a", "b", "h", "m", "o", "r"],
  answers: ["moat", "torah", "bathroom"],
  pangrams: ["bathroom"],
}

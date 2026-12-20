import { beforeEach, expect, it } from "vitest"
import { pruneStorage } from "../pruneStorage"
import { puzzleKey } from "../puzzleKey"

beforeEach(() => localStorage.clear())

const save = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value))
const keys = () => Object.keys(localStorage).sort()

it("drops cached puzzles, hints, stats and undo history older than two weeks", () => {
  save(puzzleKey("crossword", "2026-12-05"), { id: 1 })
  save(puzzleKey("crossword", "2026-12-06"), { id: 2 })
  save("hints:spelling-bee:2026-12-01", {})
  save("stats:spelling-bee:2026-12-01", {})
  save("undo:pips:2026-12-01", { start: {}, changes: [], past: 0 })
  save("undo:pips:2026-12-19", { start: {}, changes: [], past: 0 })

  pruneStorage("2026-12-20")

  expect(keys()).toEqual([puzzleKey("crossword", "2026-12-06"), "undo:pips:2026-12-19"])
})

it("keeps progress, status, time and the token however old", () => {
  save("progress:crossword:2026-01-01", { elapsed: 60 })
  save("status:crossword:2026-01-01", "solved")
  save("time:connections:2026-01-01", 90)
  save("nyt-token", "abc")

  pruneStorage("2026-12-20")

  expect(keys()).toHaveLength(4)
})

it("drops puzzles cached in an older format and undo history saved as whole copies", () => {
  save("puzzle:crossword:2026-12-20:v1", { id: 1 })
  save("undo:crossword:2026-12-20", { past: [{ entries: ["A"] }], future: [] })

  pruneStorage("2026-12-20")

  expect(keys()).toEqual([])
})

it("can keep only today's caches", () => {
  save(puzzleKey("pips", "2026-12-19"), { id: 1 })
  save(puzzleKey("pips", "2026-12-20"), { id: 2 })

  pruneStorage("2026-12-20", 0)

  expect(keys()).toEqual([puzzleKey("pips", "2026-12-20")])
})

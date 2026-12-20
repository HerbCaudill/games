import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { puzzleKey } from "../puzzleKey"
import { writeStored } from "../writeStored"

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2026-12-20T16:00:00Z"))
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

it("makes room by dropping earlier days' caches when storage is full", () => {
  localStorage.setItem(puzzleKey("crossword", "2026-12-19"), "{}")
  localStorage.setItem(puzzleKey("crossword", "2026-12-20"), "{}")
  const setItem = Storage.prototype.setItem
  // Full until yesterday's puzzle is gone.
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
    if (this.getItem(puzzleKey("crossword", "2026-12-19")) !== null)
      throw new DOMException("Full", "QuotaExceededError")
    setItem.call(this, key, value)
  })

  writeStored("status:connections:2026-12-20", "solved")

  expect(localStorage.getItem("status:connections:2026-12-20")).toBe('"solved"')
  expect(localStorage.getItem(puzzleKey("crossword", "2026-12-20"))).toBe("{}")
})

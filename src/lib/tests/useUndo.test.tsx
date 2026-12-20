import { act, renderHook } from "@testing-library/react"
import { useState } from "react"
import { beforeEach, describe, expect, it } from "vitest"
import { useUndo } from "../useUndo"

beforeEach(() => localStorage.clear())

/** A counter with undo, keyed so each key keeps its own history. */
function useCounter(initialKey = "a") {
  const [key, setKey] = useState(initialKey)
  const [value, setValue] = useState(0)
  return { key, setKey, value, ...useUndo(key, value, setValue) }
}

describe("useUndo", () => {
  it("steps back and forward through changes", () => {
    const { result } = renderHook(() => useCounter())
    act(() => result.current.change(1))
    act(() => result.current.change(2))
    expect(result.current).toMatchObject({ value: 2, canUndo: true, canRedo: false })
    act(() => result.current.undo())
    act(() => result.current.undo())
    expect(result.current).toMatchObject({ value: 0, canUndo: false, canRedo: true })
    act(() => result.current.redo())
    expect(result.current).toMatchObject({ value: 1, canUndo: true, canRedo: true })
  })

  it("forgets undone changes once a new change is made", () => {
    const { result } = renderHook(() => useCounter())
    act(() => result.current.change(1))
    act(() => result.current.undo())
    act(() => result.current.change(5))
    expect(result.current.canRedo).toBe(false)
  })

  it("keeps a separate history for each key", () => {
    const { result } = renderHook(() => useCounter())
    act(() => result.current.change(1))
    act(() => result.current.setKey("b"))
    expect(result.current.canUndo).toBe(false)
    act(() => result.current.setKey("a"))
    expect(result.current.canUndo).toBe(true)
  })

  it("sets a change as given, and restores only for undo and redo", () => {
    const { result } = renderHook(() => {
      const [value, setValue] = useState(0)
      // A restore that can be told apart from a plain set.
      return { value, ...useUndo("a", value, setValue, saved => setValue(saved + 100)) }
    })
    act(() => result.current.change(1))
    expect(result.current.value).toBe(1)
    act(() => result.current.undo())
    expect(result.current.value).toBe(100)
    act(() => result.current.redo())
    expect(result.current.value).toBe(101)
  })

  it("records a change made some other way, so it can be undone", () => {
    const { result } = renderHook(() => {
      const [value, setValue] = useState(0)
      return { value, setValue, ...useUndo("a", value, setValue) }
    })
    act(() => {
      result.current.record()
      result.current.setValue(1)
    })
    act(() => result.current.undo())
    expect(result.current).toMatchObject({ value: 0, canRedo: true })
  })

  it("keeps the history when the component is shown again", () => {
    const { result, unmount } = renderHook(() => useCounter())
    act(() => result.current.change(1))
    act(() => result.current.change(2))
    act(() => result.current.undo())
    unmount()

    // The value itself is saved elsewhere; here it comes back as 1.
    const { result: again } = renderHook(() => {
      const [value, setValue] = useState(1)
      return { value, ...useUndo("a", value, setValue) }
    })
    expect(again.current).toMatchObject({ canUndo: true, canRedo: true })
    act(() => again.current.undo())
    expect(again.current.value).toBe(0)
  })
})

describe("useUndo storage", () => {
  /** A big grid, like a Sunday crossword's letters, changed one square at a time. */
  function useGrid() {
    const [value, setValue] = useState(() => ({ cursor: 0, entries: Array<string>(441).fill("") }))
    const history = useUndo("grid", value, setValue)
    const type = (i: number, letter: string) =>
      history.change({ cursor: i, entries: value.entries.map((e, j) => (j === i ? letter : e)) })
    return { value, type, ...history }
  }

  it("saves a long history in little room", () => {
    const { result } = renderHook(() => useGrid())
    for (let i = 0; i < 400; i++) act(() => result.current.type(i, "A"))
    // Whole copies of the grid would take about a million characters.
    expect(localStorage.getItem("undo:grid")!.length).toBeLessThan(40_000)
  })

  it("brings back each earlier grid exactly after the component is shown again", () => {
    const { result, unmount } = renderHook(() => useGrid())
    act(() => result.current.type(3, "A"))
    act(() => result.current.type(4, "B"))
    act(() => result.current.type(3, "C"))
    act(() => result.current.undo())
    const saved = result.current.value
    unmount()

    const { result: again } = renderHook(() => {
      const [value, setValue] = useState(saved)
      return { value, ...useUndo("grid", value, setValue) }
    })
    act(() => again.current.undo())
    expect(again.current.value.entries.slice(2, 6)).toEqual(["", "A", "", ""])
    expect(again.current.value.cursor).toBe(3)
    act(() => again.current.redo())
    act(() => again.current.redo())
    expect(again.current.value.entries.slice(2, 6)).toEqual(["", "C", "B", ""])
    expect(again.current.canRedo).toBe(false)
  })
})

it("saves a history that comes back the same after any mix of changes, undos and redos", () => {
  type Grid = { entries: string[] }
  const blank: Grid = { entries: ["", "", "", ""] }
  const { result, unmount } = renderHook(() => {
    const [value, setValue] = useState(blank)
    return { value, ...useUndo("mixed", value, setValue) }
  })
  // The same moves on plain lists of values, to compare against.
  let [past, current, future] = [[] as Grid[], blank, [] as Grid[]]
  // A letter types itself into a square, - undoes and + redoes, when there is anything to undo or
  // redo; it ends with redos still to do.
  for (const move of "AB-C--+D+-E-+FGHIJ----+-+") {
    act(() => {
      const { change, undo, redo } = result.current
      if (move === "-") {
        if (!past.length) return
        undo()
        ;[past, current, future] = [past.slice(0, -1), past.at(-1)!, [current, ...future]]
      } else if (move === "+") {
        if (!future.length) return
        redo()
        ;[past, current, future] = [[...past, current], future[0], future.slice(1)]
      } else {
        const next = {
          entries: current.entries.map((e, i) => (i === move.charCodeAt(0) % 4 ? move : e)),
        }
        change(next)
        ;[past, current, future] = [[...past, current], next, []]
      }
    })
  }
  unmount()

  const { result: again } = renderHook(() => {
    const [value, setValue] = useState(current)
    return { value, ...useUndo("mixed", value, setValue) }
  })
  const seen = []
  while (again.current.canUndo) act(() => again.current.undo())
  seen.push(again.current.value)
  while (again.current.canRedo) {
    act(() => again.current.redo())
    seen.push(again.current.value)
  }
  expect(seen).toEqual([...past, current, ...future])
})

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { updateHolds } from "@/components/updateHolds"
import type { CrosswordPuzzle } from "@/types"
import { Crossword } from "../Crossword"

/** Open the help menu that holds the autocheck switch. */
function openHelp() {
  fireEvent.click(screen.getByRole("button", { name: "Help" }))
}

/** Stands in for the app header the puzzle controls go into. */
let toolbar: HTMLElement

beforeEach(() => {
  localStorage.clear()
  HTMLElement.prototype.scrollIntoView = vi.fn()
  toolbar = document.body.appendChild(document.createElement("div"))
})

afterEach(() => {
  cleanup()
  toolbar.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("syncing with NYT", () => {
  it("keeps a letter typed while NYT's progress loads, on top of NYT's grid", async () => {
    vi.useFakeTimers()
    const saved: unknown[] = []
    let answer!: (response: Response) => void
    vi.stubGlobal(
      "fetch",
      vi.fn((_path: string, init?: RequestInit) => {
        if (init?.method !== "PUT") return new Promise<Response>(resolve => (answer = resolve))
        saved.push(JSON.parse(String(init.body)))
        return Promise.resolve(Response.json({ saved: true }))
      }),
    )
    render(<Crossword puzzle={puzzle} token="token" toolbar={toolbar} />)
    await act(() => vi.advanceTimersByTimeAsync(0))
    fireEvent.keyDown(document.body, { key: "X" })
    const remote = {
      entries: ["", "A", "T"],
      marks: [null, null, null],
      elapsed: 90,
      autocheck: false,
      usedAid: false,
      updated: 1767340800,
    }
    await act(async () => answer(Response.json({ progress: remote })))
    expect(screen.getByRole("grid")).toHaveTextContent("XAT")
    expect(saved.at(-1)).toMatchObject({ entries: ["X", "A", "T"] })
  })
})

describe("crossword entry controls", () => {
  it("opens a rebus from the toolbar, saves all its letters and solves with it", () => {
    render(<Crossword puzzle={puzzle} token="" toolbar={toolbar} />)
    fireEvent.click(screen.getByRole("button", { name: "Enter rebus" }))
    for (const key of "cat") fireEvent.keyDown(document.body, { key })
    fireEvent.keyDown(document.body, { key: "Enter" })
    expect(screen.getByRole("grid")).toHaveTextContent("CAT")
    fireEvent.keyDown(document.body, { key: "A" })
    fireEvent.keyDown(document.body, { key: "T" })
    expect(screen.getByText(/Solved in/)).toBeVisible()
  })

  it("cancels a rebus with Escape without changing the saved entry", () => {
    render(<Crossword puzzle={puzzle} token="" toolbar={toolbar} />)
    fireEvent.click(screen.getByRole("button", { name: "Enter rebus" }))
    fireEvent.keyDown(document.body, { key: "X" })
    fireEvent.keyDown(document.body, { key: "Escape" })
    expect(screen.getByRole("grid")).not.toHaveTextContent("X")
  })

  it("holds app updates while a rebus is open, since only saved squares survive a reload", () => {
    render(<Crossword puzzle={puzzle} token="" toolbar={toolbar} />)
    expect(updateHolds.size).toBe(0)
    fireEvent.click(screen.getByRole("button", { name: "Enter rebus" }))
    fireEvent.keyDown(document.body, { key: "X" })
    expect([...updateHolds].map(hold => hold.message)).toEqual([
      "Finish or cancel your rebus, then try again.",
    ])
    fireEvent.keyDown(document.body, { key: "Enter" })
    expect(updateHolds.size).toBe(0)
  })

  it("opens rebus entry for a long-pressed touch cell", () => {
    vi.useFakeTimers()
    render(<Crossword puzzle={puzzle} token="" toolbar={toolbar} />)
    const cell = screen.getByRole("grid").querySelector("g")!
    const down = new Event("pointerdown", { bubbles: true, cancelable: true })
    Object.assign(down, { pointerType: "touch", clientX: 20, clientY: 20 })
    fireEvent(cell, down)
    act(() => vi.advanceTimersByTime(600))
    expect(screen.getAllByRole("button", { name: "Save rebus" })[0]).toBeVisible()
  })

  it("checks existing entries when toggled on and remembers the setting after reload", () => {
    const view = render(<Crossword puzzle={puzzle} token="" toolbar={toolbar} />)
    fireEvent.keyDown(document.body, { key: "X" })
    openHelp()
    fireEvent.click(screen.getByRole("switch", { name: "Autocheck" }))
    expect(screen.getByRole("switch", { name: "Autocheck" })).toBeChecked()
    expect(screen.getByRole("gridcell", { name: /X, wrong/ })).toBeVisible()
    view.unmount()
    render(<Crossword puzzle={puzzle} token="" toolbar={toolbar} />)
    openHelp()
    expect(screen.getByRole("switch", { name: "Autocheck" })).toBeChecked()
  })

  it("returns keyboard entry to the grid after using the autocheck switch", () => {
    render(<Crossword puzzle={puzzle} token="" toolbar={toolbar} />)
    openHelp()
    const toggle = screen.getByRole("switch", { name: "Autocheck" })
    toggle.focus()
    fireEvent.click(toggle)
    fireEvent.pointerDown(screen.getAllByRole("gridcell")[1])
    fireEvent.keyDown(document.activeElement!, { key: "A" })
    expect(screen.getByRole("gridcell", { name: /Row 1, column 2: A, correct/ })).toBeVisible()
  })
})

describe("undo and redo", () => {
  /** Press a key on the page. */
  const press = (key: string, modifiers: { metaKey?: boolean; shiftKey?: boolean } = {}) =>
    fireEvent.keyDown(document.body, { key, ...modifiers })
  const undo = () => screen.getByRole("button", { name: "Undo" })
  const redo = () => screen.getByRole("button", { name: "Redo" })
  const letters = () => screen.getByRole("grid").textContent
  const selected = () => screen.getAllByRole("gridcell").findIndex(c => c.ariaSelected === "true")

  it("takes back typed letters one at a time and puts them back, cursor and all", () => {
    render(<Crossword puzzle={puzzle} token="" toolbar={toolbar} />)
    expect(undo()).toBeDisabled()
    press("X")
    press("Y")
    fireEvent.click(undo())
    expect(letters()).toBe("X")
    expect(selected()).toBe(1)
    fireEvent.click(redo())
    expect(letters()).toBe("XY")
    expect(selected()).toBe(2)
    expect(redo()).toBeDisabled()
  })

  it("undoes with ⌘Z and redoes with ⇧⌘Z", () => {
    render(<Crossword puzzle={puzzle} token="" toolbar={toolbar} />)
    press("X")
    press("z", { metaKey: true })
    expect(letters()).toBe("")
    press("z", { metaKey: true, shiftKey: true })
    expect(letters()).toBe("X")
  })

  it("skips moves that don't change any letters", () => {
    render(<Crossword puzzle={puzzle} token="" toolbar={toolbar} />)
    press("X")
    press("ArrowRight")
    press(" ")
    fireEvent.click(undo())
    expect(letters()).toBe("")
    expect(undo()).toBeDisabled()
  })

  it("checks letters it brings back when autocheck is on", () => {
    render(<Crossword puzzle={puzzle} token="" toolbar={toolbar} />)
    press("X")
    press("Backspace")
    openHelp()
    fireEvent.click(screen.getByRole("switch", { name: "Autocheck" }))
    fireEvent.click(undo())
    expect(screen.getByRole("gridcell", { name: /X, wrong/ })).toBeVisible()
  })

  it("can't take back the letter that solved the puzzle", () => {
    render(<Crossword puzzle={puzzle} token="" toolbar={toolbar} />)
    fireEvent.click(screen.getByRole("button", { name: "Enter rebus" }))
    for (const key of "cat") press(key)
    press("Enter")
    press("A")
    press("T")
    expect(undo()).toBeDisabled()
  })
})

describe("once solved", () => {
  /** Show the puzzle with every square filled in correctly. */
  const renderSolved = () => {
    localStorage.setItem(
      "progress:crossword:2026-01-02",
      JSON.stringify({
        entries: ["CAT", "A", "T"],
        marks: [null, null, null],
        cursor: 2,
        direction: "across",
        elapsed: 5,
      }),
    )
    render(<Crossword puzzle={puzzle} token="" toolbar={toolbar} />)
  }

  it("ignores typing, deleting and rebus entry", () => {
    renderSolved()
    for (const key of ["Backspace", "Delete", "X", "Escape", "Y"])
      fireEvent.keyDown(document.body, { key })
    expect(screen.getByRole("grid").textContent).toBe("CATAT")
    expect(screen.getByText(/Solved in/)).toBeVisible()
  })

  it("turns off the controls that would change it", () => {
    renderSolved()
    expect(screen.getByRole("button", { name: "Enter rebus" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Q" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled()
    openHelp()
    expect(screen.getByRole("switch", { name: "Autocheck" })).toBeDisabled()
  })
})

describe("overlays", () => {
  it("lays the start overlay over the grid, then the after-solve one once solved", () => {
    const overlays = {
      beforeStart: "https://example.com/start.png",
      afterSolve: "https://example.com/solved.png",
      frame: 0,
    }
    render(<Crossword puzzle={{ ...puzzle, overlays }} token="" toolbar={toolbar} />)
    const overlay = () => screen.getByRole("grid").querySelector("image")?.getAttribute("href")
    expect(overlay()).toBe(overlays.beforeStart)
    fireEvent.click(screen.getByRole("button", { name: "Enter rebus" }))
    for (const key of "cat") fireEvent.keyDown(document.body, { key })
    fireEvent.keyDown(document.body, { key: "Enter" })
    fireEvent.keyDown(document.body, { key: "A" })
    fireEvent.keyDown(document.body, { key: "T" })
    expect(overlay()).toBe(overlays.afterSolve)
  })

  it("keeps the start overlay after solving when there's no after-solve one", () => {
    const overlays = { beforeStart: "https://example.com/start.png", frame: 0 }
    localStorage.setItem(
      "progress:crossword:2026-01-02",
      JSON.stringify({
        entries: ["CAT", "A", "T"],
        marks: [null, null, null],
        cursor: 0,
        direction: "across",
        elapsed: 5,
      }),
    )
    render(<Crossword puzzle={{ ...puzzle, overlays }} token="" toolbar={toolbar} />)
    expect(screen.getByRole("grid").querySelector("image")?.getAttribute("href")).toBe(
      overlays.beforeStart,
    )
  })

  it("stretches the overlay past the grid's edges by the frame NYT draws around it", () => {
    const overlays = { beforeStart: "https://example.com/start.png", frame: 0.15 }
    render(<Crossword puzzle={{ ...puzzle, overlays }} token="" toolbar={toolbar} />)
    const grid = screen.getByRole("grid")
    const square = Number(grid.querySelector("[role=gridcell] rect")!.getAttribute("width"))
    const image = grid.querySelector("image")!
    // In squares: the 3×1 grid plus 0.15 on every side.
    const box = ["x", "y", "width", "height"].map(name => Number(image.getAttribute(name)) / square)
    expect(box.map(n => n.toFixed(2))).toEqual(["-0.15", "-0.15", "3.30", "1.30"])
  })
})

/** A short synthetic crossword with one multi-letter square. */
const puzzle: CrosswordPuzzle = {
  id: 2,
  date: "2026-01-02",
  constructors: ["Test Setter"],
  editor: "Test Editor",
  width: 3,
  height: 1,
  cells: ["CAT", "A", "T"].map(answer => ({
    answer,
    altAnswers: [],
    circled: false,
    shaded: false,
  })),
  clues: [
    {
      id: 0,
      direction: "across",
      label: "1",
      text: "Synthetic clue",
      cells: [0, 1, 2],
      related: [],
    },
  ],
}

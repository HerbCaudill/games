import { Popover } from "@base-ui/react/popover"
import { IconChartBar, IconChevronLeft, IconChevronRight, IconLifebuoy } from "@tabler/icons-react"
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Panel } from "@/components/Panel"
import { SolvedMessage } from "@/components/SolvedMessage"
import { UndoButtons } from "@/components/UndoButtons"
import { isEqual } from "@/lib/isEqual"
import { useGameStatus } from "@/lib/useGameStatus"
import { useKeydown } from "@/lib/useKeydown"
import { useMediaQuery } from "@/lib/useMediaQuery"
import { useNytSync } from "@/lib/useNytSync"
import { usePersistentState } from "@/lib/usePersistentState"
import { useHoldUpdates } from "@/components/useHoldUpdates"
import { useTimer } from "@/lib/useTimer"
import { useUndo } from "@/lib/useUndo"
import { useUndoKeys } from "@/lib/useUndoKeys"
import type { CrosswordPuzzle } from "@/types"
import { ClueLists } from "./ClueLists"
import { ClueText } from "./ClueText"
import { CrosswordGrid } from "./CrosswordGrid"
import { arrow } from "./logic/arrow"
import { backspace } from "./logic/backspace"
import { clueAt } from "./logic/clueAt"
import { initialState } from "./logic/initialState"
import { isSolved } from "./logic/isSolved"
import { mergeSync } from "./logic/mergeSync"
import { nextClue } from "./logic/nextClue"
import { recordChange } from "./logic/recordChange"
import { restoreStep } from "./logic/restoreStep"
import { selectCell } from "./logic/selectCell"
import { setAutocheck } from "./logic/setAutocheck"
import { toSync } from "./logic/toSync"
import { toggleDirection } from "./logic/toggleDirection"
import { typeEntry } from "./logic/typeEntry"
import type { CrosswordProgress, CrosswordState, UndoStep } from "./logic/types"
import { OnScreenKeyboard } from "./OnScreenKeyboard"

/** The daily crossword. */
export function Crossword(
  /** The component props. */
  { puzzle, token, toolbar }: Props,
) {
  const [progress, setProgress] = usePersistentState<CrosswordProgress>(
    `progress:crossword:${puzzle.date}`,
    () => ({ ...initialState(puzzle), elapsed: 0 }),
  )
  const [rebus, setRebus] = useState<string>()
  // A rebus is saved to its square only when it closes, so a reload would drop an open one.
  useHoldUpdates(rebus !== undefined, "Finish or cancel your rebus, then try again.")
  const [statsOpen, setStatsOpen] = useState(false)
  const touch = useMediaQuery("(pointer: coarse)")
  const solved = isSolved(progress, puzzle)
  const full = progress.entries.every((entry, i) => !puzzle.cells[i] || entry)
  // Filling the last square with something wrong shakes the grid no. A grid that opens full doesn't.
  const [shaking, setShaking] = useState(false)
  const wasFull = useRef(full)
  useEffect(() => {
    if (full && !wasFull.current && !solved) setShaking(true)
    wasFull.current = full
  }, [full, solved])
  useGameStatus(
    "crossword",
    puzzle.date,
    solved ? "solved" : progress.entries.some(Boolean) ? "started" : "new",
  )
  useTimer(!solved, () => setProgress(p => ({ ...p, elapsed: p.elapsed + 1 })))

  useNytSync("crossword", puzzle.date, token, progress, setProgress, {
    toSync,
    merge: mergeSync,
    // The clock alone isn't worth a save; it goes along with the next change to the grid.
    changeKey: p => JSON.stringify([p.entries, p.marks, p.autocheck ?? false]),
  })

  /** Apply a state change, keeping the elapsed time and noting when the grid changed or was solved. */
  const apply = (change: (state: CrosswordState) => CrosswordState) =>
    setProgress(p => recordChange(p, change(p), puzzle, new Date()))

  // Only changes to the letters are undo steps; moving around and switching autocheck aren't.
  const { entries, marks, cursor, direction } = progress
  const history = useUndo<UndoStep>(
    `crossword:${puzzle.date}`,
    { entries, marks, cursor, direction },
    step => apply(s => restoreStep(s, puzzle, step)),
  )

  /** Apply a state change, as an undo step if it changes any letters. */
  const update = (change: (state: CrosswordState) => CrosswordState) => {
    if (!isEqual(change(progress).entries, entries)) history.record()
    apply(change)
  }

  /** Go back or forward a step, dropping any rebus in progress. */
  const undo = () => {
    setRebus(undefined)
    history.undo()
  }
  const redo = () => {
    setRebus(undefined)
    history.redo()
  }
  // Once solved, the solve stands.
  useUndoKeys(undo, redo, !solved)

  const clue = clueAt(puzzle, progress.cursor, progress.direction)
  const crossing = clueAt(
    puzzle,
    progress.cursor,
    progress.direction === "across" ? "down" : "across",
  )

  /** Save the whole rebus in its square, then return to normal entry. */
  const commitRebus = () => {
    if (rebus !== undefined && (rebus || progress.entries[progress.cursor]))
      update(s => (rebus ? typeEntry(s, puzzle, rebus) : backspace(s, puzzle)))
    setRebus(undefined)
  }

  /** Start a rebus on a square without changing its direction or editing a locked entry. */
  const startRebus = (cell = progress.cursor) => {
    if (solved || progress.marks[cell] === "correct" || progress.marks[cell] === "revealed") return
    commitRebus()
    update(s => (s.cursor === cell ? s : selectCell(s, puzzle, cell)))
    setRebus(progress.entries[cell])
  }

  /** Turn autocheck on or off, saving any rebus in progress first. */
  const changeAutocheck = (on: boolean) => {
    commitRebus()
    update(s => setAutocheck(s, puzzle, on))
  }

  // A solved puzzle stays as it was solved; the solver can still move around it.
  const locked =
    solved ||
    progress.marks[progress.cursor] === "correct" ||
    progress.marks[progress.cursor] === "revealed"

  /** Handle a key from the physical or on-screen keyboard; returns whether it was used. */
  const handleKey = (key: string, shift = false) => {
    if (rebus !== undefined) {
      if (key === "Enter" || key === "Rebus") commitRebus()
      else if (key === "Escape") setRebus(undefined)
      else if (key === "Backspace") setRebus(r => r!.slice(0, -1))
      else if (/^[a-z0-9]$/i.test(key)) setRebus(r => (r! + key).toUpperCase().slice(0, 10))
      else return false
      return true
    }
    if (/^[a-z]$/i.test(key)) {
      if (!solved) update(s => typeEntry(s, puzzle, key))
    } else if (key === "Backspace" || key === "Delete") {
      if (!solved) update(s => backspace(s, puzzle))
    } else if (key === "ArrowUp") update(s => arrow(s, puzzle, -1, 0))
    else if (key === "ArrowDown") update(s => arrow(s, puzzle, 1, 0))
    else if (key === "ArrowLeft") update(s => arrow(s, puzzle, 0, -1))
    else if (key === "ArrowRight") update(s => arrow(s, puzzle, 0, 1))
    else if (key === "Tab" || key === "Enter") update(s => nextClue(s, puzzle, shift ? -1 : 1))
    else if (key === " ") update(s => toggleDirection(s, puzzle))
    else if (key === "Escape" || key === "Rebus") startRebus()
    else return false
    return true
  }

  useKeydown(event => {
    // Let native toolbar controls keep their Tab, Space and Enter behavior.
    if (
      (event.key === "Tab" || event.key === "Enter" || event.key === " ") &&
      (event.target as HTMLElement | null)?.closest("button, [role='switch']")
    )
      return
    if (handleKey(event.key, event.shiftKey)) event.preventDefault()
  })

  const clueBar = (
    <ClueBar
      text={clue && <ClueText clue={clue} />}
      onPrevious={() => update(s => nextClue(s, puzzle, -1))}
      onNext={() => update(s => nextClue(s, puzzle, 1))}
      onToggle={() => update(s => toggleDirection(s, puzzle))}
    />
  )

  return (
    <div className="flex h-full flex-col">
      {toolbar &&
        createPortal(
          <div className="ml-auto flex items-center gap-2">
            {/* Touch screens have a rebus key on the on-screen keyboard instead. */}
            <Button
              variant={rebus === undefined ? "ghost" : "default"}
              aria-label={rebus === undefined ? "Enter rebus" : "Save rebus"}
              aria-pressed={rebus !== undefined}
              disabled={locked}
              title={rebus === undefined ? "Rebus (Esc)" : "Save rebus (Enter); cancel (Esc)"}
              className="min-h-10 pointer-coarse:hidden"
              onClick={event => {
                if (rebus === undefined) startRebus()
                else commitRebus()
                event.currentTarget.blur()
              }}
            >
              {rebus === undefined ? "Rebus" : "Done"}
            </Button>
            <Popover.Root>
              <Popover.Trigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-10"
                    aria-label="Help"
                    title="Help"
                  />
                }
              >
                <IconLifebuoy className="size-6" />
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner side="bottom" align="end" sideOffset={4}>
                  <Popover.Popup className="bg-popover text-popover-foreground rounded-xl border p-1 shadow-lg outline-none">
                    <label className="hover:bg-muted flex min-h-10 cursor-pointer items-center justify-between gap-6 rounded-lg px-3 text-sm">
                      Autocheck
                      <Switch
                        checked={progress.autocheck ?? false}
                        disabled={solved}
                        onCheckedChange={changeAutocheck}
                      />
                    </label>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
            <Button
              variant="ghost"
              size="icon"
              className="size-10"
              aria-label="Stats"
              title="Stats"
              onClick={() => setStatsOpen(true)}
            >
              <IconChartBar className="size-6" />
            </Button>
            <UndoButtons
              onUndo={undo}
              onRedo={redo}
              canUndo={!solved && history.canUndo}
              canRedo={!solved && history.canRedo}
            />
          </div>,
          toolbar,
        )}
      <Panel open={statsOpen} title="Stats" flush onClose={() => setStatsOpen(false)}>
        {/* Herb's xword-stats app charts every solve time from his NYT account, opened on this puzzle's day of the week. */}
        {statsOpen && (
          <iframe
            src={`${XWORD_STATS_URL}/?day=${isoWeekday(puzzle.date)}`}
            title="Crossword solve times"
            className="block h-full w-full border-0 sm:h-[75svh]"
          />
        )}
      </Panel>

      <div className="flex min-h-0 flex-1 flex-col pointer-coarse:landscape:flex-row">
        <div className="mx-auto flex min-h-0 w-full max-w-7xl min-w-0 flex-1 flex-col gap-4 md:pointer-fine:flex-row md:pointer-fine:p-4">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col md:pointer-fine:gap-3">
            {!touch && clueBar}
            <div
              className="grid min-h-0 flex-1 content-start justify-items-center p-2 md:p-0"
              style={{ containerType: "size" }}
            >
              <CrosswordGrid
                puzzle={puzzle}
                state={progress}
                rebus={rebus}
                overlay={(solved && puzzle.overlays?.afterSolve) || puzzle.overlays?.beforeStart}
                shaking={shaking}
                onShakeEnd={() => setShaking(false)}
                onRebus={startRebus}
                onCell={cell => {
                  commitRebus()
                  update(s => selectCell(s, puzzle, cell))
                }}
              />
            </div>
            {/* Always takes its room, so a message doesn't move or shrink the grid. */}
            <div className="flex h-12 shrink-0 items-center justify-center px-4">
              {solved ? (
                <SolvedMessage seconds={progress.elapsed} />
              ) : (
                full && (
                  <p className="text-muted-foreground text-center text-sm">
                    The grid is full, but something isn’t right yet.
                  </p>
                )
              )}
            </div>
            <p className="text-muted-foreground hidden truncate text-xs md:pointer-fine:block">
              {puzzle.title && <span className="font-semibold">{puzzle.title} · </span>}
              By {puzzle.constructors.join(" and ")} · Edited by {puzzle.editor}
            </p>
          </div>
          <aside className="hidden min-h-0 md:w-72 md:flex-col lg:w-[34rem] md:pointer-fine:flex">
            <ClueLists
              puzzle={puzzle}
              entries={progress.entries}
              active={clue?.id}
              crossing={crossing?.id}
              onClue={c => {
                commitRebus()
                update(s => ({
                  ...s,
                  direction: c.direction,
                  cursor: c.cells.find(cell => !s.entries[cell]) ?? c.cells[0],
                }))
              }}
            />
          </aside>
        </div>

        {/* On touch screens the clue sits right above the keyboard, as in the NYT app. */}
        <div className="flex flex-col pointer-coarse:landscape:w-[45%] pointer-coarse:landscape:shrink-0 pointer-coarse:landscape:self-end pointer-fine:hidden">
          {touch && clueBar}
          <OnScreenKeyboard
            rebus={rebus !== undefined}
            disabled={solved}
            onKey={key => handleKey(key)}
          />
        </div>
      </div>
    </div>
  )
}

/** The current clue, with buttons to move between clues; tapping it switches direction. */
function ClueBar({ text, onPrevious, onNext, onToggle }: ClueBarProps) {
  return (
    <div
      role="group"
      aria-label="Current clue"
      className="flex min-h-14 items-stretch bg-(--xw-word) text-(--xw-highlight-foreground) md:pointer-fine:rounded-lg"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Previous clue"
        className={ARROW_CLASSES}
        onClick={onPrevious}
      >
        <IconChevronLeft className="size-5" />
      </button>
      <button
        type="button"
        tabIndex={-1}
        onClick={onToggle}
        className="flex flex-1 items-center py-2 text-left text-sm leading-snug md:text-base"
      >
        <span className="line-clamp-3">{text}</span>
      </button>
      <button
        type="button"
        tabIndex={-1}
        aria-label="Next clue"
        className={ARROW_CLASSES}
        onClick={onNext}
      >
        <IconChevronRight className="size-5" />
      </button>
    </div>
  )
}

/** A date's day of the week as xword-stats numbers them, from 1 (Monday) to 7 (Sunday). */
function isoWeekday(
  /** Date as YYYY-MM-DD. */
  date: string,
) {
  return new Date(`${date}T12:00:00Z`).getUTCDay() || 7
}

// CONSTANTS

/** The clue bar's arrows are wide, so a thumb aiming for one doesn't land on the clue and switch direction. */
const ARROW_CLASSES = "flex w-14 shrink-0 items-center justify-center"

/** Herb's xword-stats app, which charts his crossword solve times. */
const XWORD_STATS_URL = "https://xword-stats-2.vercel.app"

// TYPES

type ClueBarProps = {
  /** Clue text. */
  text?: React.ReactNode
  /** Go to the previous clue. */
  onPrevious: () => void
  /** Go to the next clue. */
  onNext: () => void
  /** Switch direction. */
  onToggle: () => void
}

type Props = {
  /** The puzzle. */
  puzzle: CrosswordPuzzle
  /** The NYT-S cookie value saved on this device, for syncing progress. */
  token: string
  /** Header element to render the puzzle controls into. */
  toolbar: HTMLElement | null
}

import type { CrosswordMark, CrosswordSolve, Direction } from "@/types"

/** A crossword in progress. */
export type CrosswordState = {
  /** What the solver typed in each square, uppercase; empty for none. */
  entries: string[]
  /** Check and reveal marks for each square. */
  marks: (Mark | null)[]
  /** The selected square. */
  cursor: number
  /** The direction being typed. */
  direction: Direction
  /** Whether new entries are checked immediately; absent in older saves. */
  autocheck?: boolean
  /** Whether the solver has had any help: autocheck, checking or revealing. */
  usedAid?: boolean
}

/** Saved crossword progress: the state, plus the clock and what NYT records about the solve. */
export type CrosswordProgress = CrosswordState & {
  /** Seconds spent. */
  elapsed: number
  /** When the puzzle was first solved; absent until then, and in older saves. */
  firstSolve?: CrosswordSolve
  /** When the entries or marks last changed, in Unix seconds; absent in older saves. */
  updated?: number
}

/** What undo and redo go back and forward to: the letters, their marks and where the cursor was. */
export type UndoStep = Pick<CrosswordState, "entries" | "marks" | "cursor" | "direction">

/** A mark left by checking or revealing. */
export type Mark = CrosswordMark

/** How much to check, reveal or clear. */
export type Scope = "square" | "word" | "puzzle"

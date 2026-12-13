import type { CrosswordPuzzle } from "@/types"
import { setAutocheck } from "./setAutocheck"
import type { CrosswordState, UndoStep } from "./types"

/** Go back or forward to a recorded grid, checking its letters if autocheck is on now. */
export function restoreStep(
  /** Current state. */
  state: CrosswordState,
  /** The puzzle. */
  puzzle: CrosswordPuzzle,
  /** The grid to go to. */
  step: UndoStep,
): CrosswordState {
  const restored = { ...state, ...step }
  return state.autocheck ? setAutocheck(restored, puzzle, true) : restored
}

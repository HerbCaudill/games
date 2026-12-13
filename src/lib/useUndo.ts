import { usePersistentState } from "./usePersistentState"

/**
 * Undo and redo for a value held elsewhere. Make changes through `change`, or call `record` just
 * before changing the value some other way. Each key keeps its own history in localStorage, so it
 * is still there when the player comes back.
 */
export function useUndo<T>(
  /** Which history to use, such as one per board. Saved under `undo:<key>`. */
  key: string,
  /** The current value. */
  value: T,
  /** Replace the value with a change. */
  set: (value: T) => void,
  /** Go back or forward to a recorded value, when that takes more than setting it. */
  restore: (value: T) => void = set,
) {
  const [{ past, future }, save] = usePersistentState<History<T>>(`undo:${key}`, () => ({
    past: [],
    future: [],
  }))

  /** Note the current value as the one to go back to, ahead of a change. */
  const record = () => save(h => ({ past: [...h.past, value], future: [] }))

  return {
    record,
    /** Replace the value, recording the change so it can be undone. */
    change: (next: T) => {
      record()
      set(next)
    },
    /** Go back to the value before the last change. */
    undo: () => {
      if (!past.length) return
      save({ past: past.slice(0, -1), future: [value, ...future] })
      restore(past[past.length - 1])
    },
    /** Reapply the last undone change. */
    redo: () => {
      if (!future.length) return
      save({ past: [...past, value], future: future.slice(1) })
      restore(future[0])
    },
    canUndo: past.length > 0,
    canRedo: future.length > 0,
  }
}

// TYPES

/** Values before and after the current one, nearest last and first. */
type History<T> = { past: T[]; future: T[] }

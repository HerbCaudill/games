import { applyPatch } from "./applyPatch"
import { diffValue, type Patch } from "./diffValue"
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
  const [saved, setSaved] = usePersistentState<SavedHistory<T>>(`undo:${key}`, () => EMPTY)
  const { past, future } = decode(saved)
  const save = (update: (history: History<T>) => History<T>) =>
    setSaved(s => encode(update(decode(s)), s))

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
      save(() => ({ past: past.slice(0, -1), future: [value, ...future] }))
      restore(past[past.length - 1])
    },
    /** Reapply the last undone change. */
    redo: () => {
      if (!future.length) return
      save(() => ({ past: [...past, value], future: future.slice(1) }))
      restore(future[0])
    },
    canUndo: past.length > 0,
    canRedo: future.length > 0,
  }
}

/**
 * Save a history as its first value and the changes from each value to the next, so it takes
 * little room. Changes between values the history had before are reused rather than worked out again.
 */
function encode<T>(
  /** The history. */
  history: History<T>,
  /** How it was saved before this step. */
  before: SavedHistory<T>,
): SavedHistory<T> {
  const values = [...history.past, ...history.future]
  if (!values.length) return EMPTY
  const previous = decode(before)
  const old = [...previous.past, ...previous.future]
  // A step only adds or drops values where past meets future, so both ends are usually as before.
  let head = 0
  while (head < values.length && head < old.length && values[head] === old[head]) head++
  let tail = 0
  while (
    tail < values.length - head &&
    tail < old.length - head &&
    values[values.length - 1 - tail] === old[old.length - 1 - tail]
  )
    tail++
  const shift = old.length - values.length
  const changes = values
    .slice(1)
    .map((value, i) =>
      i + 1 < head
        ? before.changes[i]
        : i >= values.length - tail
          ? before.changes[i + shift]
          : (diffValue(values[i], value) ?? {}),
    )
  const saved = { start: values[0], changes, past: history.past.length }
  decoded.set(saved, history)
  return saved
}

/** Rebuild a saved history's values, reusing the result for the same saved history. */
function decode<T>(
  /** The saved history. */
  saved: SavedHistory<T>,
): History<T> {
  const known = decoded.get(saved)
  if (known) return known as History<T>
  const values: T[] = "start" in saved ? [saved.start as T] : []
  for (const change of saved.changes) values.push(applyPatch(values[values.length - 1], change))
  const history = { past: values.slice(0, saved.past), future: values.slice(saved.past) }
  decoded.set(saved, history)
  return history
}

// CONSTANTS

const EMPTY: SavedHistory<never> = { changes: [], past: 0 }

// STATE

/** Histories already rebuilt, by the saved history they came from. */
const decoded = new WeakMap<object, History<unknown>>()

// TYPES

/** Values before and after the current one, nearest last and first. */
type History<T> = { past: T[]; future: T[] }

/** A history as saved: its first value, then the changes to each later one, and how many come before the current value. */
type SavedHistory<T> = { start?: T; changes: Patch[]; past: number }

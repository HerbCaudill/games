import type { GameId } from "@/types"
import { puzzleKey } from "./puzzleKey"
import { readStored } from "./readStored"

/**
 * Free up storage by dropping caches the app can do without: local copies of puzzles, Spelling Bee
 * hints and stats, and undo history, for puzzles dated before the days kept, along with puzzle
 * copies and undo history saved in older formats. Progress, status and time are always kept.
 */
export function pruneStorage(
  /** Today's date as YYYY-MM-DD. */
  today: string,
  /** How many days before today to keep caches for. */
  keepDays = CACHE_DAYS,
) {
  const oldest = new Date(Date.parse(today) - keepDays * DAY_MS).toISOString().slice(0, 10)
  try {
    for (const key of Object.keys(localStorage))
      if (isStale(key, oldest)) localStorage.removeItem(key)
  } catch {
    // Storage is blocked, so there's nothing to free.
  }
}

/** Whether a storage key holds a cache that is too old, or in a format the app no longer reads. */
function isStale(
  /** Storage key. */
  key: string,
  /** The earliest puzzle date to keep, as YYYY-MM-DD. */
  oldest: string,
) {
  const [kind, game] = key.split(":")
  if (!CACHES.includes(kind)) return false
  const date = key.match(/\d{4}-\d{2}-\d{2}/)?.[0]
  if (date && date < oldest) return true
  if (kind === "puzzle") return !date || key !== puzzleKey(game as GameId, date)
  // Undo history used to keep a whole copy of the puzzle for every step.
  if (kind === "undo") return "future" in (readStored<object>(key) ?? {})
  return false
}

// CONSTANTS

/** Storage key prefixes for data that can be fetched again or done without. */
const CACHES = ["puzzle", "hints", "stats", "undo"]

/** How many days of caches to keep: Spelling Bee's feed only reaches back to last week. */
const CACHE_DAYS = 14

const DAY_MS = 24 * 60 * 60 * 1000

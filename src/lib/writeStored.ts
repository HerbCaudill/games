import { nytToday } from "./nytToday"
import { pruneStorage } from "./pruneStorage"

/** Write a JSON value to localStorage, making room if storage is full, and ignoring storage that is blocked. */
export function writeStored(
  /** Storage key. */
  key: string,
  /** Value to store. */
  value: unknown,
) {
  const json = JSON.stringify(value)
  try {
    localStorage.setItem(key, json)
  } catch {
    // Storage may be full: drop earlier days' caches and try once more.
    try {
      pruneStorage(nytToday(), 0)
      localStorage.setItem(key, json)
    } catch {
      // Progress still works for this visit; it just won't survive a reload.
    }
  }
}

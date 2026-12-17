import { useEffect } from "react"
import { unsavedHolds } from "./unsavedHolds"

/**
 * Keep app updates from reloading the page while a component holds work only in memory, such as a
 * half-typed word, that a reload would lose. Progress saved to localStorage needs no hold.
 */
export function useUnsavedWork(
  /** Whether the component has work a reload would lose. */
  unsaved: boolean,
) {
  useEffect(() => {
    if (!unsaved) return
    const hold = {}
    unsavedHolds.add(hold)
    return () => {
      unsavedHolds.delete(hold)
    }
  }, [unsaved])
}

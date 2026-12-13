import { useKeydown } from "./useKeydown"

/** Undo with ⌘Z (Ctrl+Z off the Mac) and redo with ⇧⌘Z (Ctrl+Shift+Z). */
export function useUndoKeys(
  /** Go back a step. */
  undo: () => void,
  /** Go forward a step. */
  redo: () => void,
  /** Whether undoing is allowed now; when it isn't, the keys still do nothing else. */
  enabled = true,
) {
  useKeydown(
    event => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== "z")
        return
      event.preventDefault()
      if (!enabled) return
      if (event.shiftKey) redo()
      else undo()
    },
    { withModifiers: true },
  )
}

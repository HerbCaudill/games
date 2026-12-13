import { IconArrowBackUp, IconArrowForwardUp } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"

/**
 * Redo and undo buttons for a game's toolbar. A click lets go of focus, so Enter and Space go back
 * to the game rather than pressing the button again.
 */
export function UndoButtons(
  /** The component props. */
  { onUndo, onRedo, canUndo, canRedo }: Props,
) {
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="size-10"
        aria-label="Redo"
        title="Redo (⇧⌘Z)"
        disabled={!canRedo}
        onClick={event => {
          onRedo()
          event.currentTarget.blur()
        }}
      >
        <IconArrowForwardUp className="size-6" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="size-10"
        aria-label="Undo"
        title="Undo (⌘Z)"
        disabled={!canUndo}
        onClick={event => {
          onUndo()
          event.currentTarget.blur()
        }}
      >
        <IconArrowBackUp className="size-6" />
      </Button>
    </>
  )
}

type Props = {
  /** Go back a step. */
  onUndo: () => void
  /** Go forward a step. */
  onRedo: () => void
  /** Whether there's a step to go back to. */
  canUndo: boolean
  /** Whether there's a step to go forward to. */
  canRedo: boolean
}

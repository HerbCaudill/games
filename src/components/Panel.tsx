import { IconX } from "@tabler/icons-react"
import { useEffect, useRef, type ReactNode } from "react"
import { cn } from "@/lib/utils"
import { Button } from "./ui/button"

/** A modal panel: full screen on phones, a centered card on wider screens. */
export function Panel(
  /** The component props. */
  { open, title, count, actions, onClose, flush = false, children }: Props,
) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={onClose}
      onClick={event => {
        if (event.target === dialog.current) onClose()
      }}
      className="bg-background text-foreground m-0 h-full max-h-none w-full max-w-none p-0 backdrop:bg-black/40 sm:m-auto sm:h-auto sm:max-h-[85svh] sm:w-[min(36rem,calc(100vw-2rem))] sm:rounded-xl sm:border sm:shadow-xl"
    >
      <div className="flex h-full flex-col sm:max-h-[85svh]">
        <header className="flex shrink-0 items-center gap-2 border-b px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
          <h2 className="flex-1 font-semibold">
            {title}
            {count !== undefined && (
              <span className="text-muted-foreground ml-1 text-sm font-normal tabular-nums">
                {" "}
                {count}
              </span>
            )}
          </h2>
          {actions}
          <Button
            variant="ghost"
            size="icon"
            className="size-10"
            aria-label="Close"
            onClick={onClose}
          >
            <IconX className="size-6" />
          </Button>
        </header>
        <div
          className={cn(
            "min-h-0 flex-1 overflow-auto",
            flush
              ? "pb-[env(safe-area-inset-bottom)]"
              : "p-4 pb-[max(1rem,env(safe-area-inset-bottom))]",
          )}
        >
          {open && children}
        </div>
      </div>
    </dialog>
  )
}

type Props = {
  /** Whether the panel is showing. */
  open: boolean
  /** Its heading. */
  title: string
  /** Number of items shown, beside the heading. */
  count?: number
  /** Controls that stay beside the close button while the content scrolls. */
  actions?: ReactNode
  /** Called when the panel asks to close, by its button, Escape or a click outside. */
  onClose: () => void
  /** Whether its content runs to the edges, for something with its own margins. */
  flush?: boolean
  /** What it shows; rendered only while open. */
  children: ReactNode
}

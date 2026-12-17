import { IconChevronLeft } from "@tabler/icons-react"
import type { CSSProperties } from "react"
import type { GameInfo } from "@/constants"
import { navigate } from "@/lib/navigate"
import { ShortcutsButton } from "./ShortcutsButton"
import { Button } from "./ui/button"

/** Keep the same opaque header on screen so iOS can follow its color during navigation. */
export function AppHeader(
  /** The component props. */
  { game, home, setToolbar }: Props,
) {
  return (
    <header
      className={game ? "app-header app-header-game" : "app-header app-header-bare"}
      style={
        {
          "--header-background": game?.color,
          ...(game?.reversed && { "--foreground": "#ffffff" }),
        } as CSSProperties
      }
    >
      {game ? (
        <div className="game-toolbar">
          <Button
            variant="ghost"
            size="icon"
            className="size-10"
            aria-label="All games"
            title="All games"
            onClick={() => navigate(home)}
          >
            <IconChevronLeft className="size-7" stroke={2.5} />
          </Button>
          <h1 className="sr-only">{game.name}</h1>
          {/* Each game puts its own controls here. */}
          <div ref={setToolbar} className="flex min-w-0 flex-1 items-center gap-2" />
          <ShortcutsButton context={game.id} />
        </div>
      ) : (
        <h1 className="sr-only">Games</h1>
      )}
    </header>
  )
}

type Props = {
  /** The open game, or undefined on the menu. */
  game: GameInfo | undefined
  /** Menu URL for the selected date. */
  home: string
  /** Give each game a place to render its controls. */
  setToolbar: (element: HTMLDivElement | null) => void
}

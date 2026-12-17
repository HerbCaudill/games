import { useState } from "react"
import { AppHeader } from "./components/AppHeader"
import { GameScreen } from "./components/GameScreen"
import { Home } from "./components/Home"
import { CompletionCelebration } from "./components/CompletionCelebration"
import { Welcome } from "./components/Welcome"
import { GAMES } from "./constants"
import { usePrefetchHints } from "./games/spelling-bee/usePrefetchHints"
import { nytToday } from "./lib/nytToday"
import { usePersistentState } from "./lib/usePersistentState"
import { useRoute } from "./lib/useRoute"

/** Route between the game menu and each game. */
export function App(
  /** No external configuration. */
  _props: Props,
) {
  const { path, params } = useRoute()
  const today = nytToday()
  const date = params.get("date") ?? today
  const game = GAMES.find(g => path === `/${g.id}`)
  const [token, setToken] = usePersistentState("nyt-token", () => "")
  const [toolbar, setToolbar] = useState<HTMLElement | null>(null)
  usePrefetchHints(token)
  if (!token) return <Welcome onToken={setToken} />
  return (
    <>
      <div className="app-shell" data-game={game?.id}>
        <AppHeader
          game={game}
          home={date === today ? "/" : `/?date=${date}`}
          setToolbar={setToolbar}
        />
        {game ? (
          <GameScreen game={game} date={date} toolbar={toolbar} token={token} onToken={setToken} />
        ) : (
          <Home date={date} isToday={date === today} />
        )}
      </div>
      <CompletionCelebration />
    </>
  )
}

type Props = Record<string, never>

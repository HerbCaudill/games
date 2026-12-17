import type { GameInfo } from "@/constants"
import { Connections } from "@/games/connections/Connections"
import { Crossword } from "@/games/crossword/Crossword"
import { LetterBoxed } from "@/games/letter-boxed/LetterBoxed"
import { Pips } from "@/games/pips/Pips"
import { SpellingBee } from "@/games/spelling-bee/SpellingBee"
import { usePuzzle } from "@/lib/usePuzzle"
import type { GameId, PuzzleFor } from "@/types"
import { TokenForm } from "./TokenForm"

/** A game with its loading and error states. */
export function GameScreen(
  /** The component props. */
  { game, date, toolbar, token, onToken }: Props,
) {
  const load = usePuzzle(game.id, date, token)
  return (
    <main className="app-content">
      {load.status === "loading" && (
        <p className="text-muted-foreground p-8 text-center">Loading…</p>
      )}
      {load.status === "error" && (
        <p className="text-destructive p-8 text-center">Couldn’t load the puzzle: {load.message}</p>
      )}
      {load.status === "needs-token" && <TokenForm message={load.message} onSave={onToken} />}
      {load.status === "ready" && (
        <GameBody game={game.id} puzzle={load.data} date={date} token={token} toolbar={toolbar} />
      )}
    </main>
  )
}

/** The game itself; keyed by date so each puzzle starts with fresh component state. */
function GameBody({ game, puzzle, date, token, toolbar }: GameBodyProps) {
  switch (game) {
    case "crossword":
      return (
        <Crossword
          key={date}
          puzzle={puzzle as PuzzleFor["crossword"]}
          token={token}
          toolbar={toolbar}
        />
      )
    case "pips":
      return <Pips key={date} puzzle={puzzle as PuzzleFor["pips"]} toolbar={toolbar} />
    case "spelling-bee":
      return (
        <SpellingBee
          key={date}
          puzzle={puzzle as PuzzleFor["spelling-bee"]}
          token={token}
          toolbar={toolbar}
        />
      )
    case "connections":
      return <Connections key={date} puzzle={puzzle as PuzzleFor["connections"]} token={token} />
    case "letter-boxed":
      return (
        <LetterBoxed key={date} puzzle={puzzle as PuzzleFor["letter-boxed"]} toolbar={toolbar} />
      )
  }
}

type GameBodyProps = {
  /** The game. */
  game: GameId
  /** Its puzzle. */
  puzzle: PuzzleFor[GameId]
  /** Puzzle date as YYYY-MM-DD. */
  date: string
  /** The NYT-S cookie value saved on this device. */
  token: string
  /** Header element a game can render its controls into. */
  toolbar: HTMLElement | null
}

type Props = {
  /** The game. */
  game: GameInfo
  /** Puzzle date as YYYY-MM-DD. */
  date: string
  /** Place in the shared header for this game's controls. */
  toolbar: HTMLElement | null
  /** The NYT-S cookie value saved on this device. */
  token: string
  /** Save a new token, when NYT rejects the saved one. */
  onToken: (token: string) => void
}

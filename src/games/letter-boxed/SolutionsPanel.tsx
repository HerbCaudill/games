import { IconCircleCheckFilled, IconStarFilled } from "@tabler/icons-react"
import { useMemo, useState } from "react"
import { Panel } from "@/components/Panel"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { usePersistentState } from "@/lib/usePersistentState"
import { cn } from "@/lib/utils"
import type { LetterBoxedPuzzle } from "@/types"
import { twoWordSolutions } from "./logic/twoWordSolutions"
import { WordChain } from "./WordChain"

/** Two-word solutions, filtered by the words the player has hidden for this puzzle. */
export function SolutionsPanel(
  /** The component props. */
  { open, onClose, puzzle, history, solved }: Props,
) {
  const solutions = useMemo(() => twoWordSolutions(puzzle), [puzzle])
  const [hiddenWords, setHiddenWords] = usePersistentState<string[]>(
    `hidden:letter-boxed:${puzzle.date}`,
    () => [],
  )
  const [revealed, setRevealed] = useState(false)
  const [showAll, setShowAll] = useState(false)
  // Save each tap immediately, but keep its rows mounted until they finish fading.
  const [exits, setExits] = useState<Exit[]>([])
  const filters = hiddenWords.filter(word => !exits.some(exit => exit.word === word))
  const showing = open && (solved || revealed)
  const hasHiddenWords = hiddenWords.length > 0
  const visible =
    !showing || showAll || !filters.length
      ? solutions
      : solutions.filter(
          ([first, second]) => !filters.some(word => first.includes(word) || second.includes(word)),
        )

  const nyt = puzzle.solution.join(" ")
  const found = new Set(history.map(words => words.join(" ")))
  const guessed = new Set(history.flat())

  /** Tap a struck-through word in the full list to restore it everywhere. */
  const toggleWord = (
    /** Word shared by one or more solutions. */
    word: string,
    /** The solution the player tapped. */
    source: string,
  ) => {
    if (hiddenWords.includes(word)) {
      setHiddenWords(hiddenWords.filter(other => other !== word))
      if (hiddenWords.length === 1) setShowAll(false)
      return
    }
    setHiddenWords([...hiddenWords, word])
    if (!showAll && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      setExits(current => [...current, { word, source }])
  }

  /** Keep each word's tap target as tall as its row. */
  const renderWord = (
    /** One word of the solution. */
    word: string,
    /** The key of the solution containing it. */
    key: string,
    /** The tap removing this row, if any. */
    exit?: Exit,
  ) => {
    const hidden = hiddenWords.includes(word)
    const strike = exit && word.includes(exit.word)
    return (
      <button
        className={cn(
          "hover:text-foreground -mx-1 cursor-pointer rounded px-1 py-2",
          !guessed.has(word) && "text-foreground/30",
          showAll && hidden && "line-through",
          strike && "letter-boxed-strike",
          exit?.source === key && exit.word === word && "letter-boxed-tapped",
        )}
        title={hidden ? "Restore solutions with this word" : "Hide solutions with this word"}
        aria-pressed={hidden}
        disabled={!!exit}
        onClick={() => toggleWord(word, key)}
      >
        {word}
      </button>
    )
  }

  return (
    <Panel
      open={open}
      title="Solutions"
      count={visible.length}
      onClose={() => {
        setRevealed(false)
        setShowAll(false)
        setExits([])
        onClose()
      }}
      actions={
        showing &&
        hasHiddenWords && (
          <label className="flex h-10 cursor-pointer items-center gap-2 text-sm">
            Show all
            <Switch
              checked={showAll}
              onCheckedChange={checked => {
                setExits([])
                setShowAll(checked)
              }}
            />
          </label>
        )
      }
    >
      {!showing ? (
        <div className="flex justify-center py-8">
          <Button variant="outline" onClick={() => setRevealed(true)}>
            Show solutions
          </Button>
        </div>
      ) : !visible.length && hasHiddenWords ? (
        <p className="text-muted-foreground text-sm">All solutions are hidden.</p>
      ) : (
        <ul className="divide-y text-sm">
          {visible.map(words => {
            const key = words.join(" ")
            const exit = exits.find(tap => words.some(word => word.includes(tap.word)))
            return (
              <li
                key={key}
                className={cn("flex items-center gap-3 px-1", exit && "letter-boxed-exit")}
                onAnimationEnd={event => {
                  if (exit?.source === key && event.target === event.currentTarget)
                    setExits(current => current.filter(tap => tap !== exit))
                }}
              >
                {/* A fixed slot, so the words line up whether or not a row is marked. */}
                <span className="size-5 shrink-0">
                  {found.has(key) && (
                    <IconCircleCheckFilled
                      className="size-5 text-(--solved)"
                      aria-label="You found this"
                      role="img"
                    />
                  )}
                </span>
                <WordChain words={words} renderWord={word => renderWord(word, key, exit)} />
                {key === nyt && (
                  <IconStarFilled
                    className="size-4 shrink-0 text-(--star)"
                    aria-label="NYT’s solution"
                    role="img"
                  />
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}

type Exit = {
  /** Word whose matches are leaving the list. */
  word: string
  /** The tapped pair starts the strike and signals when the whole group has faded. */
  source: string
}

type Props = {
  /** Whether the panel is open. */
  open: boolean
  /** Return to the game. */
  onClose: () => void
  /** The puzzle. */
  puzzle: LetterBoxedPuzzle
  /** Chains tried so far, to mark the solutions and words already found. */
  history: string[][]
  /** Whether the puzzle is solved, so the solutions can show without asking. */
  solved: boolean
}

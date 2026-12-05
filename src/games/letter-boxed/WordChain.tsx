import { Fragment } from "react"
import { cn } from "@/lib/utils"

/** A chain of words with faint dashes between them. */
export function WordChain(
  /** The component props. */
  { words, guessed }: Props,
) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1 font-mono tracking-wide">
      {words.map((word, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="font-bold opacity-20">–</span>}
          <span className={cn(guessed && !guessed.has(word) && "text-muted-foreground")}>
            {word}
          </span>
        </Fragment>
      ))}
    </span>
  )
}

type Props = {
  /** The words, in order. */
  words: string[]
  /** Words the player has guessed. When given, the other words are grayed out. */
  guessed?: Set<string>
}

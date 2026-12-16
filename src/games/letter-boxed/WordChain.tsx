import { Fragment, type ReactNode } from "react"

/** A chain of words with faint dashes between them. */
export function WordChain(
  /** The component props. */
  { words, renderWord }: Props,
) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1 font-mono tracking-wide">
      {words.map((word, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="font-bold opacity-20">–</span>}
          {renderWord ? renderWord(word) : <span>{word}</span>}
        </Fragment>
      ))}
    </span>
  )
}

type Props = {
  /** The words, in order. */
  words: string[]
  /** Replace the plain words with controls in the solutions panel. */
  renderWord?: (word: string) => ReactNode
}

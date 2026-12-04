import { formatDuration } from "@/lib/formatDuration"
import { SolvedPill } from "./SolvedPill"

/** The message every game shows once its puzzle is solved: how long it took, and maybe a detail. */
export function SolvedMessage(
  /** The component props. */
  { seconds, detail }: Props,
) {
  return (
    <SolvedPill>
      Solved in {formatDuration(seconds)}
      {detail && <span className="text-muted-foreground font-normal"> · {detail}</span>}
    </SolvedPill>
  )
}

type Props = {
  /** Seconds the puzzle took. */
  seconds: number
  /** A short note about how it went, such as "Perfect". */
  detail?: string
}

import { IconCircleCheckFilled } from "@tabler/icons-react"
import type { ReactNode } from "react"

/** A pill with a green check, for news that something is solved. */
export function SolvedPill(
  /** The component props. */
  { children }: Props,
) {
  return (
    <div
      role="status"
      data-solved-message
      className="bg-card text-foreground animate-in fade-in motion-safe:zoom-in-90 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold whitespace-nowrap shadow-sm duration-300"
    >
      <IconCircleCheckFilled className="size-5 text-(--solved)" aria-hidden="true" />
      <span>{children}</span>
    </div>
  )
}

type Props = {
  /** What was solved and how long it took. */
  children: ReactNode
}

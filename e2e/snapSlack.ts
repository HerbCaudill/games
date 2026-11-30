import type { Page } from "@playwright/test"
import { SNAP } from "../src/games/pips/logic/constants"

/** How far, in pixels, snapping can move a dropped domino: half a grid step each way. */
export async function snapSlack(
  /** The page. */
  page: Page,
) {
  const cell = page.getByRole("gridcell", { name: "Row 1, column 1", exact: true })
  const step = (await cell.boundingBox())!.width * SNAP
  return Math.hypot(step / 2, step / 2) + 1
}

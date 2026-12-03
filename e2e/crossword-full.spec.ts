import { expect, test, type Locator, type Page } from "@playwright/test"
import { mockApi } from "./mockApi"

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await page.emulateMedia({ reducedMotion: "no-preference" })
})

test("shakes the grid no when the last square is filled and something is wrong", async ({
  page,
  isMobile,
}) => {
  await page.goto("/crossword?date=2026-11-16")
  const grid = page.getByRole("grid", { name: "Crossword grid" })
  await expect(grid).toBeVisible()
  await type(page, "CATWETO", isMobile)
  expect(await animations(grid)).toEqual([])
  await type(page, "X", isMobile)
  await expect.poll(() => animations(grid)).toEqual(["shake"])
  await expect(page.getByText("The grid is full, but something isn’t right yet.")).toBeVisible()

  // Opening a grid that is already full and wrong doesn't shake it.
  await page.reload()
  await expect(grid).toBeVisible()
  expect(await animations(grid)).toEqual([])
})

/** Type letters with the physical keyboard, or the on-screen one on touch screens. */
async function type(
  /** The page. */
  page: Page,
  /** Letters to type. */
  letters: string,
  /** Whether to use the on-screen keyboard. */
  isMobile: boolean,
) {
  for (const letter of letters)
    if (isMobile)
      await page.getByRole("button", { name: letter, exact: true }).dispatchEvent("pointerdown")
    else await page.keyboard.press(letter)
}

/** The names of the CSS animations running on an element. */
function animations(
  /** The element. */
  element: Locator,
) {
  return element.evaluate(el =>
    el.getAnimations().map(a => (a as CSSAnimation).animationName ?? a.id),
  )
}

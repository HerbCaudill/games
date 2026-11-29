import { expect, test, type Page } from "@playwright/test"
import { mockApi } from "./mockApi"

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await page.goto("/connections")
})

test("dragging a tile onto another swaps them, without selecting, and the order stays", async ({
  page,
}) => {
  await drag(page, "APPLE", "DOG")
  await expect
    .poll(() => tileOrder(page))
    .toEqual(
      "DOG RED CAT SAW PEAR BLUE APPLE AXE PLUM GREEN FISH AWL FIG PINK BIRD FILE".split(" "),
    )
  await expect(page.getByRole("button", { name: "APPLE", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  )
  await page.reload()
  await expect
    .poll(() => tileOrder(page))
    .toEqual(
      "DOG RED CAT SAW PEAR BLUE APPLE AXE PLUM GREEN FISH AWL FIG PINK BIRD FILE".split(" "),
    )
})

test("a tile dropped off the board goes back where it was", async ({ page }) => {
  const before = await tileOrder(page)
  const apple = await page.getByRole("button", { name: "APPLE", exact: true }).boundingBox()
  await page.mouse.move(apple!.x + apple!.width / 2, apple!.y + apple!.height / 2)
  await page.mouse.down()
  await page.mouse.move(apple!.x + apple!.width / 2, apple!.y - 200, { steps: 8 })
  await page.mouse.up()
  await expect.poll(() => tileOrder(page)).toEqual(before)
})

/** Drag one word's tile onto another's with the mouse. */
async function drag(
  /** The game page. */
  page: Page,
  /** The word to pick up. */
  from: string,
  /** The word to drop it on. */
  to: string,
) {
  const a = await page.getByRole("button", { name: from, exact: true }).boundingBox()
  const b = await page.getByRole("button", { name: to, exact: true }).boundingBox()
  await page.mouse.move(a!.x + a!.width / 2, a!.y + a!.height / 2)
  await page.mouse.down()
  await page.mouse.move(b!.x + b!.width / 2, b!.y + b!.height / 2, { steps: 8 })
  await page.mouse.up()
}

/** The words on the board, in reading order. */
async function tileOrder(
  /** The game page. */
  page: Page,
) {
  return page
    .getByRole("group", { name: "Words", exact: true })
    .evaluate(grid => [...grid.querySelectorAll("button")].map(tile => tile.textContent))
}

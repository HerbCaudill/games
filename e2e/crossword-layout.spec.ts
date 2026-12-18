import { expect, test } from "@playwright/test"
import { mockApi } from "./mockApi"

test.beforeEach(async ({ page }) => {
  await mockApi(page)
})

test("puts the clue directly above the keyboard on touch screens", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Desktop shows the clue above the grid")
  await page.goto("/crossword")
  const grid = (await page.getByRole("grid", { name: "Crossword grid" }).boundingBox())!
  const clue = (await page.getByRole("group", { name: "Current clue" }).boundingBox())!
  const key = (await page.getByRole("button", { name: "Q", exact: true }).boundingBox())!
  expect(clue.y).toBeGreaterThan(grid.y + grid.height)
  expect(key.y).toBeGreaterThan(clue.y + clue.height)
  expect(key.y - (clue.y + clue.height)).toBeLessThan(40)
})

test("puts large navigation targets between the grid and the direction switch", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "Desktop moves between clues with the keyboard")
  await page.goto("/crossword")
  const grid = (await page.getByRole("grid", { name: "Crossword grid" }).boundingBox())!
  const clue = (await page.getByRole("group", { name: "Current clue" }).boundingBox())!
  for (const name of ["Previous clue", "Next clue"]) {
    const arrow = (await page.getByRole("button", { name }).boundingBox())!
    expect(arrow.y).toBeGreaterThanOrEqual(grid.y + grid.height)
    expect(arrow.y + arrow.height).toBeLessThanOrEqual(clue.y)
    expect(arrow.width).toBeGreaterThanOrEqual(80)
    expect(arrow.height).toBeGreaterThanOrEqual(48)
  }
  await page.getByRole("button", { name: "Next clue" }).tap()
  await expect(page.getByRole("button", { name: "Damp" })).toBeVisible()
  await page.getByRole("button", { name: "Previous clue" }).tap()
  await page.getByRole("button", { name: "Feline" }).tap()
  await expect(page.getByRole("button", { name: "Bovine" })).toBeVisible()
})

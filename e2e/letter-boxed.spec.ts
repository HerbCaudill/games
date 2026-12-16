import { expect, test, type Page } from "@playwright/test"
import { mockApi } from "./mockApi"

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await page.goto("/letter-boxed?date=2026-11-16")
  await expect(page.getByRole("group", { name: "Letters" })).toBeVisible()
})

test("restarts the board but keeps the history and the solved status", async ({ page }) => {
  await enterWord(page, "ADG")
  await enterWord(page, "JBEHKCFIL")
  await expect(page.getByRole("status").filter({ hasText: /^Solved in/ })).toBeVisible()
  await page.getByRole("button", { name: "Restart", exact: true }).click()
  await expect(page.getByRole("button", { name: "Restart", exact: true })).toBeDisabled()
  await page.reload()
  await expect(page.getByRole("button", { name: "Restart", exact: true })).toBeDisabled()
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("status:letter-boxed:2026-11-16")))
    .toBe('"solved"')

  await page.getByRole("button", { name: "History", exact: true }).click()
  const history = page.getByRole("dialog", { name: "History" })
  await expect(history.getByLabel("Solved in 2 words")).toBeVisible()
  await history.getByRole("button", { name: /ADG.*GJBEHKCFIL/ }).click()
  await expect(history).toBeHidden()
  await expect(page.getByRole("status").filter({ hasText: /^Solved in/ })).toBeVisible()
})

test("takes a letter from a tap anywhere in its part of the board's edge", async ({ page }) => {
  const board = page.getByRole("group", { name: "Letters" })
  // Points inside the square in the board's 100-unit view box, toward A and toward H.
  for (const [x, y] of [
    [37, 26],
    [60, 70],
  ]) {
    const box = (await board.boundingBox())!
    await page.mouse.click(box.x + (box.width * x) / 100, box.y + (box.height * y) / 100)
  }
  await expect(page.getByLabel("Current word")).toHaveText("AH")
})

test("starts a new chain with the next letter after a solution", async ({ page }) => {
  await enterWord(page, "ADG")
  await enterWord(page, "JBEHKCFIL")
  await page.getByRole("button", { name: "G", exact: true }).dispatchEvent("pointerdown")
  await expect(page.getByLabel("Current word")).toHaveText("G")
  await expect(page.getByRole("status").filter({ hasText: "solution" })).toHaveCount(0)
})

test("explains a rejected word and keeps it for editing", async ({ page }) => {
  await enterWord(page, "AD")
  await expect(page.getByRole("status").filter({ hasText: "Too short" })).toBeVisible()
  await expect(page.getByLabel("Current word")).toHaveText("AD")
})

test("asks before showing the solutions to an unsolved puzzle, with NYT's starred", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Solutions", exact: true }).click()
  const solutions = page.getByRole("dialog", { name: "Solutions" })
  await expect(solutions.getByRole("heading", { name: "Solutions 3" })).toBeVisible()
  const items = solutions.getByRole("listitem")
  await expect(items).toHaveCount(0)
  await solutions.getByRole("button", { name: "Show solutions" }).click()

  const nytWord = items.first().getByText("GJBEHKCFIL")
  const nytStar = items.first().getByRole("img", { name: "NYT’s solution" })
  await expect(nytWord).toBeVisible()
  await expect(nytWord).toHaveCSS("font-weight", "400")
  await expect(nytStar).toBeVisible()
  const [wordBox, starBox] = await Promise.all([nytWord.boundingBox(), nytStar.boundingBox()])
  expect(starBox!.x).toBeGreaterThan(wordBox!.x + wordBox!.width)

  await expect(items.nth(1)).toContainText("ADGJBEHKCFIL")
  await expect(items.nth(1).getByText("ADGJBEHKCFIL")).toHaveCSS("font-weight", "400")
  await expect(items.nth(1).getByRole("img", { name: "NYT’s solution" })).toHaveCount(0)
})

test("hides a word even inside longer words and lets the player show and restore it", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Solutions", exact: true }).click()
  const panel = page.getByRole("dialog", { name: "Solutions" })
  await panel.getByRole("button", { name: "Show solutions" }).click()
  const rows = panel.getByRole("listitem")
  const showAll = panel.getByRole("switch", { name: "Show all" })
  const repeated = panel.getByRole("button", { name: "GJBEHKCFIL", exact: true })
  await expect(showAll).toBeHidden()
  await expect(repeated).toHaveCount(2)
  await panel.getByRole("button", { name: "ADG", exact: true }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText("DAJBDG")
  await expect(panel.getByRole("heading", { name: "Solutions 1" })).toBeVisible()

  await showAll.check()
  await expect(rows).toHaveCount(3)
  await expect(panel.getByRole("heading", { name: "Solutions 3" })).toBeVisible()
  await showAll.uncheck()
  await expect(rows).toHaveCount(1)
  await repeated.click()
  await expect(rows).toHaveCount(0)
  await showAll.check()
  await expect(panel.getByRole("button", { name: "GJBEHKCFIL", pressed: true })).toHaveCount(2)
  await repeated.last().click()
  await showAll.uncheck()
  await expect(rows).toHaveCount(1)
  await showAll.check()
  await panel.getByRole("button", { name: "ADG", exact: true }).click()
  await expect(showAll).toBeHidden()
  await expect(rows).toHaveCount(3)
})

test("strikes the tapped word before its other matches, then fades the rows together", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.getByRole("button", { name: "Solutions", exact: true }).click()
  const panel = page.getByRole("dialog", { name: "Solutions" })
  await panel.getByRole("button", { name: "Show solutions" }).click()
  const repeated = panel.getByRole("button", { name: "GJBEHKCFIL", exact: true })
  await repeated.last().click()
  // Freeze the sequence so the checks don't depend on the speed of the browser.
  await panel.evaluate(element => {
    for (const animation of element.getAnimations({ subtree: true })) animation.pause()
  })
  await expect(repeated).toHaveCount(2)
  const strikes = await repeated.evaluateAll(buttons =>
    buttons.map(button => button.getAnimations({ subtree: true })[0].effect!.getComputedTiming()),
  )
  const fades = await panel
    .getByRole("listitem")
    .evaluateAll(rows => rows.map(row => row.getAnimations()[0].effect!.getComputedTiming()))
  expect(strikes[1].delay).toBe(0)
  expect(strikes[0].delay).toBeGreaterThanOrEqual(strikes[1].endTime)
  for (const fade of fades) {
    expect(fade.delay).toBe(fades[0].delay)
    expect(fade.delay).toBeGreaterThanOrEqual(strikes[0].endTime)
    expect(fade.endTime).toBeLessThan(600)
  }
  await panel.evaluate(element => {
    for (const animation of element.getAnimations({ subtree: true })) animation.play()
  })
  await expect(panel.getByText("All solutions are hidden.")).toBeVisible()
})

test("keeps the filter for this puzzle after reloading", async ({ page }) => {
  const open = page.getByRole("button", { name: "Solutions", exact: true })
  const panel = page.getByRole("dialog", { name: "Solutions" })
  await open.click()
  await panel.getByRole("button", { name: "Show solutions" }).click()
  await panel.getByRole("button", { name: "GJBEHKCFIL", exact: true }).first().click()
  await expect(panel.getByText("All solutions are hidden.")).toBeVisible()
  await page.reload()
  await open.click()
  await panel.getByRole("button", { name: "Show solutions" }).click()
  await expect(panel.getByText("All solutions are hidden.")).toBeVisible()
  await panel.getByRole("switch", { name: "Show all" }).check()
  await expect(panel.getByRole("listitem")).toHaveCount(3)
})

test("filters with the keyboard without typing into the board", async ({ page, isMobile }) => {
  test.skip(isMobile, "Desktop keyboard")
  const open = page.getByRole("button", { name: "Solutions", exact: true })
  const panel = page.getByRole("dialog", { name: "Solutions" })
  await page.keyboard.press("a")
  await open.press("Enter")
  await panel.getByRole("button", { name: "Show solutions" }).press("Enter")
  await panel.getByRole("button", { name: "ADG", exact: true }).press("Enter")
  await expect(panel.getByRole("listitem")).toHaveCount(1)
  await page.keyboard.press("d")
  await page.keyboard.press("Escape")
  await expect(open).toBeFocused()
  await expect(page.getByLabel("Current word")).toHaveText("A")
  await page.keyboard.type("DG")
  await page.keyboard.press("Enter")
  await expect(page.getByLabel("Current word")).toHaveText("G")
})

test("grays out the solution words not yet guessed", async ({ page }) => {
  await enterWord(page, "ADG")
  await page.getByRole("button", { name: "Solutions", exact: true }).click()
  const solutions = page.getByRole("dialog", { name: "Solutions" })
  await solutions.getByRole("button", { name: "Show solutions" }).click()
  const color = (text: string) =>
    solutions
      .getByText(text, { exact: true })
      .first()
      .evaluate(element => getComputedStyle(element).color)
  const guessed = await color("ADG")
  const missed = await color("GJBEHKCFIL")
  expect(missed).not.toBe(guessed)
  expect(await color("GJA")).toBe(missed)
  expect(await color("ADGJBEHKCFIL")).toBe(missed)
})

test("shows the solutions straight away once the puzzle is solved", async ({ page }) => {
  await enterWord(page, "ADG")
  await enterWord(page, "JBEHKCFIL")
  await page.getByRole("button", { name: "Solutions", exact: true }).click()
  const solutions = page.getByRole("dialog", { name: "Solutions" })
  await expect(solutions.getByRole("listitem")).toHaveCount(3)
  await expect(solutions.getByRole("button", { name: "Show solutions" })).toHaveCount(0)
})

test("uses the same text size in history and solutions", async ({ page }) => {
  await enterWord(page, "ADG")
  await enterWord(page, "JBEHKCFIL")

  await page.getByRole("button", { name: "History", exact: true }).click()
  const history = page.getByRole("dialog", { name: "History" })
  const historySize = await history
    .getByText("ADG", { exact: true })
    .evaluate(element => getComputedStyle(element).fontSize)
  await history.getByRole("button", { name: "Close" }).click()

  await page.getByRole("button", { name: "Solutions", exact: true }).click()
  const solutions = page.getByRole("dialog", { name: "Solutions" })
  const solutionsSize = await solutions
    .getByText("ADG", { exact: true })
    .evaluate(element => getComputedStyle(element).fontSize)

  expect(historySize).toBe(solutionsSize)
})

test("animates accepted paths quickly while keeping word entry usable", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await enterWord(page, "ADG")
  // Pause real browser animations so input can be checked during the acceptance feedback.
  const durations = await page.getByRole("group", { name: "Letters" }).evaluate(element => {
    const animations = element.getAnimations({ subtree: true })
    animations.forEach(animation => animation.pause())
    return animations.map(animation => Number(animation.effect!.getTiming().duration))
  })
  expect(durations.length).toBeGreaterThan(0)
  expect(durations.every(duration => duration > 0 && duration < 1500)).toBe(true)
  if (isMobile) await enterWord(page, "JBEHKCFIL")
  else {
    await page.keyboard.type("JBEHKCFIL")
    await page.keyboard.press("Enter")
  }
  await expect(page.getByRole("status").filter({ hasText: /^Solved in/ })).toBeVisible()
  await page.getByRole("group", { name: "Letters" }).evaluate(element => {
    element.getAnimations({ subtree: true }).forEach(animation => animation.play())
  })
  await expect
    .poll(() =>
      page
        .getByRole("group", { name: "Letters" })
        .evaluate(element => element.getAnimations({ subtree: true }).length),
    )
    .toBe(0)
  await page.reload()
  await expect(page.getByRole("status").filter({ hasText: /^Solved in/ })).toBeVisible()
  expect(
    await page
      .getByRole("group", { name: "Letters" })
      .evaluate(element => element.getAnimations({ subtree: true }).length),
  ).toBe(0)
})

test("honors reduced motion when accepting words", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await enterWord(page, "ADG")
  await expect(page.getByText("ADG", { exact: true })).toBeVisible()
  expect(
    await page
      .getByRole("group", { name: "Letters" })
      .evaluate(element => element.getAnimations({ subtree: true }).length),
  ).toBe(0)
  await enterWord(page, "JBEHKCFIL")
  await expect(page.getByRole("status").filter({ hasText: /^Solved in/ })).toBeVisible()
})

test("stays solved after a restart", async ({ page }) => {
  await enterWord(page, "ADG")
  await enterWord(page, "JBEHKCFIL")
  await expect(page.getByRole("status").filter({ hasText: /^Solved in/ })).toBeVisible()
  await page.getByRole("button", { name: "Restart" }).click()
  await page.getByRole("button", { name: "All games" }).click()
  await expect(page.locator('a[href^="/letter-boxed"]').getByText(/^Solved in/)).toBeVisible()
})

test("keeps a three-word finish in progress without celebrating", async ({ page }) => {
  await enterWord(page, "ADG")
  await enterWord(page, "JA")
  await enterWord(page, "DGJBEHKCFIL")
  await expect(page.getByRole("status").filter({ hasText: "solution in 3 words" })).toBeVisible()
  await expect(page.getByRole("status").filter({ hasText: /^Solved in/ })).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Enter", exact: true })).toBeVisible()
  await page.getByRole("button", { name: "All games" }).click()
  await expect(page.getByRole("link", { name: /Letter Boxed.*In progress/ })).toBeVisible()
})

/** Tap a word and submit it, omitting the carried letter for subsequent words. */
async function enterWord(
  /** Browser page. */
  page: Page,
  /** Letters to enter. */
  letters: string,
) {
  for (const letter of letters)
    await page.getByRole("button", { name: letter, exact: true }).dispatchEvent("pointerdown")
  await page.getByRole("button", { name: "Enter", exact: true }).click()
}

import { expect, test, type Locator, type Page } from "@playwright/test"
import { mockApi } from "./mockApi"
import { restingCenter } from "./restingCenter"
import { snapSlack } from "./snapSlack"

test.beforeEach(async ({ page }) => {
  await mockApi(page)
})

test("lists the games in order and opens one", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("main").getByRole("link")).toHaveText([
    /^Crossword/,
    /^Pips/,
    /^Spelling Bee/,
    /^Connections/,
    /^Letter Boxed/,
  ])
  await page.getByRole("link", { name: /Connections/ }).click()
  await expect(page).toHaveURL(/\/connections$/)
  await expect(page.getByRole("heading", { name: "Connections" })).toBeVisible()
})

test("solves the crossword", async ({ page, isMobile }) => {
  await page.goto("/crossword")
  await expect(page.getByRole("grid", { name: "Crossword grid" })).toBeVisible()
  const type = async (letters: string) => {
    for (const letter of letters) {
      if (isMobile)
        await page.getByRole("button", { name: letter, exact: true }).dispatchEvent("pointerdown")
      else await page.keyboard.press(letter)
    }
  }
  // Filling 1-Across moves on to 3-Across, then to the one empty square of 1-Down, then 2-Down.
  await type("CATWET")
  await expect(page.getByRole("group", { name: "Current clue" })).toContainText("Bovine")
  await type("OO")
  await expect(page.getByText(/Solved in/)).toBeVisible()
})

test("scores a Spelling Bee word and shows the rank", async ({ page }) => {
  await page.goto("/spelling-bee")
  for (const letter of "torah")
    await page
      .getByRole("button", { name: letter.toUpperCase(), exact: true })
      .dispatchEvent("pointerdown")
  await page.getByRole("button", { name: "Enter" }).click()
  await expect(page.getByText("5 / 21 points")).toBeVisible()
  await expect(page.getByText("3 points to Great")).toBeVisible()
  await expect(page.getByLabel("0 of 1 pangram found")).toBeVisible()
  await expect(page.getByRole("button", { name: "You have found 1 word" })).toHaveText("Torah")
})

test("shows the newest Spelling Bee words that fit in the found-word bar, newest first, and the count once open", async ({
  page,
}) => {
  const words = "moat torah abort tomato motor robot throat bathroom rotor tooth abbot morth".split(
    " ",
  )
  await page.addInitScript(words => {
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(
      new Date(),
    )
    localStorage.setItem(`progress:spelling-bee:${date}`, JSON.stringify(words))
  }, words)
  await page.goto("/spelling-bee")
  const bar = page.getByRole("button", { name: `You have found ${words.length} words` })
  const box = (await bar.boundingBox())!
  const shown: { word: string; x: number }[] = []
  for (const word of words) {
    const item = bar.getByText(word[0].toUpperCase() + word.slice(1), { exact: true })
    const at = (await item.boundingBox())!
    if (
      at.x >= box.x &&
      at.x + at.width <= box.x + box.width &&
      at.y >= box.y &&
      at.y + at.height <= box.y + box.height
    )
      shown.push({ word, x: at.x })
  }
  // Whole words only, newest first from the left, back as far as fit.
  expect(shown.length).toBeGreaterThan(1)
  expect(shown.length).toBeLessThan(words.length)
  expect(shown.sort((a, b) => a.x - b.x).map(s => s.word)).toEqual(
    words.slice(-shown.length).reverse(),
  )
  await expect(bar.getByText("Bathroom", { exact: true })).toHaveCSS("font-weight", "600")

  await bar.click()
  await expect(bar).toHaveText(`You have found ${words.length} words`)
})

test("shows the Spelling Bee word grid and player stats from Amazing, and hints from Genius", async ({
  page,
}) => {
  await page.goto("/spelling-bee")
  const hintsButton = page.getByRole("button", { name: "Hints" })
  const gridButton = page.getByRole("button", { name: "Word grid and stats" })
  for (const word of ["moat", "bathroom"]) {
    await expect(hintsButton).toHaveCount(0)
    await expect(gridButton).toHaveCount(0)
    for (const letter of word)
      await page
        .getByRole("button", { name: letter.toUpperCase(), exact: true })
        .dispatchEvent("pointerdown")
    await page.getByRole("button", { name: "Enter" }).click()
  }
  await expect(page.getByText("Genius", { exact: true })).toBeVisible()

  await hintsButton.click()
  const hints = page.getByRole("dialog", { name: "Hints" })
  await hints.getByText("to", { exact: true }).click()
  await expect(hints.getByText("Scroll in an ark")).toBeVisible()
  // Found words stay hidden unless asked for.
  await expect(hints.getByText("Castle ring")).toHaveCount(0)
  // Typing in a panel doesn't reach the game behind it.
  await page.keyboard.press("t")
  await hints.getByRole("button", { name: "Close" }).click()
  await expect(page.getByLabel("Current word")).toHaveText("")

  await page.getByRole("button", { name: "Word grid and stats" }).click()
  const grid = page.getByRole("dialog", { name: "Word grid and stats" })
  await expect(grid.getByLabel("M, 4 letters: 1 of 1 found")).toBeVisible()
  await expect(grid.getByText("1,234 players")).toBeVisible()
})

test("shows the Spelling Bee player stats it already has while it fetches fresh ones", async ({
  page,
}) => {
  await page.goto("/spelling-bee")
  for (const word of ["moat", "bathroom"]) {
    for (const letter of word)
      await page
        .getByRole("button", { name: letter.toUpperCase(), exact: true })
        .dispatchEvent("pointerdown")
    await page.getByRole("button", { name: "Enter" }).click()
  }
  const gridButton = page.getByRole("button", { name: "Word grid and stats" })
  const grid = page.getByRole("dialog", { name: "Word grid and stats" })
  await gridButton.click()
  await expect(grid.getByText("1,234 players")).toBeVisible()
  await grid.getByRole("button", { name: "Close" }).click()

  // The server now answers slowly, with more players.
  let answer!: () => void
  const answered = new Promise<void>(resolve => (answer = resolve))
  await page.route("**/api/spelling-bee-stats/**", async route => {
    await answered
    await route.fulfill({ json: { players: 5678, found: { moat: 0.9 } } })
  })
  await gridButton.click()
  await expect(grid.getByText("1,234 players")).toBeVisible()
  answer()
  await expect(grid.getByText("5,678 players")).toBeVisible()
})

test("celebrates each Spelling Bee rank reached around its name, but not on load", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.goto("/spelling-bee")
  const burst = page.locator("[data-rank-celebration]")
  await expect(page.getByText("Good Start", { exact: true })).toBeVisible()
  for (const letter of "moat")
    await page
      .getByRole("button", { name: letter.toUpperCase(), exact: true })
      .dispatchEvent("pointerdown")
  await page.getByRole("button", { name: "Enter" }).click()
  await expect(page.getByText("Moving Up", { exact: true })).toBeVisible()
  await expect(burst).toHaveCount(1)
  const name = (await page.getByText("Moving Up", { exact: true }).boundingBox())!
  const around = (await burst.boundingBox())!
  // Centered on the name, which may be mid-pop.
  const [cx, cy] = [around.x + around.width / 2, around.y + around.height / 2]
  expect(cx).toBeGreaterThan(name.x + name.width / 3)
  expect(cx).toBeLessThan(name.x + (name.width * 2) / 3)
  expect(cy).toBeGreaterThan(name.y)
  expect(cy).toBeLessThan(name.y + name.height)
  await expect(burst).toHaveCount(0)
  await expect(page.getByText("Moving Up", { exact: true })).toHaveCount(1)
  await page.reload()
  await expect(page.getByText("Moving Up", { exact: true })).toBeVisible()
  await page.waitForTimeout(300)
  await expect(burst).toHaveCount(0)
})

test("lights up the hive when the first Spelling Bee word is a pangram", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.goto("/spelling-bee")
  const enter = async (word: string) => {
    for (const letter of word)
      await page
        .getByRole("button", { name: letter.toUpperCase(), exact: true })
        .dispatchEvent("pointerdown")
    await page.getByRole("button", { name: "Enter" }).click()
  }
  const celebration = page.locator("[data-pangram-celebration]")
  await enter("bathroom")
  await expect(page.getByText("Pangram first!", { exact: true })).toBeVisible()
  await expect(celebration).toHaveCount(1)
  // Every cell lights up, one after another in the order the word uses their letters.
  const lit = page.locator("[data-pangram-glow]")
  await expect(lit).toHaveCount(7)
  const delays = await lit.evaluateAll(cells =>
    cells.map(cell => [
      cell.closest("[role=button]")!.getAttribute("aria-label"),
      parseFloat(getComputedStyle(cell).animationDelay),
    ]),
  )
  expect(delays.sort((a, b) => Number(a[1]) - Number(b[1])).map(([letter]) => letter)).toEqual([
    ..."BATHROM",
  ])
  await expect(celebration).toHaveCount(0)
})

test("doesn't light up the hive for a Spelling Bee pangram found after another word", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.addInitScript(() => {
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(
      new Date(),
    )
    localStorage.setItem(`progress:spelling-bee:${date}`, JSON.stringify(["moat"]))
  })
  await page.goto("/spelling-bee")
  for (const letter of "bathroom")
    await page
      .getByRole("button", { name: letter.toUpperCase(), exact: true })
      .dispatchEvent("pointerdown")
  await page.getByRole("button", { name: "Enter" }).click()
  await expect(page.getByText("Pangram!", { exact: true })).toBeVisible()
  await page.waitForTimeout(300)
  await expect(page.locator("[data-pangram-celebration]")).toHaveCount(0)
})

test("rejects a Spelling Bee word without the center letter, shaking it before clearing it", async ({
  page,
}) => {
  await page.goto("/spelling-bee")
  for (const letter of "boom")
    await page
      .getByRole("button", { name: letter.toUpperCase(), exact: true })
      .dispatchEvent("pointerdown")
  await page.getByRole("button", { name: "Enter" }).click()
  await expect(page.getByRole("status")).toHaveText("Missing center letter")
  const current = page.getByLabel("Current word")
  await expect(current).toHaveText("boom")
  const lefts = await current
    .locator("span")
    .first()
    .evaluate(
      el =>
        new Promise<number[]>(resolve => {
          const points: number[] = []
          const start = performance.now()
          const sample = () => {
            points.push(el.getBoundingClientRect().left)
            if (performance.now() - start < 200) requestAnimationFrame(sample)
            else resolve(points)
          }
          sample()
        }),
    )
  expect(Math.max(...lefts) - Math.min(...lefts)).toBeGreaterThan(4)
  await expect(current).toHaveText("")
  // The message has its own place above the word, clear of the cursor.
  const word = (await current.boundingBox())!
  await expect
    .poll(async () => {
      const message = (await page.getByRole("status").boundingBox())!
      return message.y + message.height
    })
    .toBeLessThanOrEqual(word.y)
})

test("nods a Spelling Bee word already found instead of shaking it, then clears it", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(
      new Date(),
    )
    localStorage.setItem(`progress:spelling-bee:${date}`, JSON.stringify(["moat"]))
  })
  await page.goto("/spelling-bee")
  for (const letter of "moat")
    await page
      .getByRole("button", { name: letter.toUpperCase(), exact: true })
      .dispatchEvent("pointerdown")
  await page.getByRole("button", { name: "Enter" }).click()
  await expect(page.getByRole("status")).toHaveText("Already found")
  const current = page.getByLabel("Current word")
  await expect(current).toHaveText("moat")
  const points = await current
    .locator("span")
    .first()
    .evaluate(
      el =>
        new Promise<{ left: number; top: number }[]>(resolve => {
          const points: { left: number; top: number }[] = []
          const start = performance.now()
          const sample = () => {
            const { left, top } = el.getBoundingClientRect()
            points.push({ left, top })
            if (performance.now() - start < 200) requestAnimationFrame(sample)
            else resolve(points)
          }
          sample()
        }),
    )
  const range = (values: number[]) => Math.max(...values) - Math.min(...values)
  expect(range(points.map(p => p.top))).toBeGreaterThan(2)
  expect(range(points.map(p => p.left))).toBeLessThan(1)
  await expect(current).toHaveText("")
})

test("solves a Connections group and loses after four mistakes", async ({ page }) => {
  await page.goto("/connections")
  for (const word of ["APPLE", "PEAR", "PLUM", "FIG"])
    await page.getByRole("button", { name: word, exact: true }).click()
  await page.getByRole("button", { name: "Submit" }).click()
  await expect(page.getByText("APPLE, PEAR, PLUM, FIG")).toBeVisible()

  for (const [i, fourth] of ["SAW", "AXE", "AWL", "FILE"].entries()) {
    if (i > 0) await page.getByRole("button", { name: "Deselect all" }).click()
    for (const word of ["RED", "CAT", "DOG", fourth])
      await page.getByRole("button", { name: word, exact: true }).click()
    await page.getByRole("button", { name: "Submit" }).click()
  }
  await expect(page.getByText("Better luck next time")).toBeVisible()
  await expect(page.getByText("SAW, AXE, AWL, FILE")).toBeVisible()
})

test("solves Letter Boxed", async ({ page }) => {
  await page.goto("/letter-boxed")
  const tap = async (letters: string) => {
    for (const letter of letters)
      await page.getByRole("button", { name: letter, exact: true }).dispatchEvent("pointerdown")
    await page.getByRole("button", { name: "Enter" }).click()
  }
  await tap("ADG")
  await expect(page.getByText("ADG", { exact: true })).toBeVisible()
  await tap("JBEHKCFIL")
  await expect(page.getByRole("status").filter({ hasText: /^Solved in/ })).toBeVisible()
})

test("solves a Pips board by turning and dragging dominoes", async ({ page }) => {
  await page.goto("/pips")
  const cell = (row: number, col: number) =>
    page.getByRole("gridcell", { name: `Row ${row}, column ${col}` })
  // Each domino lies flat, smaller number on the left; three taps put the larger on top.
  await placeDomino(page, "Domino 2–1", cell(1, 1), cell(2, 1))
  await placeDomino(page, "Domino 3–1", cell(1, 2), cell(2, 2))
  await expect(page.getByText(/Solved in/)).toBeVisible()
})

test("leaves a Pips domino where it is dropped, and snaps one dropped half on the board", async ({
  page,
}) => {
  await page.goto("/pips")
  const domino = page.getByRole("button", { name: "Domino 2–1" })
  const topLeft = center(
    (await page.getByRole("gridcell", { name: "Row 1, column 1" }).boundingBox())!,
  )
  const topRight = center(
    (await page.getByRole("gridcell", { name: "Row 1, column 2" }).boundingBox())!,
  )
  const cellSize = topRight[0] - topLeft[0]

  // Just below the board, clear of it, it stays put, give or take the snap grid.
  const aside: [number, number] = [topLeft[0] - 0.5 * cellSize, topLeft[1] + 2.2 * cellSize]
  await dragTo(page, domino, aside)
  expect(distance(await restingCenter(domino), aside)).toBeLessThan(await snapSlack(page))

  // Hanging off the board's right edge, it settles on the top row.
  await dragTo(page, domino, [topRight[0] + 0.6 * cellSize, topRight[1] + 0.2 * cellSize])
  const topRow: [number, number] = [(topLeft[0] + topRight[0]) / 2, topLeft[1]]
  await expect
    .poll(async () => distance(center((await domino.boundingBox())!), topRow))
    .toBeLessThan(2)
})

test("keeps progress after a reload", async ({ page }) => {
  await page.goto("/spelling-bee")
  for (const letter of "moat")
    await page
      .getByRole("button", { name: letter.toUpperCase(), exact: true })
      .dispatchEvent("pointerdown")
  await page.getByRole("button", { name: "Enter" }).click()
  await expect(page.getByText("1 point", { exact: false }).first()).toBeVisible()
  await page.reload()
  await expect(page.getByRole("button", { name: "You have found 1 word" })).toHaveText("Moat")
})

/** Tap a Pips domino until its larger number is on top, then drag it onto two cells. */
async function placeDomino(
  /** The page. */
  page: Page,
  /** The domino's label. */
  name: string,
  /** Cell for its top half. */
  top: Locator,
  /** Cell for its bottom half. */
  bottom: Locator,
) {
  const domino = page.getByRole("button", { name })
  for (let turn = 0; turn < 3; turn++) await domino.click()
  const [a, b] = [center((await top.boundingBox())!), center((await bottom.boundingBox())!)]
  await dragTo(page, domino, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])
}

/** Drag something by its center to a point. */
async function dragTo(
  /** The page. */
  page: Page,
  /** What to drag. */
  target: Locator,
  /** Where to drop its center. */
  to: [number, number],
) {
  await page.mouse.move(...center((await target.boundingBox())!))
  await page.mouse.down()
  await page.mouse.move(...to, { steps: 8 })
  await page.mouse.up()
}

/** The distance between two points. */
function distance(
  /** One point. */
  a: [number, number],
  /** The other. */
  b: [number, number],
) {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}

/** The center of a box. */
function center(
  /** The box. */
  box: { x: number; y: number; width: number; height: number },
): [number, number] {
  return [box.x + box.width / 2, box.y + box.height / 2]
}

test("pages the Spelling Bee found-word list sideways", async ({ page }) => {
  const words = Array.from({ length: 30 }, (_, i) => `word${String(i).padStart(2, "0")}`)
  await page.addInitScript(words => {
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(
      new Date(),
    )
    localStorage.setItem(`progress:spelling-bee:${date}`, JSON.stringify(words))
  }, words)
  await page.goto("/spelling-bee")
  await page.getByRole("button", { name: "You have found 30 words" }).click()
  const list = page.getByRole("list", { name: "Found words" })
  await expect(page.getByRole("button", { name: /^Page \d$/ })).toHaveCount(2)
  await expect(list.getByText("Word00")).toBeInViewport()
  await expect(list.getByText("Word29")).not.toBeInViewport()

  await page.getByRole("button", { name: "Page 2" }).click()
  await expect(list.getByText("Word29")).toBeInViewport()
  await expect(list.getByText("Word00")).not.toBeInViewport()
  await expect(page.getByRole("button", { name: "Page 2" })).toHaveAttribute("aria-current", "true")
})

test("opens the Spelling Bee found-word list over the board on phones", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "Wide screens show the list beside the board")
  await page.goto("/spelling-bee")
  for (const letter of "moat")
    await page
      .getByRole("button", { name: letter.toUpperCase(), exact: true })
      .dispatchEvent("pointerdown")
  await page.getByRole("button", { name: "Enter" }).click()
  const hive = page.getByRole("group", { name: "Letters" })
  const before = (await hive.boundingBox())!
  await page.getByRole("button", { name: "You have found 1 word" }).click()
  const list = page.getByRole("list", { name: "Found words" })
  await expect(list.getByText("Moat")).toBeVisible()
  expect((await hive.boundingBox())!.y).toBe(before.y)
  // The list covers the board.
  expect((await list.boundingBox())!.y + (await list.boundingBox())!.height).toBeGreaterThan(
    before.y,
  )
})

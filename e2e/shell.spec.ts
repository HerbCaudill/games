import { test, expect, type Page } from "@playwright/test"
import { mockApi } from "./mockApi"

test.beforeEach(async ({ page }) => {
  await mockApi(page)
})

test("keeps the header still while long content scrolls", async ({ page }) => {
  await page.goto("/connections")
  const header = page.getByRole("banner")
  const content = page.getByRole("main")
  await expect(header).toBeVisible()
  const before = await header.boundingBox()
  await content.evaluate(element => {
    // Exercise the shell before the starter app has enough real content to scroll.
    const fixture = document.createElement("div")
    fixture.style.height = "2000px"
    fixture.textContent = "Long content for the app shell check"
    element.append(fixture)
    element.scrollTop = 1000
  })
  expect(await content.evaluate(element => element.scrollTop)).toBeGreaterThan(0)
  const after = await header.boundingBox()
  expect(after!.y).toBeCloseTo(before!.y, 0)
  expect(after!.width).toBeCloseTo(page.viewportSize()!.width, 0)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test("returning from a game lands on the same card after scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 520 })
  await page.goto("/?date=2026-10-10")
  const tile = page.getByRole("link", { name: /Letter Boxed/ })
  // Open the part of the last card that's visible without scrolling the rest into view.
  await page.getByRole("main").evaluate(menu => (menu.scrollTop = 230))
  const before = (await tile.boundingBox())!
  await page.mouse.click(before.x + 40, before.y + 30)
  await page.getByRole("button", { name: "All games" }).click()
  await expect(tile).toBeInViewport()
  expect(await tile.boundingBox()).toEqual(before)
})

test("card travel time follows the distance to the top in both directions", async ({ page }) => {
  await page.setViewportSize({ width: 440, height: 860 })
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.goto("/?date=2026-10-10")
  await page.addStyleTag({
    content: "::view-transition-group(*) { animation-play-state: paused !important }",
  })

  /** Read the browser's timeline so loading the puzzle doesn't count as travel time. */
  async function duration() {
    const animation = await cardAnimation(page)
    const time = await animation.evaluate(a => Number(a.effect!.getTiming().duration))
    await finishTransition(page)
    return time
  }

  /** Measure one trip from the card's current position and back. */
  async function trip(
    /** Accessible name of the card. */
    name: RegExp,
  ) {
    const tile = page.getByRole("link", { name })
    const distance = await tile.evaluate(el => el.getBoundingClientRect().bottom)
    await tile.click()
    const time = await duration()
    await page.goBack()
    expect(await duration()).toBe(time)
    return { time, speed: distance / time }
  }

  const crossword = await trip(/Crossword/)
  const bee = await trip(/Spelling Bee/)
  const boxed = await trip(/Letter Boxed/)
  expect(crossword.time).toBeLessThan(200)
  expect(boxed.time).toBeLessThan(550)
  expect(crossword.time).toBeLessThan(bee.time)
  expect(bee.time).toBeLessThan(boxed.time)
  expect(bee.speed).toBeCloseTo(boxed.speed, 2)

  await page.setViewportSize({ width: 440, height: 520 })
  await page.getByRole("main").evaluate(menu => (menu.scrollTop = menu.scrollHeight))
  const scrolled = await trip(/Letter Boxed/)
  expect(scrolled.time).toBeLessThan(boxed.time)
  expect(scrolled.speed).toBeCloseTo(boxed.speed, 2)
})

test("the card stretches vertically, then widens and bounces into the header, reversing on Back", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.goto("/")
  const tile = page.getByRole("link", { name: /Pips/ })
  await tile.scrollIntoViewIfNeeded()
  const card = (await tile.boundingBox())!
  const color = await tile.evaluate(el => getComputedStyle(el).backgroundColor)
  const banner = page.getByRole("banner")
  const homeColor = await banner.evaluate(el => getComputedStyle(el).backgroundColor)
  await page.addStyleTag({
    content: "header, ::view-transition-group(*) { animation-play-state: paused !important }",
  })
  await page.keyboard.press("2")
  await expect(page.getByRole("button", { name: "All games" })).toBeVisible()
  const header = (await banner.boundingBox())!

  /** Sample the painted rectangle without relying on the browser's frame rate. */
  async function frames(
    /** Sample the same points from the other end of the animation. */
    reverse = false,
  ) {
    const animation = await cardAnimation(page)
    const samples = await banner.evaluate(
      (header, { animation, reverse }) => {
        const group = (animation.effect as KeyframeEffect).pseudoElement
        const duration = Number(animation.effect!.getTiming().duration)
        return [0, 12, 40, 42, 64, 72, 78, 100].map(percent => {
          const time = (duration * (reverse ? 100 - percent : percent)) / 100
          animation.currentTime = time
          for (const fade of header.getAnimations()) fade.currentTime = time
          const style = getComputedStyle(document.documentElement, group)
          const { e: x, f: y } = new DOMMatrix(style.transform)
          return {
            x: Number(x.toFixed(2)),
            y: Number(y.toFixed(2)),
            width: parseFloat(style.width),
            height: parseFloat(style.height),
            color: style.backgroundColor,
            headerColor: getComputedStyle(header).backgroundColor,
            atTop: document.elementFromPoint(innerWidth / 2, 1) === header,
          }
        })
      },
      { animation, reverse },
    )
    await finishTransition(page)
    return samples
  }

  const path = await frames()
  expect(path.every(frame => frame.atTop)).toBe(true)
  const [start, dip, rising, stretched, pulling, widening, bounce, end] = path
  expect(start).toMatchObject({ ...card, color, headerColor: homeColor })
  expect(dip.y).toBe(card.y)
  expect(dip.height).toBeGreaterThan(card.height)
  for (const frame of [dip, rising, stretched, pulling])
    expect(frame).toMatchObject({ x: card.x, width: card.width })
  // The status area starts tinting during the dip and keeps changing as the bottom pulls up.
  const tints = [start, dip, rising, pulling, end].map(frame => frame.headerColor)
  expect(new Set(tints).size).toBe(tints.length)
  expect(widening.headerColor).toBe(color)
  expect(stretched).toMatchObject({
    y: header.y,
    height: card.y + card.height,
    color,
  })
  expect(pulling.height).toBeLessThan(stretched.height / 2)
  expect(pulling.height).toBeGreaterThan(header.height)
  expect(widening.width).toBeGreaterThan(card.width)
  expect(widening.width).toBeLessThan(header.width)
  expect(bounce.height).toBeLessThan(header.height)
  expect(end).toMatchObject({ ...header, color, headerColor: color })
  await page.goBack()
  await expect(tile).toBeVisible()
  expect(await frames(true)).toEqual(path)
})

/** Wait for the card snapshot to get its own timeline. */
async function cardAnimation(
  /** Page navigating between the menu and a game. */
  page: Page,
) {
  return page.waitForFunction(() =>
    document
      .getAnimations()
      .find(
        a => (a.effect as KeyframeEffect).pseudoElement === "::view-transition-group(game-header)",
      )!,
  )
}

/** Finish the paused snapshots before navigating again. */
async function finishTransition(
  /** Page with the active transition. */
  page: Page,
) {
  await page.evaluate(() => {
    for (const a of document.getAnimations())
      if ((a.effect as KeyframeEffect).pseudoElement?.startsWith("::view-transition")) a.finish()
  })
  await page.waitForFunction(() => !document.documentElement.matches(":active-view-transition"))
}

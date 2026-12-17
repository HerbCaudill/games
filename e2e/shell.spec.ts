import { test, expect } from "@playwright/test"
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
    const group = "::view-transition-group(game-header)"
    await page.waitForFunction(
      group =>
        document.getAnimations().some(a => (a.effect as KeyframeEffect).pseudoElement === group),
      group,
    )
    return banner.evaluate(
      (header, { group, reverse }) => {
        const animation = document
          .getAnimations()
          .find(a => (a.effect as KeyframeEffect).pseudoElement === group)!
        const duration = Number(animation.effect!.getTiming().duration)
        const frames = [0, 12, 40, 42, 64, 72, 78, 100].map(percent => {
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
        for (const a of document.getAnimations())
          if ((a.effect as KeyframeEffect).pseudoElement?.startsWith("::view-transition"))
            a.finish()
        return frames
      },
      { group, reverse },
    )
  }

  const path = await frames()
  expect(path.every(frame => frame.atTop)).toBe(true)
  const [start, dip, rising, stretched, pulling, widening, bounce, end] = path
  expect(start).toMatchObject({ ...card, color, headerColor: homeColor })
  expect(dip.y).toBe(card.y)
  expect(dip.height).toBeGreaterThan(card.height)
  for (const frame of [dip, rising, stretched, pulling])
    expect(frame).toMatchObject({ x: card.x, width: card.width })
  expect([homeColor, color]).not.toContain(rising.headerColor)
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

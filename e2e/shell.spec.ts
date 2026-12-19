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

test("the tile's color spreads over the screen, pushing the others away, then pulls up into the header, reversing on Back with the menu's own tiles", async ({
  page,
}) => {
  await page.setViewportSize({ width: 440, height: 860 })
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.goto("/?date=2026-10-10")
  const tile = page.getByRole("link", { name: /Spelling Bee/ })
  const card = (await tile.boundingBox())!
  const pips = (await page.getByRole("link", { name: /Pips/ }).boundingBox())!
  const connections = (await page.getByRole("link", { name: /Connections/ }).boundingBox())!
  const color = await tile.evaluate(el => getComputedStyle(el).backgroundColor)
  const connectionsColor = await page
    .getByRole("link", { name: /Connections/ })
    .evaluate(el => getComputedStyle(el).backgroundColor)
  const banner = page.getByRole("banner")
  await page.addStyleTag({
    content:
      "header, [data-tile], ::view-transition, ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation-play-state: paused !important }",
  })
  await page.keyboard.press("3")
  await expect(page.getByRole("button", { name: "All games" })).toBeVisible()
  const header = (await banner.boundingBox())!
  const screen = page.viewportSize()!

  /** Sample the color and the menu tiles at points along the transition. */
  async function frames(
    /** Sample the same points from the other end of the animation. */
    reverse = false,
  ) {
    await cardAnimation(page)
    const samples = await banner.evaluate((header, reverse) => {
      const ours = document.getAnimations().filter(a => {
        const effect = a.effect as KeyframeEffect
        return (
          effect.pseudoElement?.startsWith("::view-transition") ||
          effect.target === header ||
          (!effect.pseudoElement && !!effect.target?.matches("[data-tile]"))
        )
      })
      const duration = Math.max(...ours.map(a => Number(a.effect!.getComputedTiming().endTime)))
      /** A menu tile's vertical offset and opacity: its snapshot leaving, the tile itself coming back. */
      const menuTile = (id: string) => {
        const style = reverse
          ? getComputedStyle(document.querySelector(`[data-tile="${id}"]`)!)
          : getComputedStyle(document.documentElement, `::view-transition-old(tile-${id})`)
        return {
          y: new DOMMatrix(style.transform).f,
          opacity: Number(Number(style.opacity).toFixed(2)),
        }
      }
      /** How much the chosen tile's name and picture show: its fading snapshot, or the color fading off the tile itself. */
      const chosen = () =>
        reverse
          ? Number((1 - Number(colorStyle().opacity)).toFixed(2))
          : menuTile("spelling-bee").opacity
      const colorStyle = () =>
        getComputedStyle(document.documentElement, "::view-transition-group(game-header)")
      return [0, 10, 20, 30, 40, 55, 80, 100].map(percent => {
        for (const a of ours) a.currentTime = (duration * (reverse ? 100 - percent : percent)) / 100
        const style = colorStyle()
        const { e: x, f: y } = new DOMMatrix(style.transform)
        return {
          color: {
            x: Number(x.toFixed(2)),
            y: Number(y.toFixed(2)),
            width: parseFloat(style.width),
            height: parseFloat(style.height),
          },
          headerColor: getComputedStyle(header).backgroundColor,
          chosen: chosen(),
          above: menuTile("pips"),
          below: menuTile("connections"),
        }
      })
    }, reverse)
    await finishTransition(page)
    return samples
  }

  const path = await frames()
  const [start, , , spreading, , covered, pulling, end] = path
  expect(start.color).toEqual(card)
  expect(start).toMatchObject({
    chosen: 1,
    above: { y: 0, opacity: 1 },
    below: { y: 0, opacity: 1 },
  })

  // The color grows past the tile on every side while the other tiles move away from it and fade.
  expect(spreading.color.x).toBeLessThan(card.x)
  expect(spreading.color.y).toBeLessThan(card.y)
  expect(spreading.color.x + spreading.color.width).toBeGreaterThan(card.x + card.width)
  expect(spreading.color.y + spreading.color.height).toBeGreaterThan(card.y + card.height)
  expect(spreading.chosen).toBe(0)
  expect(spreading.above.y).toBeLessThan(0)
  expect(spreading.below.y).toBeGreaterThan(0)
  expect(spreading.above.opacity).toBeLessThan(1)
  expect(spreading.below.opacity).toBeLessThan(1)
  // The menu keeps a plain top edge over the tiles until the color reaches it.
  expect(await painted(page, spreading.headerColor)).toBe(await painted(page, start.headerColor))

  // The other tiles stay ahead of the color's edges, never under it.
  for (const frame of path.slice(0, 6)) {
    expect(pips.y + pips.height + frame.above.y).toBeLessThanOrEqual(frame.color.y + 0.5)
    expect(connections.y + frame.below.y).toBeGreaterThanOrEqual(
      frame.color.y + frame.color.height - 0.5,
    )
  }

  // The color fills the screen and the other tiles are gone.
  expect(covered.color).toEqual({ x: 0, y: 0, ...screen })
  expect(await painted(page, covered.headerColor)).toBe(await painted(page, color))

  // Then it pulls up from the bottom into the header.
  expect(pulling.color).toMatchObject({ x: 0, y: 0, width: screen.width })
  expect(pulling.color.height).toBeLessThan(screen.height)
  expect(pulling.color.height).toBeGreaterThan(header.height)
  expect(end.color).toEqual(header)
  expect(await painted(page, end.headerColor)).toBe(await painted(page, color))

  await page.getByRole("button", { name: "All games" }).click()
  await expect(tile).toBeVisible()

  // The menu really shows its tiles as the transition ends, not just styles for them.
  await cardAnimation(page)
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      const effect = a.effect as KeyframeEffect
      if (
        effect.pseudoElement?.startsWith("::view-transition") ||
        effect.target?.matches("[data-tile]")
      )
        a.currentTime = effect.getComputedTiming().endTime!
    }
  })
  const shot = await page.screenshot({
    clip: { x: connections.x + connections.width / 2, y: connections.y + 8, width: 1, height: 1 },
    scale: "css",
  })
  expect(await pixel(page, shot)).toBe(await painted(page, connectionsColor))
  // The other tiles come back along the same path; the color fades off the chosen tile as it lands.
  const back = await frames(true)
  expect(back.map(frame => ({ ...frame, chosen: undefined }))).toEqual(
    path.map(frame => ({ ...frame, chosen: undefined })),
  )
  expect(back.map(frame => frame.chosen)).toEqual([1, 0, 0, 0, 0, 0, 0, 0])
})

/** The color of a one-pixel screenshot, as painted() reports colors. */
function pixel(
  /** Page to decode in. */
  page: Page,
  /** PNG of one pixel. */
  png: Buffer,
) {
  return page.evaluate(async base64 => {
    const image = await createImageBitmap(
      await (await fetch(`data:image/png;base64,${base64}`)).blob(),
    )
    const context = document.createElement("canvas").getContext("2d")!
    context.drawImage(image, 0, 0)
    return [...context.getImageData(0, 0, 1, 1).data].join()
  }, png.toString("base64"))
}

/** A color as painted, whatever color space the browser reports it in. */
function painted(
  /** Page to paint in. */
  page: Page,
  /** CSS color. */
  color: string,
) {
  return page.evaluate(color => {
    const context = document.createElement("canvas").getContext("2d")!
    context.fillStyle = color
    context.fillRect(0, 0, 1, 1)
    return [...context.getImageData(0, 0, 1, 1).data].join()
  }, color)
}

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

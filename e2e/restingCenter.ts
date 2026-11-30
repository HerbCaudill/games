import type { Locator } from "@playwright/test"

/** A domino's center once it has stopped moving, so a check can't pass while it's still on its way. */
export async function restingCenter(
  /** The domino. */
  domino: Locator,
): Promise<[number, number]> {
  await domino.evaluate(async element => {
    // Let the drop render and start its transition before waiting for it.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    await Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished))
  })
  const box = (await domino.boundingBox())!
  return [box.x + box.width / 2, box.y + box.height / 2]
}

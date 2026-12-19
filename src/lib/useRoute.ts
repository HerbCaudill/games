import { useSyncExternalStore } from "react"
import { flushSync } from "react-dom"
import { GAMES } from "@/constants"
import "./game-transition.css"

/** The current path and query, kept in sync with browser navigation. */
export function useRoute() {
  const href = useSyncExternalStore(subscribe, () => location.pathname + location.search)
  const url = new URL(href, location.origin)
  return { path: url.pathname, params: url.searchParams }
}

/** Listen for navigation. */
function subscribe(
  /** Called when the location changes. */
  onChange: () => void,
) {
  let scrollTop = 0

  /** Capture the card on the home side of the route change, including browser Back and Forward. */
  function changeRoute() {
    const shell = document.querySelector<HTMLElement>(".app-shell")
    if (!shell) return onChange()
    const current = shell.dataset.game
    const next = GAMES.find(game => location.pathname === `/${game.id}`)
    const id = next?.id ?? current
    if (!id || (current && next)) return onChange()

    const selector = `[data-tile="${id}"]`
    const from = document.querySelector<HTMLElement>(selector)
    if (next && !from) return onChange()
    if (from) scrollTop = positionTile(from)

    const animate =
      !!document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches
    let untag = () => {}

    /** Restore the menu before the browser captures the destination. */
    function update() {
      flushSync(onChange)
      if (from) return
      const tile = document.querySelector<HTMLElement>(selector)
      if (!tile) return
      positionTile(tile, scrollTop)
      if (animate) untag = prepareTiles(tile.dataset.tile!, "arrive")
    }

    if (!animate) return update()

    document.documentElement.style.setProperty("--game-direction", from ? "normal" : "reverse")
    if (from) untag = prepareTiles(id, "leave")
    // Capture only the outgoing screen. Keep the new header live for iOS status bar sampling.
    shell.style.viewTransitionName = "screen"
    const transition = document.startViewTransition(() => {
      shell.style.removeProperty("view-transition-name")
      update()
    })
    void transition.finished.finally(() => untag())
  }

  window.addEventListener("popstate", changeRoute)
  return () => window.removeEventListener("popstate", changeRoute)
}

/** Keep even partly visible cards in place. A shortcut or direct link can target a card entirely offscreen. */
function positionTile(
  /** The game's home link. */
  tile: HTMLElement,
  /** Previous menu position when returning from a game. */
  scrollTop?: number,
) {
  const menu = tile.closest("main")!
  if (scrollTop !== undefined) menu.scrollTop = scrollTop
  const bounds = menu.getBoundingClientRect()
  const card = tile.getBoundingClientRect()
  if (card.bottom <= bounds.top || card.top >= bounds.bottom)
    tile.scrollIntoView({ block: "nearest" })

  const box = tile.getBoundingClientRect()
  const style = getComputedStyle(tile)
  const root = document.documentElement.style
  root.setProperty("--tile-color", style.backgroundColor)
  root.setProperty("--tile-radius", style.borderRadius)
  root.setProperty("--tile-left", `${box.left}px`)
  root.setProperty("--tile-top", `${box.top}px`)
  root.setProperty("--tile-width", `${box.width}px`)
  root.setProperty("--tile-height", `${box.height}px`)
  return menu.scrollTop
}

/**
 * Ready the menu's tiles by where each sits relative to the chosen game's. Leaving the menu, name them
 * for snapshots; coming back, slide the other tiles themselves in. Returns a function that undoes it.
 */
function prepareTiles(
  /** The chosen game. */
  id: string,
  /** Whether the menu is the outgoing screen or the incoming one. */
  direction: "leave" | "arrive",
) {
  const tiles = [...document.querySelectorAll<HTMLElement>("[data-tile]")]
  const chosen = tiles.findIndex(tile => tile.dataset.tile === id)
  tiles.forEach((tile, i) => {
    const place = i < chosen ? "above" : i > chosen ? "below" : "chosen"
    if (direction === "leave") {
      tile.style.viewTransitionName = `tile-${tile.dataset.tile}`
      tile.style.setProperty("view-transition-class", `tile-${place}`)
    } else if (place !== "chosen") tile.dataset.arrive = place
  })
  return () => {
    for (const tile of tiles) {
      tile.style.removeProperty("view-transition-name")
      tile.style.removeProperty("view-transition-class")
      delete tile.dataset.arrive
    }
  }
}

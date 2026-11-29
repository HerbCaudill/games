import { useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from "react"

/**
 * Drag a tile onto another to swap them. While a tile is held, the tile under it slides over to
 * the held tile's place; let go and they trade places for good. A tile let go anywhere else slides
 * back. A press that barely moves is left to the tile's click.
 */
export function useTileDrag(
  /** The grid of tiles, positioned so the tiles' offsets are measured from it. */
  grid: RefObject<HTMLDivElement | null>,
  /** The words on the tiles, in board order. */
  words: string[],
  /** Called when one word's tile is dropped on another's. */
  onSwap: (word: string, other: string) => void,
) {
  const pointer = useRef<Press>(undefined)
  const [drag, setDrag] = useState<Drag>()
  // A just-dropped tile, held where it was let go for one frame so it can slide to its new place.
  const [landing, setLanding] = useState<{ word: string; from: Point }>()
  const dragged = useRef(false)

  useLayoutEffect(() => {
    if (!landing) return
    // Flush the held position as the transition's starting point before letting go of it.
    grid.current?.getBoundingClientRect()
    setLanding(undefined)
  }, [landing, grid])

  /** The tile the held tile's center is over, if another, and how far it is from the held tile's place. */
  const overTile = (p: Press, offset: Point) => {
    const home = p.slots[p.index]
    const x = home.x + home.width / 2 + offset[0]
    const y = home.y + home.height / 2 + offset[1]
    const index = p.slots.findIndex(
      slot =>
        Math.abs(x - (slot.x + slot.width / 2)) <= slot.width / 2 + p.gap / 2 &&
        Math.abs(y - (slot.y + slot.height / 2)) <= slot.height / 2 + p.gap / 2,
    )
    if (index < 0 || index === p.index) return undefined
    const to = p.slots[index]
    return { word: words[index], toHome: [home.x - to.x, home.y - to.y] as Point }
  }

  const down = (event: PointerEvent<HTMLElement>, word: string) => {
    dragged.current = false
    if (pointer.current || event.button !== 0 || !grid.current) return
    const tiles = [...grid.current.querySelectorAll<HTMLElement>("button")]
    const slots = tiles.map(tile => ({
      x: tile.offsetLeft,
      y: tile.offsetTop,
      width: tile.offsetWidth,
      height: tile.offsetHeight,
    }))
    event.currentTarget.setPointerCapture(event.pointerId)
    pointer.current = {
      word,
      index: words.indexOf(word),
      id: event.pointerId,
      start: [event.clientX, event.clientY],
      slots,
      gap: slots.length > 1 ? slots[1].x - slots[0].x - slots[0].width : 0,
      moved: false,
    }
  }

  const move = (event: PointerEvent) => {
    const p = pointer.current
    if (!p || p.id !== event.pointerId) return
    const offset: Point = [event.clientX - p.start[0], event.clientY - p.start[1]]
    if (!p.moved && Math.hypot(...offset) < TAP_SLOP) return
    p.moved = true
    setDrag({ word: p.word, offset, over: overTile(p, offset) })
  }

  const up = (event: PointerEvent) => {
    const p = pointer.current
    if (!p || p.id !== event.pointerId) return
    pointer.current = undefined
    if (!p.moved) return
    dragged.current = true
    setDrag(undefined)
    const offset: Point = [event.clientX - p.start[0], event.clientY - p.start[1]]
    const over = overTile(p, offset)
    if (!over) return
    // It lands in the other tile's place, which is `toHome` away from its own.
    setLanding({ word: p.word, from: [offset[0] + over.toHome[0], offset[1] + over.toHome[1]] })
    onSwap(p.word, over.word)
  }

  const cancel = () => {
    pointer.current = undefined
    setDrag(undefined)
  }

  /** How far a tile is shifted from its place, as a CSS `translate` value. */
  const shift = (word: string) => {
    const offset =
      landing?.word === word
        ? landing.from
        : drag?.word === word
          ? drag.offset
          : drag?.over?.word === word
            ? drag.over.toHome
            : undefined
    return offset ? `${offset[0]}px ${offset[1]}px` : undefined
  }

  /** Whether a click on a tile just ended a drag, so it shouldn't toggle the tile. */
  const endedDrag = () => {
    const was = dragged.current
    dragged.current = false
    return was
  }

  return {
    /** The word being dragged, if any. */
    dragging: drag?.word,
    /** Whether tiles should jump to their places this frame rather than slide. */
    still: !!landing,
    shift,
    endedDrag,
    handlers: (word: string) => ({
      onPointerDown: (event: PointerEvent<HTMLElement>) => down(event, word),
      onPointerMove: move,
      onPointerUp: up,
      onPointerCancel: cancel,
    }),
  }
}

// CONSTANTS

/** How far, in pixels, a press can move and still count as a tap. */
const TAP_SLOP = 6

type Point = [number, number]

/** A tile's place in the grid, in pixels from the grid's corner. */
type Slot = { x: number; y: number; width: number; height: number }

/** A press on a tile that may become a drag. */
type Press = {
  /** The pressed tile's word. */
  word: string
  /** Its place in board order. */
  index: number
  /** The pointer pressing it. */
  id: number
  /** Where the press began, in client pixels. */
  start: Point
  /** Every tile's place when the press began. */
  slots: Slot[]
  /** The space between tiles. */
  gap: number
  /** Whether it has moved far enough to be a drag. */
  moved: boolean
}

/** A tile being dragged. */
type Drag = {
  /** Its word. */
  word: string
  /** How far it has moved from its place. */
  offset: Point
  /** The tile it's over, which slides to the dragged tile's place to make room. */
  over?: {
    /** Its word. */
    word: string
    /** How far it is from the dragged tile's place. */
    toHome: Point
  }
}

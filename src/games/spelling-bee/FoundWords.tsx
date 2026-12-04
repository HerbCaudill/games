import { IconChevronDown } from "@tabler/icons-react"
import { useLayoutEffect, useRef, useState, type RefObject } from "react"
import { cn } from "@/lib/utils"

/**
 * The words found so far, behind a bar that opens them. Closed, the bar shows as many of the newest
 * words as fit, newest first; open, it gives the count and pages through the words sideways. On
 * phones the open list covers the board instead of pushing it down, as in the NYT app.
 */
export function FoundWords(
  /** The component props. */
  { found, pangrams }: Props,
) {
  const [open, setOpen] = useState(false)
  const recent = useRecentWordMotion(found, open)
  return (
    <div className="relative h-10 md:h-auto">
      <div
        className={cn(
          "bg-card rounded-lg border max-md:absolute max-md:inset-x-0 max-md:top-0 max-md:z-20",
          open && "max-md:shadow-lg",
        )}
      >
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(o => !o)}
          aria-label={`You have found ${found.length} ${found.length === 1 ? "word" : "words"}`}
          className="flex h-10 w-full items-center justify-between gap-3 px-3 text-left text-base"
        >
          {open ? (
            <span>
              You have found {found.length} {found.length === 1 ? "word" : "words"}
            </span>
          ) : found.length ? (
            // Newest first, from the left: whole words that don't fit wrap out of sight.
            <span className="flex h-10 min-w-0 flex-1 flex-wrap gap-x-2 overflow-hidden">
              {[...found].reverse().map(word => (
                <span
                  key={word}
                  ref={recent(word)}
                  className={cn(
                    "flex h-10 items-center whitespace-nowrap",
                    pangrams.includes(word) && "font-semibold",
                  )}
                >
                  {capitalize(word)}
                </span>
              ))}
            </span>
          ) : (
            <span className="text-muted-foreground">Your words</span>
          )}
          <IconChevronDown
            className={cn("size-4 transition-transform", open && "rotate-180")}
            aria-hidden="true"
          />
        </button>
        {open && <WordPages words={[...found].sort()} pangrams={pangrams} />}
      </div>
    </div>
  )
}

/**
 * The open list: two columns a page, filling the first column before the second, with dots below
 * to show and pick the page. Swipe or scroll sideways to turn the page, like the NYT list.
 */
function WordPages(
  /** The component props. */
  { words, pangrams }: Pick<Props, "pangrams"> & { words: string[] },
) {
  const pager = useRef<HTMLDivElement>(null)
  const rows = useFittedRows(pager)
  const [current, setCurrent] = useState(0)
  const pages = chunk(words, rows * 2)
  return (
    <div className="pb-2 text-sm">
      <div
        ref={pager}
        role="list"
        aria-label="Found words"
        onScroll={e =>
          setCurrent(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))
        }
        className="flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain"
      >
        {pages.map((page, i) => (
          <div
            key={i}
            className="grid w-full shrink-0 snap-start grid-flow-col grid-cols-2 content-start gap-x-6 px-3"
            style={{ gridTemplateRows: `repeat(${rows}, ${ROW_PX}px)` }}
          >
            {page.map(word => (
              <div
                key={word}
                role="listitem"
                className={cn(
                  "flex items-center border-b",
                  pangrams.includes(word) && "font-semibold",
                )}
              >
                {capitalize(word)}
              </div>
            ))}
          </div>
        ))}
      </div>
      {pages.length > 1 && (
        <div className="flex h-8 items-center justify-center">
          {pages.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Page ${i + 1}`}
              aria-current={i === current}
              onClick={() =>
                pager.current!.scrollTo({
                  left: i * pager.current!.clientWidth,
                  behavior: "smooth",
                })
              }
              className="flex size-7 items-center justify-center"
            >
              <span
                className={cn(
                  "border-foreground size-2 rounded-full border",
                  i === current && "bg-foreground",
                )}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * How many rows a page of the open list holds: the full count where there's room, fewer where the
 * screen is too short to show a whole page and its dots.
 */
function useFittedRows(
  /** The element holding the pages. */
  pager: RefObject<HTMLElement | null>,
) {
  const [rows, setRows] = useState(PAGE_ROWS)
  useLayoutEffect(() => {
    const fit = () => {
      const room = innerHeight - pager.current!.getBoundingClientRect().top - DOTS_PX - MARGIN_PX
      setRows(Math.max(MIN_ROWS, Math.min(PAGE_ROWS, Math.floor(room / ROW_PX))))
    }
    fit()
    addEventListener("resize", fit)
    return () => removeEventListener("resize", fit)
  }, [pager])
  return rows
}

/** The items split into runs of the given size. */
function chunk<T>(
  /** The items. */
  items: T[],
  /** Items in each run. */
  size: number,
) {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size),
  )
}

/**
 * Animate the closed bar when a word is found: the older words slide over to make room, then the
 * new word types in. Returns a ref for each word's element.
 */
function useRecentWordMotion(
  /** Words found so far, in the order found. */
  found: string[],
  /** Whether the list is open, hiding the bar's words. */
  open: boolean,
) {
  const elements = useRef(new Map<string, HTMLElement>())
  const lefts = useRef(new Map<string, number>())
  // The words the bar last showed; unset when it first shows or closes again, so nothing animates then.
  const shown = useRef<Set<string>>(undefined)

  useLayoutEffect(() => {
    const before = lefts.current
    lefts.current = new Map(
      [...elements.current].map(([word, el]) => [word, el.getBoundingClientRect().left]),
    )
    const known = shown.current
    shown.current = open ? undefined : new Set(found)
    if (!known || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const moves = [...elements.current].flatMap(([word, el]) => {
      const was = before.get(word)
      const now = lefts.current.get(word)!
      return known.has(word) && was !== undefined && was !== now ? [{ el, by: was - now }] : []
    })
    for (const { el, by } of moves)
      el.animate([{ transform: `translateX(${by}px)` }, { transform: "none" }], {
        duration: SLIDE_MS,
        easing: "ease-out",
      })
    // Once the others have made room, the new word types in.
    for (const [word, el] of elements.current)
      if (!known.has(word))
        el.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], {
          delay: moves.length ? SLIDE_MS : 0,
          duration: TYPE_MS * word.length,
          easing: `steps(${word.length}, jump-start)`,
          fill: "backwards",
        })
  }, [found, open])

  return (word: string) => (el: HTMLElement | null) => {
    if (el) elements.current.set(word, el)
    else elements.current.delete(word)
  }
}

/** A word with its first letter capitalized. */
function capitalize(
  /** The word. */
  word: string,
) {
  return word[0].toUpperCase() + word.slice(1)
}

// CONSTANTS

/** How long each letter of a newly found word takes to appear in the bar. */
const TYPE_MS = 40

/** How long the older words take to slide over for a new one. */
const SLIDE_MS = 250

/** Rows on a page of the open list where the screen has room, as in the NYT list. */
const PAGE_ROWS = 12

/** The fewest rows a page gets on a short screen. */
const MIN_ROWS = 6

/** Height of a row in the open list. */
const ROW_PX = 32

/** Height of the page dots below the list, with the list's bottom padding. */
const DOTS_PX = 40

/** Room left between the list and the bottom of the screen. */
const MARGIN_PX = 16

type Props = {
  /** Words found so far, lowercase. */
  found: string[]
  /** The puzzle's pangrams, shown bold. */
  pangrams: string[]
}

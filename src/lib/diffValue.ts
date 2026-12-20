import { isEqual } from "./isEqual"

/** A patch that turns one JSON value into another, naming only what changed; undefined when nothing did. */
export function diffValue(
  /** The value before. */
  from: unknown,
  /** The value after. */
  to: unknown,
): Patch | undefined {
  if (isEqual(from, to)) return undefined
  if (!sameShape(from, to)) return to === undefined ? [] : [to]
  const [a, b] = [from, to] as Record<string, unknown>[]
  const patch: { [key: string]: Patch } = {}
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const change = diffValue(a[key], b[key])
    if (change) patch[key] = change
  }
  return patch
}

/** Whether two values are both objects, or both arrays of the same length, so a patch can name their parts. */
function sameShape(
  /** One value. */
  a: unknown,
  /** The other. */
  b: unknown,
) {
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false
  if (Array.isArray(a) || Array.isArray(b))
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length
  return true
}

// TYPES

/**
 * How to turn one JSON value into another: `[value]` replaces it, `[]` removes it, and an object
 * changes only the keys or array items it names.
 */
export type Patch = [] | [unknown] | { [key: string]: Patch }

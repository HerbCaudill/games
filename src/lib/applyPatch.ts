import type { Patch } from "./diffValue"

/** Apply a patch from `diffValue`, leaving the value given unchanged. */
export function applyPatch<T>(
  /** The value before. */
  value: T,
  /** The changes to make. */
  patch: Patch,
): T {
  if (Array.isArray(patch)) return patch[0] as T
  const result = (Array.isArray(value) ? [...value] : { ...value }) as Record<string, unknown>
  for (const [key, change] of Object.entries(patch)) {
    if (Array.isArray(change) && change.length === 0) delete result[key]
    else result[key] = applyPatch(result[key], change)
  }
  return result as T
}

/** Swap two words' places, leaving every other word where it is. */
export function swapWords(
  /** Words in board order. */
  order: string[],
  /** One word. */
  a: string,
  /** The other word. */
  b: string,
) {
  return order.map(word => (word === a ? b : word === b ? a : word))
}

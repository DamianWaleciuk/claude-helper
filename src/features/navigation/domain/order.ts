/** The rows with ours moved to where `below` others are under it; the others keep their order. */
export const placeRow = <Row>(rows: readonly Row[], isOwn: (row: Row) => boolean, below: number): Row[] => {
  const own = rows.filter(isOwn)
  const others = rows.filter(row => !isOwn(row))
  const at = Math.max(0, others.length - Math.max(0, below))
  return [...others.slice(0, at), ...own, ...others.slice(at)]
}

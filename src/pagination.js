export const PAGE_SIZE = 25

export function paginateRecords(records, requestedPage = 1, pageSize = PAGE_SIZE) {
  const totalItems = records.length
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / pageSize)
  const parsedPage = Number.isFinite(Number(requestedPage))
    ? Math.trunc(Number(requestedPage))
    : 1
  const page =
    totalPages === 0 ? 1 : Math.min(Math.max(1, parsedPage), totalPages)
  const startIndex = totalItems === 0 ? 0 : (page - 1) * pageSize
  const items = records.slice(startIndex, startIndex + pageSize)
  const endIndex = startIndex + items.length

  return {
    items,
    page,
    pageSize,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
    hasPrevious: page > 1,
    hasNext: page < totalPages,
  }
}

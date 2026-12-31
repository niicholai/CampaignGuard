import { describe, expect, it } from 'vitest'
import { PAGE_SIZE, paginateRecords } from '../src/pagination.js'

function makeRecords(count) {
  return Array.from({ length: count }, (_, index) => ({ number: index + 1 }))
}

describe('Validation pagination', () => {
  it('uses 25 rows per page and returns the first page details', () => {
    const result = paginateRecords(makeRecords(200), 1)
    expect(PAGE_SIZE).toBe(25)
    expect(result.items).toHaveLength(25)
    expect(result.items[0].number).toBe(1)
    expect(result.totalPages).toBe(8)
    expect(result.startIndex).toBe(0)
    expect(result.endIndex).toBe(25)
    expect(result.hasPrevious).toBe(false)
    expect(result.hasNext).toBe(true)
  })

  it('returns partial and final pages correctly', () => {
    const pageTwo = paginateRecords(makeRecords(50), 2)
    expect(pageTwo.items).toHaveLength(25)
    expect(pageTwo.items[0].number).toBe(26)
    expect(pageTwo.items[24].number).toBe(50)
    expect(pageTwo.hasPrevious).toBe(true)
    expect(pageTwo.hasNext).toBe(false)

    const partial = paginateRecords(makeRecords(30), 2)
    expect(partial.items).toHaveLength(5)
    expect(partial.items[0].number).toBe(26)
    expect(partial.startIndex).toBe(25)
    expect(partial.endIndex).toBe(30)
    expect(partial.hasNext).toBe(false)
  })

  it('clamps page numbers and handles one-page and empty results', () => {
    expect(paginateRecords(makeRecords(100), 999).page).toBe(4)
    expect(paginateRecords(makeRecords(100), 0).page).toBe(1)
    expect(paginateRecords(makeRecords(10), 1).totalPages).toBe(1)
    expect(paginateRecords(makeRecords(10), 1).hasNext).toBe(false)

    const empty = paginateRecords([], 1)
    expect(empty.items).toEqual([])
    expect(empty.totalPages).toBe(0)
    expect(empty.totalItems).toBe(0)
    expect(empty.hasPrevious).toBe(false)
    expect(empty.hasNext).toBe(false)
  })
})

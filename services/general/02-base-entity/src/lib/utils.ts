import crypto from 'crypto'

export function generateRandId(): string {
  return crypto.randomBytes(12).toString('base64').replace(/\+/g, '').replace(/\//g, '')
}

export function isRowId(id: string): boolean {
  return /^\d+$/.test(id)
}

const DEFAULT_PAGE = 1
const DEFAULT_LIMIT = 20
const MAX_LIMIT = 100

export function paginationParams(query: Record<string, unknown>) {
  const page = Math.max(1, parseInt(String(query.page), 10) || DEFAULT_PAGE)
  const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(String(query.limit), 10) || DEFAULT_LIMIT))
  const offset = (page - 1) * limit
  return { page, limit, offset }
}

export { DEFAULT_PAGE, DEFAULT_LIMIT, MAX_LIMIT }

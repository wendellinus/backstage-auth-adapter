import { randomUUID } from 'node:crypto'
import { roles, users } from '../../data/mock-db.js'
import type { PageRequest, PageResponse, Role } from '../../shared/types.js'

interface RoleFilter {
  title?: string
  code?: string
  status?: number
}

const paginate = <T>(items: T[], current: number, size: number): PageResponse<T> => {
  const start = (current - 1) * size
  const records = items.slice(start, start + size)
  return {
    records,
    total: items.length,
    current,
    size,
    hasMore: current * size < items.length,
  }
}

const normalizeRoleCode = (code: string): string => code.trim().toUpperCase()

export const getRoleById = (id: string): Role => {
  const role = roles.find((item) => item.id === id)
  if (!role) {
    throw new Error('Role not found')
  }
  return role
}

export const getRoleListPage = (payload: PageRequest<RoleFilter>): PageResponse<Role> => {
  const { current, size, input } = payload
  const filtered = roles.filter((item) => {
    if (input?.title && !item.title.toLowerCase().includes(input.title.toLowerCase())) {
      return false
    }
    if (input?.code && !item.code.toLowerCase().includes(input.code.toLowerCase())) {
      return false
    }
    if (typeof input?.status === 'number' && item.status !== input.status) {
      return false
    }
    return true
  })
  return paginate(filtered, current, size)
}

export const getRoleSelectPage = (payload: {
  current: number
  size: number
  keyword?: string
}): PageResponse<Role> => {
  const { current, size, keyword } = payload
  const filtered = keyword
    ? roles.filter((item) =>
        `${item.title} ${item.code}`.toLowerCase().includes(keyword.toLowerCase())
      )
    : roles
  return paginate(filtered, current, size)
}

export const createRole = (payload: { title: string; code: string }): void => {
  const normalizedCode = normalizeRoleCode(payload.code)
  roles.unshift({
    id: randomUUID(),
    title: payload.title,
    code: normalizedCode,
    permissions:
      normalizedCode === 'ADMIN'
        ? ['permission.role', 'permission.user']
        : ['permission.user'],
    status: 1,
    created_at: new Date().toISOString(),
  })
}

export const deleteRole = (id: string): void => {
  const hasUsers = users.some((item) => item.role_id === id)
  if (hasUsers) {
    throw new Error('Role is still assigned to users')
  }
  const index = roles.findIndex((item) => item.id === id)
  if (index === -1) {
    throw new Error('Role not found')
  }
  roles.splice(index, 1)
}

export const batchDeleteRole = (ids: string[]): number => {
  let count = 0
  ids.forEach((id) => {
    const hasUsers = users.some((item) => item.role_id === id)
    if (hasUsers) {
      return
    }
    const index = roles.findIndex((item) => item.id === id)
    if (index >= 0) {
      roles.splice(index, 1)
      count += 1
    }
  })
  return count
}

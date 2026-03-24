import { randomUUID } from 'node:crypto'
import { roles, users } from '../../data/mock-db.js'
import type { PageRequest, PageResponse, PublicUser, User } from '../../shared/types.js'
import { buildUserView } from '../auth/service.js'

interface UserFilter {
  username?: string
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

const getRole = (roleId: string) => {
  const role = roles.find((item) => item.id === roleId)
  if (!role) {
    throw new Error('Role not found')
  }
  return role
}

const getUserRecord = (id: string): User => {
  const user = users.find((item) => item.id === id)
  if (!user) {
    throw new Error('User not found')
  }
  return user
}

export const getUserById = (id: string): PublicUser => buildUserView(getUserRecord(id))

export const getUserListPage = (payload: PageRequest<UserFilter>): PageResponse<PublicUser> => {
  const { current, size, input } = payload
  const filtered = users.filter((item) => {
    if (input?.username && !item.username.toLowerCase().includes(input.username.toLowerCase())) {
      return false
    }
    if (typeof input?.status === 'number' && item.status !== input.status) {
      return false
    }
    return true
  })
  return paginate(filtered.map(buildUserView), current, size)
}

export const createUser = (payload: {
  phone?: string
  username: string
  password: string
  role_id: string
}): void => {
  const role = getRole(payload.role_id)
  users.unshift({
    id: randomUUID(),
    phone: payload.phone ?? '',
    username: payload.username,
    password: payload.password,
    role_id: role.id,
    role_code: role.code,
    permission: [...role.permissions],
    status: 1,
    created_at: new Date().toISOString(),
  })
}

export const updateUser = (payload: {
  id: string
  phone?: string
  username: string
  role_id: string
}): void => {
  const user = getUserRecord(payload.id)
  const role = getRole(payload.role_id)
  user.phone = payload.phone ?? user.phone
  user.username = payload.username
  user.role_id = role.id
  user.role_code = role.code
  user.permission = [...role.permissions]
}

export const deleteUser = (id: string): void => {
  const index = users.findIndex((item) => item.id === id)
  if (index === -1) {
    throw new Error('User not found')
  }
  users.splice(index, 1)
}

export const batchDeleteUser = (ids: string[]): number => {
  let count = 0
  ids.forEach((id) => {
    const index = users.findIndex((item) => item.id === id)
    if (index >= 0) {
      users.splice(index, 1)
      count += 1
    }
  })
  return count
}

export const changePassword = (
  payload: { old_password: string; new_password: string },
  userId: string
): void => {
  const user = getUserRecord(userId)
  if (user.password !== payload.old_password) {
    throw new Error('Old password is incorrect')
  }
  user.password = payload.new_password
}

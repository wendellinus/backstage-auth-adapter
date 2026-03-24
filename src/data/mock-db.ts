import type { Role, User } from '../shared/types.js'

const now = '2026-03-19 10:00:00'

const createSeedRoles = (): Role[] => [
  {
    id: 'role-admin',
    title: 'Administrator',
    code: 'ADMIN',
    permissions: ['permission.role', 'permission.user'],
    status: 1,
    created_at: now,
  },
  {
    id: 'role-editor',
    title: 'Editor',
    code: 'EDITOR',
    permissions: ['permission.user'],
    status: 1,
    created_at: now,
  },
]

const createSeedUsers = (): User[] => [
  {
    id: 'user-admin',
    phone: '13800000000',
    username: 'admin',
    password: '123456',
    role_id: 'role-admin',
    role_code: 'ADMIN',
    permission: ['permission.role', 'permission.user'],
    status: 1,
    created_at: now,
  },
  {
    id: 'user-editor',
    phone: '13900000000',
    username: 'editor',
    password: '123456',
    role_id: 'role-editor',
    role_code: 'EDITOR',
    permission: ['permission.user'],
    status: 1,
    created_at: now,
  },
]

export const roles: Role[] = createSeedRoles()

export const users: User[] = createSeedUsers()

export const resetMockData = (): void => {
  roles.splice(0, roles.length, ...createSeedRoles())
  users.splice(0, users.length, ...createSeedUsers())
}

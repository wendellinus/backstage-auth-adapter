import type { FastifyInstance } from 'fastify'
import env from '../../config/env.js'
import { roles, users } from '../../data/mock-db.js'
import type { LoginResponse, PublicUser, RefreshResponse, Role, User } from '../../shared/types.js'

const toPublicUser = (user: User): PublicUser => {
  const { password, ...rest } = user
  return rest
}

const findRole = (roleId: string): Role => {
  const role = roles.find((item) => item.id === roleId)
  if (!role) {
    throw new Error('Role not found')
  }
  return role
}

export const buildUserView = (user: User): PublicUser => {
  const role = findRole(user.role_id)
  return {
    ...toPublicUser(user),
    role_code: role.code,
    permission: [...role.permissions],
  }
}

const durationPattern = /^(\d+)(ms|s|m|h|d)?$/i

const toDurationMs = (value: string | number): number => {
  if (typeof value === 'number') {
    return value * 1000
  }

  const normalized = value.trim()
  const match = normalized.match(durationPattern)
  if (!match) {
    throw new Error(`Unsupported duration format: ${value}`)
  }

  const amount = Number(match[1])
  const unit = (match[2] ?? 'ms').toLowerCase()

  switch (unit) {
    case 'ms':
      return amount
    case 's':
      return amount * 1000
    case 'm':
      return amount * 60 * 1000
    case 'h':
      return amount * 60 * 60 * 1000
    case 'd':
      return amount * 24 * 60 * 60 * 1000
    default:
      throw new Error(`Unsupported duration unit: ${unit}`)
  }
}

export const login = async (
  fastify: FastifyInstance,
  username: string,
  password: string
): Promise<LoginResponse> => {
  const user = users.find((item) => item.username === username && item.password === password)
  if (!user) {
    throw new Error('Invalid username or password')
  }

  const token = await fastify.jwt.sign(
    { userId: user.id, type: 'access' },
    { expiresIn: env.jwtExpiresIn }
  )
  const refreshToken = await fastify.jwt.sign(
    { userId: user.id, type: 'refresh' },
    { expiresIn: env.refreshExpiresIn, key: env.refreshSecret }
  )

  return {
    token,
    refresh_token: refreshToken,
    id: user.id,
  }
}

export const refresh = async (
  fastify: FastifyInstance,
  refreshToken: string
): Promise<RefreshResponse> => {
  const decoded = await fastify.jwt.verify<{ userId: string; type: 'access' | 'refresh' }>(
    refreshToken,
    { key: env.refreshSecret }
  )
  if (decoded.type !== 'refresh') {
    throw new Error('Invalid refresh token')
  }

  const user = users.find((item) => item.id === decoded.userId)
  if (!user) {
    throw new Error('User not found')
  }

  const nextToken = await fastify.jwt.sign(
    { userId: user.id, type: 'access' },
    { expiresIn: env.jwtExpiresIn }
  )
  const nextRefreshToken = await fastify.jwt.sign(
    { userId: user.id, type: 'refresh' },
    { expiresIn: env.refreshExpiresIn, key: env.refreshSecret }
  )

  return {
    token: nextToken,
    refresh_token: nextRefreshToken,
    expires_at: Date.now() + toDurationMs(env.jwtExpiresIn),
  }
}

export const getCurrentUser = (userId: string): PublicUser => {
  const user = users.find((item) => item.id === userId)
  if (!user) {
    throw new Error('User not found')
  }
  return buildUserView(user)
}

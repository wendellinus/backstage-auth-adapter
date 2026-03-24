import type { FastifyPluginAsync } from 'fastify'
import { getCurrentUser, login, refresh } from './service.js'
import type { LoginRequest, RefreshRequest } from '../../shared/types.js'

const authRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post<{ Body: LoginRequest }>('/login', async (request, reply) => {
    try {
      const result = await login(fastify, request.body.username, request.body.password)
      reply.send({ code: 200, message: 'ok', data: result })
    } catch (error) {
      reply.code(401).send({
        code: 401,
        message: error instanceof Error ? error.message : 'Login failed',
        data: null,
      })
    }
  })

  fastify.post<{ Body: RefreshRequest }>('/refresh', async (request, reply) => {
    try {
      const result = await refresh(fastify, request.body.refresh_token)
      reply.send({ code: 200, message: 'ok', data: result })
    } catch (error) {
      reply.code(401).send({
        code: 401,
        message: error instanceof Error ? error.message : 'Refresh failed',
        data: null,
      })
    }
  })

  fastify.get('/logout', async (_request, reply) => {
    reply.send({ code: 200, message: 'ok', data: null })
  })

  fastify.get('/user/current', { preHandler: fastify.authenticate }, async (request, reply) => {
    try {
      const result = getCurrentUser(request.user.userId)
      reply.send({ code: 200, message: 'ok', data: result })
    } catch (error) {
      reply.code(404).send({
        code: 404,
        message: error instanceof Error ? error.message : 'User not found',
        data: null,
      })
    }
  })
}

export default authRoutes

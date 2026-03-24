import type { FastifyPluginAsync } from 'fastify'
import {
  batchDeleteUser,
  changePassword,
  createUser,
  deleteUser,
  getUserById,
  getUserListPage,
  updateUser,
} from './service.js'

const userRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate)

  fastify.get('/user', async (request, reply) => {
    try {
      const id = (request.query as { id?: string }).id ?? ''
      const result = getUserById(id)
      reply.send({ code: 200, message: 'ok', data: result })
    } catch (error) {
      reply.code(404).send({
        code: 404,
        message: error instanceof Error ? error.message : 'User not found',
        data: null,
      })
    }
  })

  fastify.post('/user/list/page', async (request, reply) => {
    const result = getUserListPage(request.body as { current: number; size: number; input?: object })
    reply.send({ code: 200, message: 'ok', data: result })
  })

  fastify.post('/user', async (request, reply) => {
    try {
      createUser(
        request.body as {
          phone?: string
          username: string
          password: string
          role_id: string
        }
      )
      reply.send({ code: 200, message: 'ok', data: null })
    } catch (error) {
      reply.code(400).send({
        code: 400,
        message: error instanceof Error ? error.message : 'Create failed',
        data: null,
      })
    }
  })

  fastify.put('/user', async (request, reply) => {
    try {
      updateUser(
        request.body as {
          id: string
          phone?: string
          username: string
          role_id: string
        }
      )
      reply.send({ code: 200, message: 'ok', data: null })
    } catch (error) {
      reply.code(400).send({
        code: 400,
        message: error instanceof Error ? error.message : 'Update failed',
        data: null,
      })
    }
  })

  fastify.delete('/user', async (request, reply) => {
    try {
      const id = (request.query as { id?: string }).id ?? ''
      deleteUser(id)
      reply.send({ code: 200, message: 'ok', data: null })
    } catch (error) {
      reply.code(404).send({
        code: 404,
        message: error instanceof Error ? error.message : 'Delete failed',
        data: null,
      })
    }
  })

  fastify.delete('/user/batch', async (request, reply) => {
    const count = batchDeleteUser(((request.body as { ids?: string[] }).ids ?? []))
    reply.send({ code: 200, message: 'ok', data: count })
  })

  fastify.put('/user/password', async (request, reply) => {
    try {
      changePassword(
        request.body as { old_password: string; new_password: string },
        request.user.userId
      )
      reply.send({ code: 200, message: 'ok', data: null })
    } catch (error) {
      reply.code(400).send({
        code: 400,
        message: error instanceof Error ? error.message : 'Password change failed',
        data: null,
      })
    }
  })
}

export default userRoutes

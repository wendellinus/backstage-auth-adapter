import type { FastifyPluginAsync } from 'fastify'
import {
  batchDeleteRole,
  createRole,
  deleteRole,
  getRoleById,
  getRoleListPage,
  getRoleSelectPage,
} from './service.js'

const roleRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate)

  fastify.get('/role', async (request, reply) => {
    try {
      const id = (request.query as { id?: string }).id ?? ''
      const result = getRoleById(id)
      reply.send({ code: 200, message: 'ok', data: result })
    } catch (error) {
      reply.code(404).send({
        code: 404,
        message: error instanceof Error ? error.message : 'Role not found',
        data: null,
      })
    }
  })

  fastify.post('/role/list/page', async (request, reply) => {
    const result = getRoleListPage(request.body as { current: number; size: number; input?: object })
    reply.send({ code: 200, message: 'ok', data: result })
  })

  fastify.post('/role/select/page', async (request, reply) => {
    const result = getRoleSelectPage(request.body as { current: number; size: number; keyword?: string })
    reply.send({ code: 200, message: 'ok', data: result })
  })

  fastify.post('/role', async (request, reply) => {
    createRole(request.body as { title: string; code: string })
    reply.send({ code: 200, message: 'ok', data: null })
  })

  fastify.delete('/role', async (request, reply) => {
    try {
      const id = (request.query as { id?: string }).id ?? ''
      deleteRole(id)
      reply.send({ code: 200, message: 'ok', data: null })
    } catch (error) {
      reply.code(400).send({
        code: 400,
        message: error instanceof Error ? error.message : 'Delete failed',
        data: null,
      })
    }
  })

  fastify.delete('/role/batch', async (request, reply) => {
    const count = batchDeleteRole(((request.body as { ids?: string[] }).ids ?? []))
    reply.send({ code: 200, message: 'ok', data: count })
  })
}

export default roleRoutes

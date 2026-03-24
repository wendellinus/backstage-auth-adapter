import fp from 'fastify-plugin'
import jwt from '@fastify/jwt'
import type { FastifyReply, FastifyRequest } from 'fastify'
import env from '../config/env.js'

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: {
      userId: string
      type: 'access' | 'refresh'
    }
    user: {
      userId: string
      type: 'access' | 'refresh'
    }
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>
  }
}

export default fp(async (fastify) => {
  await fastify.register(jwt, {
    secret: env.jwtSecret,
  })

  fastify.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await request.jwtVerify()
    } catch {
      return reply.code(401).send({
        code: 401,
        message: 'Unauthorized',
        data: null,
      })
    }
  })
})

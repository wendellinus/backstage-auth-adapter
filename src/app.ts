import Fastify from 'fastify'
import cors from '@fastify/cors'
import env from './config/env.js'
import authPlugin from './plugins/auth.js'
import authRoutes from './modules/auth/routes.js'
import roleRoutes from './modules/roles/routes.js'
import userRoutes from './modules/users/routes.js'

const createLoggerConfig = () => {
  if (process.env.NODE_ENV === 'test') {
    return false
  }

  const usePrettyLogger = process.stdout.isTTY && process.env.LOG_PRETTY !== 'false'

  if (!usePrettyLogger) {
    return {
      base: undefined,
    }
  }

  return {
    base: undefined,
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:standard',
        ignore: 'pid,hostname',
        messageFormat: '{msg}',
      },
    },
  }
}

export const buildApp = () => {
  const app = Fastify({
    logger: createLoggerConfig(),
    disableRequestLogging: true,
  })

  void app.register(cors, {
    origin: env.corsOrigin,
    credentials: true,
  })

  void app.register(authPlugin)

  app.addHook('onRequest', async (request) => {
    request.log.info(`[${request.id}] -> ${request.method} ${request.url}`)
  })

  app.addHook('onResponse', async (request, reply) => {
    request.log.info(
      `[${request.id}] <- ${reply.statusCode} ${request.method} ${request.url} (${reply.elapsedTime.toFixed(2)} ms)`
    )
  })

  app.get('/health', async () => ({ code: 200, message: 'ok', data: { status: 'up' } }))

  void app.register(authRoutes, { prefix: env.apiPrefix })
  void app.register(userRoutes, { prefix: env.apiPrefix })
  void app.register(roleRoutes, { prefix: env.apiPrefix })

  return app
}

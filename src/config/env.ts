const env = {
  port: Number(process.env.PORT ?? 8080),
  host: process.env.HOST ?? '0.0.0.0',
  jwtSecret: process.env.JWT_SECRET ?? 'dev-access-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '2h',
  refreshSecret: process.env.REFRESH_SECRET ?? 'dev-refresh-secret',
  refreshExpiresIn: process.env.REFRESH_EXPIRES_IN ?? '7d',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  apiPrefix: process.env.API_PREFIX ?? '/v1',
}

export default env

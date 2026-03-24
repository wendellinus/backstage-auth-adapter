import assert from 'node:assert/strict'
import { buildApp } from './app.js'
import { resetMockData, roles } from './data/mock-db.js'

const runCase = async (name: string, fn: () => Promise<void>) => {
  try {
    resetMockData()
    await fn()
    console.log(`PASS ${name}`)
  } catch (error) {
    console.error(`FAIL ${name}`)
    throw error
  }
}

const loginAsAdmin = async () => {
  const app = buildApp()
  await app.ready()

  const response = await app.inject({
    method: 'POST',
    url: '/v1/login',
    payload: {
      username: 'admin',
      password: '123456',
    },
  })

  assert.equal(response.statusCode, 200)

  return {
    app,
    payload: response.json() as {
      code: number
      message: string
      data: {
        token: string
        refresh_token: string
        id: string
      }
    },
  }
}

const main = async () => {
  await runCase('POST /v1/login returns token, refresh token and user id', async () => {
    const { app, payload } = await loginAsAdmin()
    try {
      assert.equal(payload.code, 200)
      assert.equal(payload.message, 'ok')
      assert.equal(payload.data.id, 'user-admin')
      assert.equal(typeof payload.data.token, 'string')
      assert.equal(typeof payload.data.refresh_token, 'string')
      assert.ok(payload.data.token.length > 0)
      assert.ok(payload.data.refresh_token.length > 0)
    } finally {
      await app.close()
    }
  })

  await runCase('POST /v1/refresh returns a new token payload with expires_at', async () => {
    const { app, payload } = await loginAsAdmin()
    try {
      const response = await app.inject({
        method: 'POST',
        url: '/v1/refresh',
        payload: {
          refresh_token: payload.data.refresh_token,
        },
      })

      const refreshPayload = response.json() as {
        code: number
        data: {
          token: string
          refresh_token: string
          expires_at: number
        }
      }

      assert.equal(response.statusCode, 200)
      assert.equal(refreshPayload.code, 200)
      assert.equal(typeof refreshPayload.data.token, 'string')
      assert.equal(typeof refreshPayload.data.refresh_token, 'string')
      assert.equal(typeof refreshPayload.data.expires_at, 'number')
      assert.ok(refreshPayload.data.expires_at > Date.now())
    } finally {
      await app.close()
    }
  })

  await runCase('GET /v1/user/current returns role_code and permission array', async () => {
    const { app, payload } = await loginAsAdmin()
    try {
      const response = await app.inject({
        method: 'GET',
        url: '/v1/user/current',
        headers: {
          authorization: `Bearer ${payload.data.token}`,
        },
      })

      const userPayload = response.json() as {
        code: number
        data: {
          role_code: string
          permission: string[]
        }
      }

      assert.equal(response.statusCode, 200)
      assert.equal(userPayload.code, 200)
      assert.equal(userPayload.data.role_code, 'ADMIN')
      assert.deepEqual(userPayload.data.permission, ['permission.role', 'permission.user'])
    } finally {
      await app.close()
    }
  })

  await runCase('protected endpoints return 401 when no access token is provided', async () => {
    const app = buildApp()
    await app.ready()

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/v1/user/current',
      })

      const payload = response.json() as {
        code: number
        message: string
        data: null
      }

      assert.equal(response.statusCode, 401)
      assert.equal(payload.code, 401)
      assert.equal(payload.message, 'Unauthorized')
      assert.equal(payload.data, null)
    } finally {
      await app.close()
    }
  })

  await runCase('POST /v1/user/list/page returns hasMore', async () => {
    const { app, payload } = await loginAsAdmin()
    try {
      const response = await app.inject({
        method: 'POST',
        url: '/v1/user/list/page',
        headers: {
          authorization: `Bearer ${payload.data.token}`,
        },
        payload: {
          current: 1,
          size: 1,
        },
      })

      const pagePayload = response.json() as {
        code: number
        data: {
          total: number
          hasMore: boolean
          records: unknown[]
        }
      }

      assert.equal(response.statusCode, 200)
      assert.equal(pagePayload.code, 200)
      assert.equal(pagePayload.data.total, 2)
      assert.equal(pagePayload.data.records.length, 1)
      assert.equal(pagePayload.data.hasMore, true)
    } finally {
      await app.close()
    }
  })

  await runCase('POST /v1/role/select/page returns hasMore', async () => {
    const { app, payload } = await loginAsAdmin()
    try {
      const response = await app.inject({
        method: 'POST',
        url: '/v1/role/select/page',
        headers: {
          authorization: `Bearer ${payload.data.token}`,
        },
        payload: {
          current: 1,
          size: 1,
          keyword: '',
        },
      })

      const pagePayload = response.json() as {
        code: number
        data: {
          total: number
          hasMore: boolean
          records: unknown[]
        }
      }

      assert.equal(response.statusCode, 200)
      assert.equal(pagePayload.code, 200)
      assert.equal(pagePayload.data.total, 2)
      assert.equal(pagePayload.data.records.length, 1)
      assert.equal(pagePayload.data.hasMore, true)
    } finally {
      await app.close()
    }
  })

  await runCase('POST /v1/role with ADMIN code creates admin permissions', async () => {
    const { app, payload } = await loginAsAdmin()
    try {
      const response = await app.inject({
        method: 'POST',
        url: '/v1/role',
        headers: {
          authorization: `Bearer ${payload.data.token}`,
        },
        payload: {
          title: 'Another Admin',
          code: 'admin',
        },
      })

      assert.equal(response.statusCode, 200)
      assert.equal(roles[0]?.code, 'ADMIN')
      assert.deepEqual(roles[0]?.permissions, ['permission.role', 'permission.user'])
    } finally {
      await app.close()
    }
  })
}

void main()

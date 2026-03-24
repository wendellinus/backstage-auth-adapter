export interface ApiResponse<T> {
  code: number
  message: string
  data: T
}

export interface LoginRequest {
  username: string
  password: string
}

export interface LoginResponse {
  token: string
  refresh_token: string
  id: string
}

export interface RefreshRequest {
  refresh_token: string
}

export interface RefreshResponse {
  token: string
  refresh_token: string
  expires_at: number
}

export interface User {
  id: string
  phone: string
  username: string
  role_id: string
  role_code: string
  permission: string[]
  status: number
  created_at: string
  password: string
}

export interface PublicUser extends Omit<User, 'password'> {}

export interface Role {
  id: string
  title: string
  code: string
  permissions: string[]
  status: number
  created_at: string
}

export interface PageRequest<TInput = Record<string, unknown>> {
  current: number
  size: number
  input?: TInput
}

export interface PageResponse<T> {
  records: T[]
  total: number
  current: number
  size: number
  hasMore: boolean
}

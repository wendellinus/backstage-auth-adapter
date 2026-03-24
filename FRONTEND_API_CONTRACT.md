# 前端接口契约分析

## 文档背景

本文档用于梳理当前后台前端对本项目的真实接口依赖。

它描述的不是“理想状态下后端应该怎么设计”，而是“当前前端实际依赖后端提供什么”。目标是帮助这个临时适配服务快速对齐现有前端契约，减少联调时的反复试错。

## 基础地址与环境变量约定

前端通常按以下规则拼接接口地址：

- `VITE_API_BASE_URL`，默认 `http://localhost:8080`
- `VITE_API_PREFIX`，默认 `/v1`
- `VITE_REFRESH_ENDPOINT`，默认 `/refresh`

因此默认接口基地址为：

- `http://localhost:8080/v1`

后端需要满足：

- 主要业务接口挂载在 `/v1`
- 刷新 token 接口可通过 `/v1/refresh` 访问

## 全局响应结构

前端优先按统一结构解析返回值：

```json
{
  "code": 200,
  "message": "ok",
  "data": {}
}
```

关键规则：

- 当 `code` 为 `0` 或 `200` 时，前端视为成功
- 其他 `code` 会被视为业务错误并展示提示
- 当前项目建议统一使用 `code: 200`

无返回数据的写操作建议统一返回：

```json
{
  "code": 200,
  "message": "ok",
  "data": null
}
```

## 请求头与鉴权行为

前端请求默认带：

- `Content-Type: application/json`
- `Authorization: Bearer <token>`，除非该请求显式跳过鉴权

当前前端的鉴权行为：

- `/login` 不带认证头
- 受保护接口返回 HTTP `401` 时，前端会自动触发 refresh 流程
- `/login` 本身不会触发 refresh 重试
- refresh 成功后会自动重放原请求
- refresh 失败后会清空登录态并跳转 `/login`

因此后端需要满足：

- 受保护接口在 access token 缺失、无效或过期时返回 HTTP `401`
- `/refresh` 返回新的 access token，最好同时返回新的 refresh token
- 普通业务校验失败时继续返回统一结构和清晰的 `message`

## 认证流程

### 1. 登录

接口：

- `POST /v1/login`

请求体：

```json
{
  "username": "admin",
  "password": "123456"
}
```

期望响应：

```json
{
  "token": "access-token",
  "refresh_token": "refresh-token",
  "id": "user-admin"
}
```

说明：

- 登录成功后前端会保存 `token`、`refresh_token` 和 `id`
- 登录成功后前端会继续调用 `/user/current` 获取完整用户信息

### 2. 刷新 token

接口：

- `POST /v1/refresh`

请求体：

```json
{
  "refresh_token": "refresh-token"
}
```

期望响应：

```json
{
  "token": "new-access-token",
  "refresh_token": "new-refresh-token",
  "expires_at": 1773878400000
}
```

说明：

- 当前实现会同时返回新 token 和新 refresh token
- `expires_at` 表示 access token 过期时间戳

### 3. 退出登录

接口：

- `GET /v1/logout`

说明：

- 前端不依赖该接口返回特定业务数据
- 当前后端只返回标准成功响应，不做服务端 token 失效控制

### 4. 获取当前用户

接口：

- `GET /v1/user/current`

期望响应：

```json
{
  "id": "user-admin",
  "phone": "13800000000",
  "username": "admin",
  "role_id": "role-admin",
  "role_code": "ADMIN",
  "permission": ["permission.role", "permission.user"],
  "status": 1,
  "created_at": "2026-03-19 10:00:00"
}
```

该接口非常关键，因为前端会用它：

- 恢复刷新后的当前用户信息
- 判断受保护路由是否允许进入
- 判断菜单是否展示
- 判断是否跳转到 `/403`

## 权限模型约定

前端采用基于字符串数组的权限模型：

```json
{
  "permission": ["permission.role", "permission.user"]
}
```

判断规则非常直接：

- 仅做字符串精确匹配
- 不支持通配符
- 不做层级推导
- 不根据角色自动推断权限

当前前端实际用到的权限值：

- `permission.role`
- `permission.user`

因此后端必须保证：

- `permission` 的类型是 `string[]`
- 返回值与前端使用的权限字符串完全一致
- 用户对象中直接包含 `permission[]`

## 分页结构约定

前端分页数据需要统一结构：

```json
{
  "current": 1,
  "size": 10,
  "total": 2,
  "records": [],
  "hasMore": false
}
```

注意：

- `hasMore` 是正式字段，不是可选字段
- `/role/select/page` 的无限滚动依赖 `hasMore`
- 建议统一计算规则：`hasMore = current * size < total`

## 用户模块接口

### GET /v1/user

查询参数：

- `id: string`

用途：

- 加载单个用户详情用于编辑

期望响应：

```json
{
  "id": "user-admin",
  "phone": "13800000000",
  "username": "admin",
  "role_id": "role-admin",
  "role_code": "ADMIN",
  "permission": ["permission.role", "permission.user"],
  "status": 1,
  "created_at": "2026-03-19 10:00:00"
}
```

### POST /v1/user/list/page

请求体：

```json
{
  "current": 1,
  "size": 10,
  "input": {
    "username": "adm",
    "status": 1
  }
}
```

期望响应：

```json
{
  "current": 1,
  "size": 10,
  "total": 1,
  "records": [
    {
      "id": "user-admin",
      "phone": "13800000000",
      "username": "admin",
      "role_id": "role-admin",
      "role_code": "ADMIN",
      "permission": ["permission.role", "permission.user"],
      "status": 1,
      "created_at": "2026-03-19 10:00:00"
    }
  ],
  "hasMore": false
}
```

### POST /v1/user

请求体：

```json
{
  "phone": "13800000000",
  "username": "new-user",
  "password": "123456",
  "role_id": "role-admin"
}
```

说明：

- `phone` 为可选字段
- 成功时返回 `data: null`

### PUT /v1/user

请求体：

```json
{
  "id": "user-admin",
  "phone": "13800000000",
  "username": "updated-user",
  "role_id": "role-admin"
}
```

说明：

- 成功时返回 `data: null`

### DELETE /v1/user

查询参数：

- `id: string`

说明：

- 成功时返回 `data: null`

### DELETE /v1/user/batch

请求体：

```json
{
  "ids": ["user-1", "user-2"]
}
```

说明：

- 为了兼容现有前端，`data` 建议返回成功删除的数量

### PUT /v1/user/password

请求体：

```json
{
  "old_password": "123456",
  "new_password": "654321"
}
```

说明：

- 当前接口默认操作当前登录用户
- 成功时返回 `data: null`

## 角色模块接口

### GET /v1/role

查询参数：

- `id: string`

期望响应：

```json
{
  "id": "role-admin",
  "title": "Administrator",
  "code": "ADMIN",
  "status": 1,
  "created_at": "2026-03-19 10:00:00"
}
```

### POST /v1/role/list/page

请求体：

```json
{
  "current": 1,
  "size": 10,
  "input": {
    "title": "Admin",
    "code": "ADMIN",
    "status": 1
  }
}
```

### POST /v1/role/select/page

请求体：

```json
{
  "current": 1,
  "size": 20,
  "keyword": "admin"
}
```

期望响应：

```json
{
  "current": 1,
  "size": 20,
  "total": 1,
  "records": [
    {
      "id": "role-admin",
      "title": "Administrator",
      "code": "ADMIN",
      "status": 1,
      "created_at": "2026-03-19 10:00:00"
    }
  ],
  "hasMore": false
}
```

这里有一个明确的 UI 依赖：

- 前端会把每条角色记录映射成 `{ label: role.title, value: role.id }`
- 因此 `id` 和 `title` 是必需字段

### POST /v1/role

请求体：

```json
{
  "title": "Administrator",
  "code": "ADMIN"
}
```

说明：

- 当前实现会把 `code` 标准化为大写
- 当 `code` 为 `ADMIN` 时，会分配 `permission.role` 和 `permission.user`
- 其他角色当前默认分配 `permission.user`

### DELETE /v1/role

查询参数：

- `id: string`

说明：

- 如果角色仍被用户使用，则删除失败

### DELETE /v1/role/batch

请求体：

```json
{
  "ids": ["role-1", "role-2"]
}
```

说明：

- 为兼容前端，`data` 建议返回成功删除的数量

## 易忽略的对接细节

### 1. 用户响应必须直接包含 `role_code`

用户表格直接展示 `role_code`，不能只返回 `role_id`。

### 2. 用户响应必须直接包含 `permission[]`

即使后端内部按角色推导权限，返回给前端时也必须直接挂在用户对象上。

### 3. 分页结果必须始终包含 `hasMore`

尤其是 `/role/select/page`，因为角色选择器的无限滚动依赖这个字段。

### 4. 角色编码统一使用大写

当前契约默认 `ADMIN`、`EDITOR` 这类大写编码，后端应保持一致。

### 5. 单条查询与删除使用 query string

当前前端使用的不是 RESTful path param，而是 query string，例如：

- `GET /v1/user?id=user-admin`
- `DELETE /v1/user?id=user-admin`
- `GET /v1/role?id=role-admin`
- `DELETE /v1/role?id=role-admin`

## 建议的联调优先级

如果目标只是尽快让前端联调通过，建议优先保证：

1. `POST /v1/login`
2. `POST /v1/refresh`
3. `GET /v1/user/current`
4. 用户对象中的 `role_code` 和 `permission[]`
5. `POST /v1/role/select/page`
6. 用户和角色列表分页接口
7. 创建、更新、删除、批量删除接口
8. 修改密码与退出登录接口

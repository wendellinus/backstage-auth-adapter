# Backstage Auth Adapter

## 项目说明

这是一个用于适配当前后台前端项目的临时后端服务。

它的目标不是建设完整的统一认证中心，也不是长期演进的权限中台，而是以尽可能低的实现成本，先让当前前端项目的登录、鉴权、菜单权限和用户角色管理流程能够正常跑通。

当前前端项目已经具备明确的权限接入方式，后端只需要按照既有契约提供接口即可，因此这个项目的定位是“权限适配层”或“认证兼容层”。

## 项目目标

- 提供前端已经约定好的登录、刷新 token、退出登录、当前用户接口
- 返回前端路由守卫和菜单渲染所依赖的 `permission[]`
- 提供用户和角色管理页面当前已使用的列表、查询、创建、更新、删除、批量删除接口
- 以最小实现成本打通联调链路，并为后续替换为正式后端留出空间

这个项目优先解决“先跑起来”，而不是“先做完整”。

## 当前边界

当前会做的事情：

- 支持 JWT access token 和 refresh token
- 返回包含 `role_code` 和 `permission[]` 的用户信息
- 提供分页结果，统一包含 `current`、`size`、`total`、`records`、`hasMore`
- 使用内存种子数据快速支持联调

当前不做的事情：

- 不建设完整 RBAC 平台
- 不做复杂的组织架构、策略引擎、多租户等高级能力
- 不做服务端会话或 refresh token 持久化失效控制

## 技术栈

- Node.js
- Fastify
- TypeScript
- `@fastify/jwt`
- 内存种子数据

## 关键约束

- 所有受保护接口在 access token 缺失、无效或过期时返回 HTTP `401`
- `POST /v1/refresh` 返回新的 `token`、新的 `refresh_token` 和 `expires_at`
- `permission[]` 必须与前端权限字符串精确匹配
- 角色编码统一采用大写约定，例如 `ADMIN`、`EDITOR`
- `GET /v1/logout` 当前只返回成功响应，不做服务端 token 失效控制

## 当前接口范围

当前实际支持的接口如下：

- `POST /v1/login`
- `POST /v1/refresh`
- `GET /v1/logout`
- `GET /v1/user/current`
- `GET /v1/user`
- `POST /v1/user/list/page`
- `POST /v1/user`
- `PUT /v1/user`
- `DELETE /v1/user`
- `DELETE /v1/user/batch`
- `PUT /v1/user/password`
- `GET /v1/role`
- `POST /v1/role/list/page`
- `POST /v1/role/select/page`
- `POST /v1/role`
- `DELETE /v1/role`
- `DELETE /v1/role/batch`

说明：

- 当前没有实现 `PUT /v1/role`
- 单条查询和删除接口使用 query string 传参，而不是 RESTful path param

## 返回格式约定

统一返回结构：

```json
{
  "code": 200,
  "message": "ok",
  "data": {}
}
```

无业务数据的写操作接口可以返回：

```json
{
  "code": 200,
  "message": "ok",
  "data": null
}
```

分页结果统一返回：

```json
{
  "current": 1,
  "size": 10,
  "total": 2,
  "records": [],
  "hasMore": false
}
```

其中：

- `hasMore = current * size < total`

## 默认联调数据

默认账号：

- `admin / 123456`
- `editor / 123456`

默认角色：

- `ADMIN`，权限为 `["permission.role", "permission.user"]`
- `EDITOR`，权限为 `["permission.user"]`

注意：

- 当前数据存放在内存中
- 所有创建、更新、删除操作在服务重启后都会丢失

## 项目结构

- `src/server.ts`：服务启动入口
- `src/app.ts`：应用注册与路由装配
- `src/config/env.ts`：环境变量配置
- `src/plugins/auth.ts`：JWT 鉴权插件
- `src/data/mock-db.ts`：内存种子数据与测试重置入口
- `src/modules/auth`：登录、刷新、当前用户接口
- `src/modules/users`：用户管理接口
- `src/modules/roles`：角色管理接口
- `src/shared/types.ts`：共享类型定义

## 使用方式

### 1. 安装依赖

```bash
npm install
```

### 2. 准备环境变量

将 `.env.example` 复制为 `.env`，并根据需要调整配置。

当前启动脚本使用 Node.js 的 `--env-file-if-exists=.env`，因此项目启动时会自动读取根目录下的 `.env` 文件。

### 3. 启动开发服务

```bash
npm run dev
```

### 4. 构建项目

```bash
npm run build
```

### 5. 启动生产构建结果

```bash
npm run start
```

### 6. 运行类型检查

```bash
npm run typecheck
```

### 7. 运行契约测试

```bash
npm run test
```

## 环境变量

示例见 `.env.example`：

- `PORT`：服务端口，默认 `8080`
- `HOST`：监听地址，默认 `0.0.0.0`
- `JWT_SECRET`：access token 密钥
- `JWT_EXPIRES_IN`：access token 有效期，默认 `2h`
- `REFRESH_SECRET`：refresh token 密钥
- `REFRESH_EXPIRES_IN`：refresh token 有效期，默认 `7d`
- `CORS_ORIGIN`：允许的前端来源，默认 `http://localhost:5173`
- `API_PREFIX`：接口前缀，默认 `/v1`

## 后续演进建议

如果这个项目不再只是临时适配，而是会继续承担真实业务，可以按以下顺序升级：

1. 将内存数据替换为 SQLite 或其他持久化存储
2. 接入 Prisma 管理数据模型和查询
3. 为密码增加加密存储，例如 bcrypt
4. 增加 refresh token 持久化和失效控制
5. 增加正式的角色与权限管理能力
6. 增加更清晰的错误码体系与操作审计

## 相关文档

- `FRONTEND_API_CONTRACT.md`：当前前端项目所需接口与对接约定分析

这份文档聚焦项目定位、运行方式、当前能力和关键对接约束。

# Backstage Auth Adapter Architecture

## 1. 文档目的

本文档用于说明当前 `backstage-auth-adapter` 项目的整体架构、模块职责、请求流转和扩展方向，帮助后续接手者快速理解这个服务为什么这样组织，以及应该从哪里改起。

这个项目的定位不是完整认证中心，而是一个面向现有后台前端的轻量适配层。它优先满足前端已经固定下来的接口契约，让登录、刷新 token、当前用户、用户管理和角色管理流程先跑通。

## 2. 架构概览

当前项目采用的是非常直接的分层方式：

- 启动层：负责创建和启动 Fastify 服务
- 应用装配层：负责注册日志、CORS、鉴权插件和业务路由
- 路由层：负责 HTTP 接口定义、请求读取、响应格式包装和错误映射
- 服务层：负责核心业务逻辑
- 数据层：当前使用内存种子数据，后续可替换为数据库
- 共享类型层：负责接口请求和响应的 TypeScript 类型

可以把它理解为：

```text
server.ts
  -> app.ts
    -> plugins/auth.ts
    -> modules/auth/routes.ts   -> modules/auth/service.ts
    -> modules/users/routes.ts  -> modules/users/service.ts
    -> modules/roles/routes.ts  -> modules/roles/service.ts
    -> data/mock-db.ts
    -> shared/types.ts
```

## 3. 目录结构

当前核心目录如下：

```text
src/
  app.ts                 应用装配入口
  server.ts              进程启动入口
  app.test.ts            最小契约测试
  config/
    env.ts               环境变量读取
  plugins/
    auth.ts              JWT 鉴权插件
  data/
    mock-db.ts           内存种子数据
  modules/
    auth/
      routes.ts          认证相关接口
      service.ts         登录、刷新、当前用户逻辑
    users/
      routes.ts          用户接口
      service.ts         用户 CRUD 与分页逻辑
    roles/
      routes.ts          角色接口
      service.ts         角色 CRUD 与分页逻辑
  shared/
    types.ts             共享请求/响应/实体类型
```

## 4. 启动与装配流程

### 4.1 `src/server.ts`

`server.ts` 是进程入口，职责非常单一：

- 读取环境配置
- 调用 `buildApp()` 构建 Fastify 实例
- 调用 `app.listen({ host, port })` 启动 HTTP 服务
- 启动失败时输出日志并退出进程

这种设计的好处是：

- 启动逻辑与应用装配逻辑分离
- 测试时可以直接复用 `buildApp()`，而不需要真的监听端口

### 4.2 `src/app.ts`

`app.ts` 负责整个应用实例的装配，包含：

- 根据环境生成 logger 配置
- 注册 CORS
- 注册 JWT 鉴权插件
- 注册请求和响应日志钩子
- 注册 `/health`
- 挂载 auth、users、roles 三个业务模块

这里是应用真正的“组合根”。

## 5. 日志架构

当前日志分为两种模式：

- 测试环境：关闭日志，避免干扰测试输出
- 开发环境：启用 `pino-pretty`，用更适合终端阅读的格式输出
- 非 TTY 环境：保留结构化日志，便于脚本或容器采集

在 `app.ts` 中，默认 Fastify 的自动请求日志被关闭，改成了两条更简洁的自定义日志：

- 请求进入：`[req-id] -> METHOD /path`
- 请求完成：`[req-id] <- 200 METHOD /path (3.42 ms)`

这样做的原因是：

- 原始 Pino JSON 在本地终端里阅读成本高
- 当前项目更多是联调用途，观察请求流向比结构化字段更重要

注意：

- 当前只记录请求进出，不会自动把所有业务异常堆栈打印出来
- 如果路由内部把错误 `catch` 后转换成业务响应，日志里通常只会看到最终状态码

## 6. 鉴权架构

### 6.1 鉴权插件 `src/plugins/auth.ts`

鉴权逻辑被封装在 `plugins/auth.ts`，主要职责：

- 注册 `@fastify/jwt`
- 声明 `FastifyJWT` 类型，约定 token payload 中包含：
  - `userId`
  - `type: 'access' | 'refresh'`
- 在 Fastify 实例上挂一个统一的 `authenticate()` 方法

`authenticate()` 的行为是：

- 调用 `request.jwtVerify()` 校验 access token
- 校验失败时返回统一的 `401 Unauthorized`

这意味着：

- 是否受保护，不是在 service 层决定
- 而是在 route 层通过 `preHandler` 或模块级 hook 决定

### 6.2 Access Token 与 Refresh Token

当前实现采用双 token 模式：

- access token：
  - 用 `JWT_SECRET` 签发
  - 用于访问受保护接口
- refresh token：
  - 用 `REFRESH_SECRET` 签发
  - 只用于 `/v1/refresh`

在 `auth/service.ts` 中：

- `login()` 负责签发 access token 和 refresh token
- `refresh()` 使用 refresh secret 验证 refresh token，再重新签发两种 token

这是一个典型的“轻量 stateless JWT”实现，目前没有 refresh token 持久化和黑名单机制。

## 7. 路由层设计

每个业务模块都拆成：

- `routes.ts`
- `service.ts`

当前路由层职责固定，尽量不混入复杂业务逻辑：

- 声明 HTTP 方法与路径
- 读取 `request.body` 或 `request.query`
- 调用 service
- 把 service 返回值包装成统一响应结构
- 将异常映射为合适的 HTTP 状态码和 `message`

例如：

- 登录失败映射为 `401`
- 当前用户不存在映射为 `404`
- 用户更新失败映射为 `400`

这种拆分的优势是：

- 路由层保持薄
- service 更容易单独测试和复用
- 以后接数据库时，改动集中在 service 和 data 层

## 8. 业务模块说明

### 8.1 Auth 模块

Auth 模块负责：

- `POST /v1/login`
- `POST /v1/refresh`
- `GET /v1/logout`
- `GET /v1/user/current`

其中：

- `login()` 根据用户名密码查找内存用户
- `getCurrentUser()` 返回前端所需的完整用户视图
- `buildUserView()` 会根据 `role_id` 反查角色，把 `role_code` 和 `permission[]` 重新装配到返回对象上

也就是说，当前前端看到的用户权限，不是直接盲信用户表上的原始字段，而是以角色配置为准重新生成。

### 8.2 Users 模块

Users 模块负责：

- 单个用户查询
- 用户分页
- 创建用户
- 更新用户
- 删除单个用户
- 批量删除用户
- 修改当前登录用户密码

设计特点：

- 整个模块默认加了 `fastify.authenticate`
- 列表和详情都返回 `PublicUser`
- 单条删除使用 query string：`DELETE /v1/user?id=...`
- 批量删除使用 body：`DELETE /v1/user/batch`

注意：

- 单条删除和批量删除的传参方式不同，接入时容易踩坑

### 8.3 Roles 模块

Roles 模块负责：

- 单个角色查询
- 角色分页
- 角色下拉分页
- 创建角色
- 删除单个角色
- 批量删除角色

设计特点：

- 整个模块同样默认加了 `fastify.authenticate`
- 创建角色时会把 `code` 标准化为大写
- 当 `code === 'ADMIN'` 时，默认分配：
  - `permission.role`
  - `permission.user`
- 删除角色时，如果仍有用户绑定这个角色，会直接失败

当前没有实现 `PUT /v1/role`，说明角色更新能力仍然是最小集合。

## 9. 数据层设计

### 9.1 `src/data/mock-db.ts`

当前没有数据库，数据层就是一个内存模块：

- `roles`
- `users`

并提供：

- `resetMockData()`

作用分别是：

- 服务运行时充当临时数据源
- 测试时用于恢复到初始状态

### 9.2 当前数据模型

角色模型核心字段：

- `id`
- `title`
- `code`
- `permissions`
- `status`
- `created_at`

用户模型核心字段：

- `id`
- `phone`
- `username`
- `password`
- `role_id`
- `role_code`
- `permission`
- `status`
- `created_at`

虽然用户结构里也有 `role_code` 和 `permission`，但当前返回给前端的视图依然会通过 `buildUserView()` 基于角色重新装配，避免数据不一致。

### 9.3 数据层限制

当前方案的限制非常明确：

- 进程一重启，所有新增和修改都会丢失
- 没有持久化
- 没有唯一性约束
- 没有事务
- 没有并发控制
- 没有密码加密

这对“临时适配服务”来说是可接受的，但不适合长期承担正式业务。

## 10. 类型系统

`src/shared/types.ts` 统一维护了：

- 请求类型
- 响应类型
- 用户与角色实体类型
- 分页请求与分页响应类型

其中比较关键的是：

- `RefreshResponse`
- `PublicUser`
- `PageResponse<T>`

当前分页响应中已经正式包含：

- `records`
- `total`
- `current`
- `size`
- `hasMore`

这直接对齐了前端的分页契约。

## 11. 请求流转说明

以一个典型受保护请求为例，例如 `POST /v1/user/list/page`：

1. 请求进入 Fastify
2. `onRequest` 记录进入日志
3. 进入 users 模块的 `preHandler`
4. `fastify.authenticate` 校验 Bearer token
5. 路由层读取 body
6. 调用 `getUserListPage()`
7. service 从内存数据中过滤和分页
8. 路由层包装为统一响应结构
9. `onResponse` 记录完成日志
10. 返回前端

以刷新 token 为例：

1. 请求进入 `/v1/refresh`
2. 路由读取 `refresh_token`
3. `refresh()` 使用 refresh secret 验证 token
4. 校验 token 类型是否为 `refresh`
5. 查找用户
6. 重新签发 access token 和 refresh token
7. 返回新 token 结果

## 12. 测试架构

当前项目内置了一份最小契约测试 `src/app.test.ts`。

它的设计特点是：

- 直接调用 `buildApp()`
- 使用 `app.inject()` 发起内存内请求
- 不真正监听端口
- 每个 case 前调用 `resetMockData()` 清理状态

当前测试重点覆盖：

- 登录
- 刷新 token
- 当前用户
- 无 token 时的 `401`
- 分页 `hasMore`
- `ADMIN` 角色默认权限

这份测试的定位不是完整单元测试，而是“核心联调契约 smoke test”。

## 13. 设计取舍

当前架构是有意保持简单的，背后的取舍主要是：

- 选择 Fastify 而不是更重的框架，是为了更快交付联调服务
- 选择 route + service 的两层拆分，是为了保留最基本的工程清晰度
- 选择内存数据，是为了降低前期接入成本
- 选择 JWT 双 token，是为了贴合现有前端登录态模型

这意味着项目追求的是：

- 低成本
- 契约清晰
- 易于替换

而不是：

- 完整权限平台
- 严格领域建模
- 高复杂度基础设施

## 14. 当前已知限制

从架构角度看，当前最值得注意的限制有：

- 缺少统一异常处理器，很多业务错误在 route 层被手动 `catch`
- route 层没有 schema 校验，参数合法性主要依赖调用方自觉
- 单条删除类接口偏向 query string 风格，不够一致
- refresh token 没有持久化和主动失效控制
- 没有审计日志
- 没有数据库抽象层
- 业务失败原因默认不会全部进入日志

## 15. 推荐扩展路径

如果项目未来要继续演进，建议按下面顺序扩展：

### 第一步：增强当前适配层

- 增加统一错误处理
- 增加请求参数校验
- 给关键失败路径补充 warn/error 日志
- 统一单条删除与查询的入参风格

### 第二步：替换数据层

- 用 SQLite 或 PostgreSQL 替换内存数据
- 引入 Prisma 管理 schema
- 将 `mock-db.ts` 替换成 repository 或 provider 层

### 第三步：增强认证能力

- 密码加密存储
- refresh token 持久化
- refresh token 失效控制
- 操作审计

### 第四步：增强权限模型

- 角色与权限分离管理
- 后台可配置权限映射
- 更细粒度的资源和动作权限

## 16. 总结

当前项目的架构可以概括为一句话：

这是一个围绕前端既有契约构建的轻量 Fastify 适配服务，使用 route/service 分层和内存数据快速提供认证、用户和角色接口能力。

它的核心优势是简单、直接、易于联调；核心短板是数据层和认证能力都还处在临时方案阶段。

如果只是为了快速把前端跑通，当前架构是合适的。
如果要长期承载正式业务，就应当优先替换数据层、增强异常处理和补齐认证治理能力。

# LAPMETRY 邮箱注册

首页或内容页 → 打开导航 → 账号（`/account`）。首次通过邮箱验证码验证后创建账号并登录，已有账号沿用同一流程。无需密码。访客可直接浏览所有原有页面。未配置时服务端拒绝注册和登录，生产账号页不显示输入框。没有账号相关的全站中间件、通用认证 API 或客户端密钥。

## 预览界面

仅当 `VERCEL_ENV=preview` 且未设置 `ACCOUNT_ORIGIN` 时，账号页展示标注“界面预览”的只读示例。可点顶部的“邮箱”“验证码”“已登录”直接查看，也可用主按钮逐步浏览。示例只改变页面状态，不向认证服务提交信息，不写 Cookie，不产生账号。刷新后回到邮箱示例。配置真实认证后不显示示例，服务异常也不会伪装为登录成功。

本地完成构建后，可在不设置账号变量的环境中复验。

```sh
VERCEL_ENV=preview PLAYWRIGHT_PRODUCTION=1 npm run test:e2e -- tests/e2e/account.spec.ts --grep 'Vercel preview'
```

## 启用前的配置

1. 准备专用空 PostgreSQL 数据库，在目标环境核对后执行一次 [schema.sql](schema.sql)。脚本来自 Better Auth 1.7.30 的 PostgreSQL 迁移结果，另含限流表。不要在有同名表的共享库执行。运行时使用仅具备所需表读写权限的连接。生产建议使用支持证书校验的 TLS 连接池地址，按并发预算设置实例数量，每个进程的连接池上限为 3。
2. 准备已验证发件人和支持隐式 TLS 的 SMTP 服务。生产连接固定为 465 端口。向服务端密钥管理器写入以下环境变量。不同环境独立配置，勿提交实际值或设置 `NEXT_PUBLIC_`。
3. 只在准备开放账号服务的环境配置全部变量。未开放的预览环境保持空白。不要连接正式用户库或发信账户进行端到端测试。

| 服务端变量 | 值 |
| --- | --- |
| `ACCOUNT_ORIGIN` | 唯一的 HTTPS 主站源，含协议，不加路径或末尾斜线。提交时核对浏览器 Origin |
| `ACCOUNT_DATABASE_URL` | PostgreSQL 连接串，生产使用经验证的 TLS，例如驱动支持的 `sslmode=verify-full` |
| `ACCOUNT_SECRET` | 密钥管理器生成并持久保存的独立高熵随机值，建议至少 32 个随机字节转为十六进制。更换会使旧签名失效 |
| `ACCOUNT_SMTP_HOST` | SMTP 服务器主机名 |
| `ACCOUNT_SMTP_USER`、`ACCOUNT_SMTP_PASSWORD` | SMTP 认证凭据 |
| `ACCOUNT_FROM` | 已验证发件邮箱地址，不含展示名 |

## 数据与操作

- [Better Auth 邮箱验证码](https://www.better-auth.com/docs/plugins/email-otp)负责生成、核验和消费验证码。仅服务端调用。SMTP 接收邮件后才显示验证步骤。接收不保证最终送达。验证码 6 位、5 分钟有效，每码允许 5 次尝试，重发会替换旧码。验证码用 HMAC 保存，验证标识散列存储。不要记录请求正文、验证码、Cookie 或连接串。
- 通过 [Next.js Cookie 集成](https://www.better-auth.com/docs/integrations/next)维护会话。生产 Cookie 使用 Secure、HttpOnly 和 SameSite=Lax，固定 7 天有效。退出只注销当前会话。数据库保存邮箱、验证状态、时间和会话等认证数据。保护数据库与备份，按需要安排清理过期的 `session`、`verification`（`"expiresAt"`）及 `account_limit`（`expires`）记录。清理不影响有效期判定。
- [服务端直接调用不走框架 HTTP 限流](https://www.better-auth.com/docs/concepts/rate-limit)。因此用 PostgreSQL 原子计数，60 秒内同一邮箱最多发一次，同一来源最多请求发送 6 次、验证 20 次。仅在 Vercel 环境读取平台的 [x-vercel-forwarded-for](https://vercel.com/docs/headers/request-headers#x-vercel-forwarded-for)，其他环境共享来源额度。启用前核对域名、来源头和发信配额，放开真实用户注册前确认隐私告知与留存安排。

## 隔离复测

使用独立、空白、可丢弃的本地 PostgreSQL，先执行上述建表脚本。仓库标准检查见 README。未设置账号变量时运行未配置回归。以下命令仅在新 shell 中执行，数据库名和端口按本机测试库调整。

```sh
npm ci
npm run build
PLAYWRIGHT_PRODUCTION=1 npm run test:e2e -- tests/e2e/account.spec.ts --grep 'closed without configuration'
export ACCOUNT_DATABASE_URL=postgres://127.0.0.1:5432/lapmetry_test
export ACCOUNT_SECRET="$(openssl rand -hex 32)"
export ACCOUNT_ORIGIN=http://127.0.0.1:3100
export ACCOUNT_LOCAL_TEST=1
export ACCOUNT_SMTP_HOST=127.0.0.1 ACCOUNT_FROM=auth@example.test
PLAYWRIGHT_PRODUCTION=1 npm run test:e2e -- tests/e2e/account.spec.ts --grep 'isolated'
```

`ACCOUNT_LOCAL_TEST=1` 仅限回环地址且 Vercel 环境会拒绝。测试自身启动 127.0.0.1:1025 的 SMTP 收件箱，仅接收测试域名邮件，不转发。两个 Chromium 项目串行执行，实际等待限流窗口结束。使用全新测试库，测试会在库内留下合成账号、会话和限流记录。测试不会改动外部配置。

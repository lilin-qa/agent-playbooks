# Zentao Platform

`platforms/zentao/` 只负责跨业务复用的禅道能力，不包含任何业务部署细节。

## Scope

适合放在这里的内容：

- 禅道站点地址和 API 版本约定
- token 获取和本地缓存
- Bug、任务、需求等通用 API 动作
- 禅道脚本入口和调用方式

不适合放在这里的内容：

- `media`、`os` 的构建命令
- 某个业务自己的服务器列表
- 某个业务自己的发布后验证规则

## Config And State

- 本地配置：`configs/zentao.local.json`

`configs/zentao.local.json` 本身就是本地缓存载体。首次通过账号密码拿到 token 后，脚本会把 token 回写到这个文件里，后续继续复用。

当前仓库不会预判 token 的失效时间，因为本地没有缓存 expiry / ttl 一类字段。

## API Convention

- 当前默认使用 API v1
- token 获取入口：`POST /api.php/v1/tokens`
- 业务请求头：`Token: <token>`
- 对 `https://zentao.teiron-inc.cn` 的 Bug resolve，优先使用 `POST /api.php/v1/bugs/<id>/resolve`
- 路径里的 `<id>` 是占位符，必须替换成真实数字 Bug ID，不能直接写成字面量 `id`

## Script Entrypoints

- `platforms/zentao/scripts/get-token.sh`
  - 读取环境变量、本地配置和本地状态
  - 没有可用 token 时自动走 v1 登录
  - 输出 `export ...` 语句，供调用方 `eval "$(bash ...)"` 使用
- `platforms/zentao/scripts/get-bug.sh --bug <id>`
  - 读取指定 Bug 详情
- `platforms/zentao/scripts/resolve-bug.sh --bug <id>`
  - 解决指定 Bug

## Recommended Usage

```bash
eval "$(bash platforms/zentao/scripts/get-token.sh)"
bash platforms/zentao/scripts/get-bug.sh --bug 1234
bash platforms/zentao/scripts/resolve-bug.sh --bug 1234 --comment "已验证并修复"
```

当前脚本只在收到 `401` 后尝试刷新 token 并重试一次，不会提前做无感续期，因为仓库当前没有稳定的过期时间元数据可用。

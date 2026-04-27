# OS Bugfix Resolve And Deploy

`resolve-and-deploy.sh` 不存在；对于 `os` 来说，这份文档描述的是低层手工场景下的单 Bug 直发入口组合：`deploy.sh` + `resolve-and-archive.sh`。

日常默认流程请改用 `queue-workflow.md` 里的 queue 模式。只要是通过 `$cpq-os-bugfix` 处理，就应先入 queue，再批量 deploy / resolve。

## Inputs

- 禅道 Bug ID
- 业务 key，例如 `storage-space`
- 目标渠道：`mainland` 或 `international`
- 本次修复说明
- 验证命令与验证结果摘要

## Required Reads

开始处理前至少读取：

- `platforms/zentao/references/overview.md`
- `playbooks/os/bugfix/queue-workflow.md`
- `playbooks/os/deploy/overview.md`
- `configs/os/index.json`
- `configs/os/deploy.json`
- `configs/os/businesses.json`
- `configs/os/auth.local.json`
- `configs/os/bug-resolution.json`

## Flow

1. 调用 `platforms/zentao/scripts/get-token.sh` 准备禅道认证
2. 调用 `platforms/zentao/scripts/get-bug.sh --bug <id>` 查询 Bug 当前状态与关键字段
3. 若 Bug 涉及设计稿文案与页面文案不一致，先确认线上文案是否来自 `locales/` 目录；对 `locales/` 下已存在且已送审的国际化翻译，不允许在 Bugfix 中直接用设计稿文案覆盖，而应保持产品文案不变并反向推动设计修正设计稿
4. 在业务源码仓库完成修复、验证、构建
5. 等待人工确认后，调用 `bash playbooks/os/deploy/scripts/deploy.sh --business <business> --channel <mainland|international>`
6. 部署后执行 smoke / 回归验证
7. 等待人工确认后，调用 `bash playbooks/os/bugfix/scripts/resolve-and-archive.sh --business <business> ...`
8. `resolve-and-archive.sh` 内部会显式调用 `platforms/zentao/scripts/resolve-bug.sh`，并把本次闭环归档写入 `.state/os/archive/YYYY/MM/DD/HHmmss-resolved.json`
9. 如果当前 Bug 原本在 OS queue 里，archive 成功后会同步把它从活跃 queue 中移除，避免残留脏状态

使用 `$cpq-os-bugfix` 时，这不是默认路径。默认路径是 `queue-workflow.md` 中的 queue 闭环。这里保留给手工低层操作，或者需要单 Bug 直发的特殊场景。

若遇到设计稿文案与 `locales/` 已送审翻译不一致，也沿用同一条硬规则：不要用设计稿文案覆盖 `locales/`，而应在 Bugfix 后反向推动设计修正文案。

## Deploy Rule

- 业务必须显式指定，不允许使用默认业务兜底
- 当前用户交互层可以展示数字选项，但脚本层最终必须落到稳定 key，例如 `storage-space`
- `mainland` 默认使用 `pnpm build --filter os`
- `international` 默认使用 `VITE_OS_I18N=true pnpm build --filter os`
- 构建命令来自 `configs/os/deploy.json` 的 `channels.<channel>.buildCommand`
- 目标机器列表来自 `configs/os/businesses.json` 的 `items[].channels.<channel>.servers`
- 默认回转 QA 也来自 `configs/os/businesses.json` 的 `items[].qa.account`
- 源码根目录与产物目录分别来自 `configs/os/index.json` 的 `workspace.root` 与 `workspace.artifactPath`
- 若 `items[].scopeRoots` 已配置，源码排查与修复优先从这些目录开始，再按实际依赖扩散
- 若 `items[].knowledge.configs` 或 `items[].knowledge.utils` 已配置，在新增本地配置、helper、hook 或 service 前，优先检查这些路径里是否已有可复用实现
- 若 `sharedKnowledge.sharedImports` 已配置，在业务内重写通用工具前，优先检查这些共享包的 `.d.ts` 与注释，确认是否已经提供现成能力
- 认证与 bootstrap 账号密码来自 `configs/os/auth.local.json`
- 共享回转规则来自 `configs/os/bug-resolution.json`，并通过 preset 复用 media 同一套 QA 路由逻辑
- 不允许继续依赖仓库外脚本作为正式入口
- `knowledge.*` 与 `sharedKnowledge.*` 只服务代码检索和复用提示，不参与 deploy 参数解析

## Failure Handling

- 某台机器 SSH 不通、bootstrap 失败或部署失败时，跳过该机器并继续后续机器
- 部署摘要必须显式列出成功机器、失败机器、失败阶段、错误摘要
- 部分机器失败不自动阻塞 Bug resolve，但在 resolve 前必须向人工明确暴露剩余风险

## Archive Rule

每次显式 resolve 成功后，都要把闭环结果写入 `.state/os/archive/`，至少包含：

- Bug 基本信息
- 渠道
- 修复说明
- 验证命令
- 部署命令
- 成功机器
- 失败机器与失败阶段

这样后续可以直接从 archive 统计工作量，而不依赖临时聊天记录。

对于 `$cpq-os-bugfix`，archive 不是附加材料，而是完成态的一部分；如果该 Bug 同时存在于 `.state/os/bugfix-queue.local.json`，archive 落地后也必须从活跃 queue 清掉。

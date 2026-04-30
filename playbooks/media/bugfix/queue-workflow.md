# Media Bugfix Queue Workflow

适用于 `media` 业务日常批量修 Bug 的默认工作流。

如果是通过 `$cpq-media-bugfix` 处理 Bug，queue 模式就是唯一常规路径：先入队，再批量 deploy，再批量 resolve。不要跳过 queue 直接走单 Bug deploy / resolve。

## Runtime State

本地运行态使用隐藏目录 `.state/`，当前包含：

- `.state/media/bugfix-queue.local.json`：活跃待处理队列
- `.state/media/archive/YYYY/MM/DD/HHmmss-resolved.json`：每次批量 resolve 的 JSON 归档

它只给当前操作者自己使用，不进仓库，不作为团队共享状态。

## Queue Status

- `ready`：代码已修复并完成本地验证，等待统一部署
- `deployed`：本次要求的渠道都已部署完成，等待统一 resolve
- `resolved`：已从活跃队列移出，并写入归档目录

队列内部还会使用 `deployLock` 和 `resolveLock` 做批处理保护，避免同一批条目被并发重复处理。已成功 resolve 的条目不会继续留在活跃队列里，而是按批次归档。部署阶段默认尝试所有有服务器配置的渠道；若未显式限渠道且 `mainland` 与 `international` 都已配置，就应把这两条渠道都视为本次必需目标。任一必需渠道失败时，只能清锁并保留 `ready`，不能继续进入 resolve。像 `【国际化】` 这样的禅道标题前缀只当作阅读噪音，不作为部署渠道判断依据。实际部署动作由 `/Users/chengpeiquan/Documents/projects/trim-inc/media` 内的脚本完成，本仓库只负责 queue 审批和状态流转。

## I18n Copy Boundary

这是通用硬性要求：

- 若 Bug 涉及设计稿文案与页面文案不一致，先确认线上文案是否来自 `locales/` 目录
- 对 `locales/` 目录下已存在的国际化翻译，Bugfix 不允许用设计稿文案直接覆盖
- `locales/` 中已送审翻译视为当前产品发布口径；修 Bug 时应保持该文案不变，并反向推动设计修正设计稿文案
- 如果确实需要修改这类送审翻译，不要把它夹带进当前 Bugfix 闭环里私自处理

## Default Flow

1. 修复 Bug 并完成本地验证
2. 调用 `queue-bug.sh` 把 Bug 放入本地队列
3. 调用 `list-queue.sh` 查看当前待部署或待 resolve 条目
4. 调用 `deploy-queue.sh` 做一次批量部署（默认按配置覆盖所有有服务器的渠道）
5. 只有本次要求的渠道全部部署成功后，才调用 `resolve-queue.sh` 批量回填禅道

## Commands

入池：

```bash
bash playbooks/media/bugfix/scripts/queue-bug.sh \
  --bug 1234 \
  --fix-summary "修复了列表页筛选条件丢失" \
  --verify-command "pnpm test bugfix" \
  --verify-result "pass: unit test" \
  --resolve-comment "已修复并完成验证，待统一部署后回填"
```

查看队列：

```bash
bash playbooks/media/bugfix/scripts/list-queue.sh --status ready
bash playbooks/media/bugfix/scripts/list-queue.sh --status deployed
```

批量部署前预演：

```bash
bash playbooks/media/bugfix/scripts/deploy-queue.sh --dry-run
```

批量 resolve 前预演：

```bash
bash playbooks/media/bugfix/scripts/resolve-queue.sh --dry-run
```

## Approval Gates

### Gate 1: Before Batch Deploy

`deploy-queue.sh` 在真正调用部署脚本前，必须先输出：

- 本批次 Bug 列表
- 每个 Bug 的 fix summary
- 验证命令和验证结果
- 本次会尝试的渠道列表

确认后再执行真实部署。

### Gate 2: Before Batch Resolve

`resolve-queue.sh` 在真正调用禅道回填脚本前，必须先输出：

- 本批次待 resolve 的 Bug 列表
- 每个 Bug 的 resolve 备注草稿
- 当前部署状态

确认后再逐条回填。

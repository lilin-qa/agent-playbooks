# OS Bugfix Queue Workflow

适用于 `os` 业务日常批量修 Bug 的默认工作流。

如果是通过 `$cpq-os-bugfix` 处理 Bug，queue 模式就是唯一常规路径：先入队，再批量 deploy，再批量 resolve。不要跳过 queue 直接走单 Bug deploy / resolve。

## Runtime State

本地运行态使用隐藏目录 `.state/`，当前包含：

- `.state/os/bugfix-queue.local.json`：活跃待处理队列
- `.state/os/archive/YYYY/MM/DD/HHmmss-resolved.json`：每次成功 resolve 后留下的 JSON 归档

它只给当前操作者自己使用，不进仓库，不作为团队共享状态。

## Queue Status

- `ready`：代码已修复并完成本地验证，等待统一部署
- `deployed`：对应业务和渠道已完成批量部署，等待统一 resolve
- `resolved`：已从活跃队列移出，并写入归档目录

队列内部会使用 `deployLock` 和 `resolveLock` 做批处理保护，避免同一批条目被并发重复处理。

## I18n Copy Boundary

这是通用硬性要求：

- 若 Bug 涉及设计稿文案与页面文案不一致，先确认线上文案是否来自 `locales/` 目录
- 对 `locales/` 目录下已存在的国际化翻译，Bugfix 不允许用设计稿文案直接覆盖
- `locales/` 中已送审翻译视为当前产品发布口径；修 Bug 时应保持该文案不变，并反向推动设计修正设计稿文案
- 如果确实需要修改这类送审翻译，不要把它夹带进当前 Bugfix 闭环里私自处理

## Deploy Dedup Rule

OS queue deploy 按 `channel` 聚合部署目标，并对目标机器去重。

例如同一批里：

- `desktop / mainland -> 192.168.9.80`
- `storage-space / mainland -> 192.168.9.80`

则 `deploy-queue.sh` 只会对 `192.168.9.80` 执行一次大陆渠道部署，然后把相关 queue 条目统一标记为 `deployed`。失败机器与失败阶段会保留在条目里，供后续 resolve / archive 使用。

## Default Flow

1. 修复 Bug 并完成本地验证
2. 调用 `queue-bug.sh` 把 Bug 放入本地队列
3. 调用 `list-queue.sh` 查看当前待部署或待 resolve 条目
4. 调用 `deploy-queue.sh` 做一次批量部署
5. 部署后确认无误，再调用 `resolve-queue.sh` 批量回填禅道

## Commands

入池：

```bash
bash playbooks/os/bugfix/scripts/queue-bug.sh \
  --bug 1234 \
  --business storage-space \
  --channel mainland \
  --fix-summary "修复了存储空间列表渲染异常" \
  --verify-command "pnpm test storage-space" \
  --verify-result "pass: unit test" \
  --resolve-comment "已修复并完成验证，待统一部署后回填"
```

查看队列：

```bash
bash playbooks/os/bugfix/scripts/list-queue.sh --status ready
bash playbooks/os/bugfix/scripts/list-queue.sh --status deployed
```

批量部署前预演：

```bash
bash playbooks/os/bugfix/scripts/deploy-queue.sh --dry-run
```

批量 resolve 前预演：

```bash
bash playbooks/os/bugfix/scripts/resolve-queue.sh --dry-run
```

## Approval Gates

### Gate 1: Before Batch Deploy

`deploy-queue.sh` 在真正调用部署脚本前，必须先输出：

- 本批次 Bug 列表
- 每个 Bug 的 business、channel、fix summary
- 验证命令和验证结果
- 本次会尝试的渠道列表
- 每个渠道对应的去重后机器列表

确认后再执行真实部署。

### Gate 2: Before Batch Resolve

`resolve-queue.sh` 在真正调用禅道回填脚本前，必须先输出：

- 本批次待 resolve 的 Bug 列表
- 每个 Bug 的 business、channel
- 每个 Bug 的成功机器和失败机器摘要
- 每个 Bug 的 resolve 备注草稿

确认后再逐条回填。

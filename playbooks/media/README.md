# Media Playbook

`playbooks/media/` 只负责影视业务自己的工作流，不承载通用禅道逻辑。

## Business Rules

- 影视业务当前有两个渠道：`mainland` 和 `international`
- 两个渠道必须分别构建，分别部署
- 不允许把同一份构建产物同时部署到两个渠道
- 渠道服务器列表属于本机私有配置，只放在 `configs/media.local.json`
- Bug 回转规则也放在 `configs/media.local.json` 的 `bugResolution` 字段里
- 本地批量修 Bug 的运行态放在 `.state/`，不进仓库

## Local Config

`configs/media.local.json` 使用公共字段加渠道映射：

```json
{
  "project": "media",
  "projectRoot": "/path/to/media",
  "sshUser": "root",
  "targetDir": "/var/apps/trim.media/target/static",
  "artifactPath": "apps/media-center/dist",
  "channels": {
    "mainland": {
      "buildCommand": "pnpm build:mc:mainland",
      "servers": ["192.168.9.167"]
    },
    "international": {
      "buildCommand": "pnpm build:mc:international",
      "servers": ["192.168.9.80", "192.168.9.239"]
    }
  }
}
```

`bugResolution` 用于默认回转策略：

- `typeValueToLabelMap`：把 API 返回的底层类型值归一化成业务标签；规则仍然只写 label
- `rules`：按顺序匹配，命中第一条即决定回转人
- `defaultAssignTo`：未命中任何规则时的默认回转目标，当前使用 `openedBy`

## Workflow Split

- `deploy/`：独立部署能力，不依赖 Bug
- `bugfix/`：修 Bug 的流程编排，默认走本地 queue 工作流

## Entrypoints

独立部署：

```bash
bash playbooks/media/deploy/scripts/deploy.sh --channel mainland
```

日常 Bug 队列工作流：

```bash
bash playbooks/media/bugfix/scripts/queue-bug.sh --bug 1234 --fix-summary "修复说明"
bash playbooks/media/bugfix/scripts/list-queue.sh --status ready
bash playbooks/media/bugfix/scripts/deploy-queue.sh --dry-run
bash playbooks/media/bugfix/scripts/resolve-queue.sh --dry-run
```

单 Bug 紧急直发：

```bash
bash playbooks/media/bugfix/scripts/resolve-and-deploy.sh --bug 1234 --channel mainland
```

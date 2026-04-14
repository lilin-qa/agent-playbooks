# Media Playbook

`playbooks/media/` 只负责影视业务自己的工作流，不承载通用禅道逻辑。

## Business Rules

- 影视业务当前有两个渠道：`mainland` 和 `international`
- 两个渠道必须分别构建，分别部署
- 不允许把同一份构建产物同时部署到两个渠道
- 渠道服务器列表属于本机私有配置，只放在 `configs/media.local.json`
- Bug 回转规则也放在 `configs/media.local.json` 的 `bugResolution` 字段里
- 若配置了 `businessOptions` / `businesses.<key>.scopeRoots`，它们只用于 AI 修 Bug 时缩小源码搜索范围，不改变部署粒度
- 禅道标题前缀如 `【国际化】`、`【影视】` 只用于阅读，不作为部署渠道选择依据
- 本地批量修 Bug 的运行态放在 `.state/`，不进仓库

## Local Config

`configs/media.local.json` 使用 `workspace + deploy + bugResolution` 结构；可选的业务 scope 放在 `businessOptions` 和 `businesses`：

```json
{
  "project": "media",
  "workspace": {
    "root": "/path/to/media",
    "artifactPath": "apps/media-center/dist"
  },
  "deploy": {
    "sshUser": "root",
    "targetDir": "/var/apps/trim.media/target/static",
    "channels": {
      "mainland": {
        "buildCommand": "turbo run build --filter='media-center^...' && pnpm -F media-center build:mainland",
        "servers": ["192.168.9.167"]
      },
      "international": {
        "buildCommand": "turbo run build --filter='media-center^...' && pnpm -F media-center build:international",
        "servers": ["192.168.9.80", "192.168.9.239"]
      }
    }
  }
}
```

可选业务 scope 示例：

```json
{
  "businessOptions": [
    { "key": "media-library", "label": "媒体库" },
    { "key": "player", "label": "播放器" }
  ],
  "businesses": {
    "player": {
      "scopeRoots": ["apps/media-center/src/player"]
    }
  }
}
```

未配置 `businessOptions` / `businesses` 也不影响 deploy、queue deploy 或 resolve。

`bugResolution` 用于默认回转策略：

- `typeValueToLabelMap`：把 API 返回的底层类型值归一化成业务标签；规则仍然只写 label
- `rules`：按顺序匹配，命中第一条即决定回转人
- `defaultAssignTo`：未命中任何规则时的默认回转目标，当前使用 `openedBy`

## Workflow Split

- `deploy/`：独立部署能力，不依赖 Bug
- `bugfix/`：修 Bug 的流程编排，默认走本地 queue 工作流；通过 `$cpq-media-bugfix` 时，queue 是唯一常规闭环路径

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

说明：

- 上面的单 Bug 直发入口保留给手工低层操作，不是 `$cpq-media-bugfix` 的日常路径
- 通过 `$cpq-media-bugfix` 处理时，应先 `queue-bug.sh`，再 `deploy-queue.sh`，最后 `resolve-queue.sh`

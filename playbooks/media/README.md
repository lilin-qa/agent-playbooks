# Media Playbook

`playbooks/media/` 只负责影视业务自己的工作流，不承载通用禅道逻辑。

## Business Rules

- 影视业务当前有两个渠道：`mainland` 和 `international`
- 两个渠道必须分别构建，分别部署
- 不允许把同一份构建产物同时部署到两个渠道
- 渠道服务器列表放在 `configs/media/deploy.json`
- SSH 用户放在 `configs/media/auth.local.json`
- Bug 回转规则放在 `configs/media/bug-resolution.json`
- 若配置了 `businesses.items[].scopeRoots`，它们只用于 AI 修 Bug 时缩小源码搜索范围，不改变部署粒度
- 禅道标题前缀如 `【国际化】`、`【影视】` 只用于阅读，不作为部署渠道选择依据
- 本地批量修 Bug 的运行态放在 `.state/`，不进仓库

## Local Config

`media` 现改为目录式配置：

- `configs/media/index.json`
- `configs/media/deploy.json`
- `configs/media/businesses.json`
- `configs/media/auth.local.json`
- `configs/media/bug-resolution.json`

其中：

- `index.json` 只放 `project`、`workspace` 和 `includes`
- `deploy.json` 放渠道构建命令、目标目录和渠道服务器
- `businesses.json` 放按顺序维护的业务 scope 列表
- `auth.local.json` 放 `sshUser`
- `bug-resolution.json` 放禅道默认回转规则

`index.json` 示例：

```json
{
  "project": "media",
  "workspace": {
    "root": "/path/to/media",
    "artifactPath": "apps/media-center/dist"
  },
  "includes": {
    "deploy": "./deploy.json",
    "businesses": "./businesses.json",
    "auth": "./auth.local.json",
    "bugResolution": "./bug-resolution.json"
  }
}
```

`deploy.json` 示例：

```json
{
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
```

`auth.local.json` 示例：

```json
{
  "sshUser": "root"
}
```

可选业务 scope 示例：

```json
{
  "items": [
    {
      "key": "media-library",
      "label": "媒体库",
      "scopeRoots": ["apps/media-center/src/pages/library"]
    },
    {
      "key": "player",
      "label": "播放器",
      "scopeRoots": ["apps/media-center/src/player"]
    }
  ]
}
```

未配置 `businesses.json` 也不影响 deploy、queue deploy 或 resolve。

`bug-resolution.json` 用于默认回转策略：

- 当前推荐通过 `extends` 复用共享 QA 路由 preset
- 业务侧只需要覆盖自己的 `qa.account`
- 共享 preset 仍然负责：
  - `typeValueToLabelMap`：把 API 返回的底层类型值归一化成业务标签；规则仍然只写 label
  - `rules`：按顺序匹配，命中第一条即决定回转人
  - `defaultAssignTo`：未命中任何规则时的默认回转目标，当前使用 `openedBy`

当前示例：

```json
{
  "extends": "../presets/bug-resolution/default-qa-routing.json",
  "bugResolution": {
    "qa": {
      "account": "duling"
    }
  }
}
```

`auth.local.json` 默认不提交，其他 JSON 是否提交由仓库使用者自行决定。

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

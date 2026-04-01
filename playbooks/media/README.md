# Media Playbook

`playbooks/media/` 只负责影视业务自己的工作流，不承载通用禅道逻辑。

## Business Rules

- 影视业务当前有两个渠道：`mainland` 和 `international`
- 两个渠道必须分别构建，分别部署
- 不允许把同一份构建产物同时部署到两个渠道
- 渠道服务器列表属于本机私有配置，只放在 `configs/media.local.json`
- Bug 回转规则也放在 `configs/media.local.json` 的 `bugResolution` 字段里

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

当前推荐规则优先级：

1. 标题包含 `用户反馈` 时，优先回给固定 QA
2. 产品或设计提的非 UI 类型问题，回给固定 QA
3. `ui补充` 和 `UI还原` 等 UI 类型问题，默认回给提单人
4. 其他情况也默认回给提单人

## Workflow Split

- `deploy/`：独立部署能力，不依赖 Bug
- `bugfix/`：修 Bug 的流程编排，会复用 `deploy/`

## Entrypoints

独立部署：

```bash
bash playbooks/media/deploy/scripts/deploy.sh --channel mainland
```

Bug 修复编排：

```bash
bash playbooks/media/bugfix/scripts/resolve-and-deploy.sh --bug 1234 --channel mainland
```

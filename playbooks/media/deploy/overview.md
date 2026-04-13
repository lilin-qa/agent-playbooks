# Media Deploy Overview

`playbooks/media/deploy/` 提供影视业务的独立部署能力，不依赖 Bug 工作流。

## Current Rule

- 部署时必须显式指定 `--channel`
- 当前支持：
  - `mainland`
  - `international`
- 一次执行只能部署一个渠道
- 渠道对应的构建命令和服务器列表来自 `configs/media.local.json` 的 `deploy.channels`
- 若配置了 `businessOptions` / `businesses.<key>.scopeRoots`，它们仅用于 AI 修 Bug 的代码搜索范围，部署脚本不消费

## Entrypoint

```bash
bash playbooks/media/deploy/scripts/deploy.sh --channel mainland
```

支持 `--dry-run` 先打印部署摘要，不实际构建和上传：

```bash
bash playbooks/media/deploy/scripts/deploy.sh --channel international --dry-run
```

## Config Source

脚本从 `configs/media.local.json` 读取：

- `workspace.root`
- `workspace.artifactPath`
- `deploy.targetDir`
- `deploy.sshUser`
- `deploy.channels.<channel>.buildCommand`
- `deploy.channels.<channel>.servers`

这些都属于个人本地配置，不进 Git。

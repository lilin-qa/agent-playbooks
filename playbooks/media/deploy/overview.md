# Media Deploy Overview

`playbooks/media/deploy/` 提供影视业务的独立部署能力，不依赖 Bug 工作流。

## Current Rule

- 部署时必须显式指定 `--channel`
- 当前支持：
  - `mainland`
  - `international`
- 一次执行只能部署一个渠道
- 渠道对应的构建命令和服务器列表来自 `configs/media.local.json`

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

- `projectRoot`
- `artifactPath`
- `targetDir`
- `sshUser`
- `channels.<channel>.buildCommand`
- `channels.<channel>.servers`

这些都属于个人本地配置，不进 Git。

# Media Deploy Overview

`playbooks/media/deploy/` 提供影视业务的独立部署能力，不依赖 Bug 工作流。

## Current Rule

- 部署时必须显式指定 `--channel`
- 当前支持：
  - `mainland`
  - `international`
- 一次执行只能部署一个渠道
- 渠道对应的构建命令和服务器列表来自 `configs/media/deploy.json`
- `sshUser` 来自 `configs/media/auth.local.json`
- 若配置了 `businesses.items[].scopeRoots`，它们仅用于 AI 修 Bug 的代码搜索范围，部署脚本不消费

## Entrypoint

```bash
bash playbooks/media/deploy/scripts/deploy.sh --channel mainland
```

支持 `--dry-run` 先打印部署摘要，不实际构建和上传：

```bash
bash playbooks/media/deploy/scripts/deploy.sh --channel international --dry-run
```

批量按所有可部署渠道串行执行：

```bash
bash playbooks/media/deploy/scripts/deploy-all-channels.sh
```

## Config Source

脚本默认从 `configs/media/` 读取：

- `index.json`
- `deploy.json`
- `auth.local.json`

实际消费字段：

- `index.json` 的 `workspace.root`
- `index.json` 的 `workspace.artifactPath`
- `deploy.json` 的 `targetDir`
- `deploy.json` 的 `channels.<channel>.buildCommand`
- `deploy.json` 的 `channels.<channel>.servers`
- `auth.local.json` 的 `sshUser`

如需改默认目录，可通过 `MEDIA_CONFIG_DIR` 指向其他配置目录。

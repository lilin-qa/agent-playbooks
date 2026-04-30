# Media Deploy Overview

`playbooks/media/deploy/` 只保留兼容入口，实际部署能力已经迁移到 media 业务仓库：

`/Users/chengpeiquan/Documents/projects/trim-inc/media`

## Current Rule

- 单渠道兼容入口必须显式指定 `--channel`
- 当前支持：
  - `mainland`
  - `international`
- `deploy.sh` 会转发到 media 仓库的 `deploy:mc:<channel>`
- `deploy-all-channels.sh` 会转发到 media 仓库的 `deploy:mc`
- 构建命令、服务器列表和 SSH 用户由 media 仓库自己的部署配置负责
- 本仓库的 `configs/media/*.json` 不再作为 media 发布脚本的数据源，仅继续服务 Bugfix queue、搜索范围和回填规则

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

根目录也保留了快捷命令：

```bash
pnpm deploy:mc
```

它会直接调用：

```bash
pnpm --dir /Users/chengpeiquan/Documents/projects/trim-inc/media deploy:mc
```

## Override

如需临时指向其他 media 仓库，可设置：

```bash
MEDIA_REPO_ROOT=/path/to/media bash playbooks/media/deploy/scripts/deploy.sh --channel mainland --dry-run
```

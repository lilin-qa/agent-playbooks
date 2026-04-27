# OS Deploy Overview

`playbooks/os/deploy/` 提供 `os` 业务的独立部署能力，不依赖 Bug skill 也可以单独执行。

## Entrypoint

```bash
bash playbooks/os/deploy/scripts/deploy.sh --business storage-space --channel mainland
```

支持 `--dry-run` 先打印部署摘要，不真正构建或连远端：

```bash
bash playbooks/os/deploy/scripts/deploy.sh --business storage-space --channel international --dry-run
```

批量按业务下所有可部署渠道串行执行：

```bash
bash playbooks/os/deploy/scripts/deploy-all-channels.sh storage-space
```

## Business Model

业务选项不再通过单独的 `businessOptions` 维护，而是直接来自 `configs/os/businesses.json` 的 `items[]` 顺序。

每个业务至少包含：

- `key`
- `label`
- 可选 `scopeRoots`
- `channels.<channel>.servers`

也可额外包含仅供 Agent / 人工排查使用的：

- `knowledge.configs`
- `knowledge.utils`
- `sharedKnowledge.sharedImports`

未配置业务必须直接报错，不能猜默认业务。

## Channel Model

当前只支持两个渠道：

- `mainland`
- `international`

与 `media` 保持相同的术语，便于 Bugfix skill 复用同一套心智。

## Config Source

脚本默认从 `configs/os/` 读取：

- `index.json`
- `deploy.json`
- `businesses.json`
- `auth.local.json`

实际消费字段：

- `index.json` 的 `workspace.root`
- `index.json` 的 `workspace.artifactPath`
- `deploy.json` 的 `targetDir`
- `deploy.json` 的 `releaseDir`
- `deploy.json` 的 `channels.<channel>.buildCommand`
- `deploy.json` 的 `bootstrap.enableRootLogin`
- `deploy.json` 的 `bootstrap.ensureNginxDevMode`
- `businesses.json` 的 `items[].channels.<channel>.servers`
- `auth.local.json` 的 `sshUser`
- `auth.local.json` 的 `bootstrap.adminUser`
- `auth.local.json` 的 `bootstrap.adminPassword`
- `auth.local.json` 的 `bootstrap.rootPassword`

`knowledge.*` 与 `sharedKnowledge.*` 不参与部署参数解析；它们只用于 Agent 在修 Bug 或排查时优先复用已有 `config`、`utils` 和共享包入口，避免在业务内重复实现。

如需改默认目录，可通过 `OS_CONFIG_DIR` 指向其他配置目录。

## Recommended Shape

```json
{
  "project": "os",
  "workspace": {
    "root": "/path/to/trim-dev",
    "artifactPath": "apps/os/dist"
  },
  "includes": {
    "deploy": "./deploy.json",
    "businesses": "./businesses.json",
    "auth": "./auth.local.json"
  }
}
```

```json
{
  "targetDir": "/usr/trim/",
  "releaseDir": "/usr/trim/www/",
  "bootstrap": {
    "enableRootLogin": true,
    "ensureNginxDevMode": true
  },
  "channels": {
    "mainland": {
      "buildCommand": "pnpm build --filter os"
    },
    "international": {
      "buildCommand": "VITE_OS_I18N=true pnpm build --filter os"
    }
  }
}
```

```json
{
  "sharedKnowledge": {
    "sharedImports": ["@fn/utils"]
  },
  "items": [
    {
      "key": "storage-space",
      "label": "存储空间",
      "scopeRoots": ["apps/os/src/applications/Setting/StorageSpace"],
      "knowledge": {
        "configs": ["apps/os/src/applications/Setting/StorageSpace/config"],
        "utils": ["apps/os/src/applications/Setting/StorageSpace/utils"]
      },
      "channels": {
        "mainland": {
          "servers": ["192.168.9.89"]
        }
      }
    }
  ]
}
```

## Deploy Stages

脚本按阶段执行：

1. 读取并校验业务 + 渠道配置
2. 执行渠道构建命令
3. 对每台机器做 preflight
4. 对通过 preflight 的机器做 bootstrap
5. 上传并部署构建产物
6. 输出最终汇总

## OS-Specific Bootstrap

与 `media` 不同，`os` 部署会保留系统级引导逻辑：

- 管理员账号提权
- root 密码与登录权限修复
- SSH 配置修复
- `trim_nginx.service` 的 `NGXMODE=dev` 处理

## Failure Policy

- 单机失败不终止整批
- 失败机器会进入最终汇总
- 调用方必须根据汇总决定后续是否继续 resolve

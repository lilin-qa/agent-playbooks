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

## Business Model

脚本通过 `configs/os.local.json` 的 `businessOptions` 向上层暴露可选业务，当前推荐至少维护：

- `storage-space` -> 存储空间
- `hardware` -> 自有硬件
- `oppo` -> OPPO

但只有已在 `businesses.<key>` 下配置好的业务才能真正部署。未配置业务必须直接报错，不能猜默认业务。

## Channel Model

当前只支持两个渠道：

- `mainland`
- `international`

与 `media` 保持相同的术语，便于 Bugfix skill 复用同一套心智。

## Config Source

脚本从 `configs/os.local.json` 读取：

- `businessOptions`
- `sshUser`
- `businesses.<business>.projectRoot`
- `businesses.<business>.artifactPath`
- `businesses.<business>.targetDir`
- `businesses.<business>.releaseDir`
- `businesses.<business>.channels.<channel>.buildCommand`
- `businesses.<business>.channels.<channel>.servers`
- `bootstrap.adminUser`
- `bootstrap.adminPassword`
- `bootstrap.rootPassword`
- `bootstrap.enableRootLogin`
- `bootstrap.ensureNginxDevMode`

这些都属于本地私有配置，不进 Git。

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

# agent-playbooks

这是个人私有的 Agent 操作手册仓库，用来沉淀跨 Agent 复用的规范、脚本、配置模板和适配层。

## 使用说明

1. 复用这套结构时，建议先 Fork 到自己的 namespace，再 Clone 到本地作为个人或团队私有仓库
2. 请先确保安装了 Node.js
3. 请先确保本机可用 `bash`、`curl`，如果涉及部署还需要 `ssh`、`scp`

当前仓库虽然不是一个完整的 Node 工程，但运行时依然依赖 Node.js，原因是：

- 多个工作流脚本会通过 `node` 读取和校验 `configs/**/*.json`
- 禅道相关脚本会通过 `node` 解析 API 响应、拼装 JSON payload、回写 token
- 部分业务规则已经抽到独立的 JS 模块里，避免用 `grep`、`sed`、`awk` 硬解析 JSON

也就是说，这个仓库当前是 `sh` 负责流程编排，`node` 负责 JSON 和规则处理。

## 目录约定

- `platforms/`：平台级通用能力，例如禅道登录、API 调用约定
- `playbooks/`：按业务组织的端到端流程，例如某业务修 Bug 后的部署流程
- `configs/`：本机私有配置，以及 `configs/examples/` 下的配置样例
- `adapters/`：不同 Agent 的薄适配层
- `docs/plans/`：个人规划草稿，默认不提交

## 当前初始化范围

- 平台：`zentao`
- 业务：`media`、`os`
- Agent 适配：`codex`、`claude`

## 使用方式

1. 先参考 `configs/examples/os/`、`configs/examples/media/` 和 `configs/examples/zentao.example.json` 准备本地配置
2. 将目录样例复制到 `configs/os/`、`configs/media/`，并把禅道样例复制到 `configs/zentao.local.json`
3. 仅将 `auth.local.json` 保留为本地私有文件；其余 JSON 默认可纳入版本控制
4. 优先复用 `platforms/` 下的通用脚本与说明
5. 在 `playbooks/` 中补齐具体业务流程
6. 在 `adapters/` 中为不同 Agent 保持最小入口说明

## 平台兼容性

仓库里的 `scripts/` 目前都是 Shell Script，默认运行环境是类 Unix Shell：

- macOS：可直接使用
- Linux：可直接使用
- Windows：原生 `cmd` / PowerShell 不能直接运行这套脚本

如果在 Windows 上使用，建议通过以下方式之一：

- WSL
- Git Bash
- 远程 Linux / macOS 开发环境

如果后续需要原生 Windows 支持，通常要额外提供 `.ps1` 脚本，或者把主要入口逐步收敛成统一的 Node CLI。

## 已有流程

### 修 BUG

目前支持：系统 os, 影视 media

```md
1. 发 BUG 给它，它会用禅道 SKILL 和 API v1 去理解并修复 BUG
2. 遵循里面的 channels 打包命令，打包部署到多台服务器
3. BUG 解决默认回转给提单人（默认是 QA ），但如果是：
   1. 产品和 UI 提的，并且不是“ui 补充” 和 “UI 还原”，则需要回转给 QA，而不是回转给提单人
   2. 用户反馈的，也不是回转提单人，也应该给 QA
```

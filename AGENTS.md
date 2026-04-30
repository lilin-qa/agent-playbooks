# Repository Guidelines

## 项目结构与模块组织

本仓库用于沉淀可复用的 Agent Playbook，不是业务运行时工程。跨业务的平台能力放在 `platforms/`，例如 `platforms/zentao/`；业务专属流程放在 `playbooks/`，当前包含 `media/` 和 `os/`；面向不同 Agent 的薄适配放在 `adapters/`；配置样例放在 `configs/examples/`。本地敏感配置使用 `configs/*.local.json`，不要提交到仓库。仓库内专用技能放在 `skills/`。

## 构建、测试与开发命令

- `node --test platforms/zentao/scripts/resolve-bug-rules.test.js`：运行当前已有的自动化规则测试。
- `bash platforms/zentao/scripts/get-token.sh`：校验禅道认证并导出 Shell 环境变量。
- `bash platforms/zentao/scripts/get-bug.sh --bug <id>`：拉取指定 Bug，便于手工验证流程。
- `bash playbooks/media/deploy/scripts/deploy.sh --channel mainland --dry-run`：通过 media 仓库部署脚本预演，不真正部署。
- `bash -n <script-path>`：在提交前检查 Shell 脚本语法。

## 代码风格与命名约定

Shell 脚本统一使用 `bash`、`set -euo pipefail`，条件分支与 `case` 分支保持 2 空格缩进。Node.js 仅用于 JSON 解析、规则计算和测试文件，JavaScript 保持现有 CommonJS 风格，如 `require` 和 `module.exports`。Shell 入口脚本采用动词开头的 kebab-case，例如 `get-token.sh`、`resolve-bug.sh`。Markdown Playbook 保持简短、步骤化，并尽量写清具体路径。

## 设计与修复约束

优先选择低耦合、影响面最小的改动来解决问题。页面或组件特有的排序、过滤、展示拼装等逻辑，应尽量放在离 UI 最近的渲染边界处理，不要为了快速修复把这类逻辑塞进共享 `formatter`、`util` 或 `hook`。只有当某个行为对所有调用方都成立时，才允许下沉到公共层。修改共享模块前，先检查调用方和潜在回归面，并在提交说明中写清为什么局部修复不足以解决问题。

## 测试规范

新增或修改规则逻辑时，在对应 JS 模块旁补充 `*.test.js` 文件。优先使用 Node 内置的 `node:test` 与 `node:assert/strict`，仓库未配置额外测试框架。变更 Shell 脚本时，除了自动化验证外，也应结合可用的 `--dry-run` 做一次安全演练，并在 PR 或交接说明中写明执行过的命令。

## 提交与 Pull Request 规范

当前仓库还没有提交历史，建议从现在开始使用简洁的祈使句风格，例如 `feat: add zentao v1 guidance` 或 `docs: tighten media bugfix skill`。每次提交尽量只聚焦一个平台能力或一条工作流。PR 需要说明：变更目的、影响路径、配置或密钥处理方式、已执行的验证命令；只有适配器文档确实涉及界面说明时才附截图。

## 安全与配置建议

将 `configs/*.local.json` 视为仅限本机使用的敏感文件，仓库里只提交脱敏后的 `configs/examples/` 样例。涉及禅道调用、部署或 Bug 回填时，优先复用 `platforms/` 和 `playbooks/` 里的既有脚本，不要临时手写 `curl` 或部署命令，以保持认证、API 版本和审批节点的一致性。

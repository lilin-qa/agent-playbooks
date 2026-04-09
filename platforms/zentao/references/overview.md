# Zentao Platform Overview

`platforms/zentao/` 只放跨业务复用的禅道能力，不放任何业务自己的部署细节。

## 适合放这里的内容

- 禅道站点地址约定
- 登录态或 token 获取方式
- API 版本约定
- Bug、任务、需求等通用操作步骤
- 请求示例和字段说明

## 不适合放这里的内容

- `media` 或 `os` 的打包命令
- 某个业务自己的服务器地址
- 某个业务自己的发布后验证项

## 当前约定

- 本地配置读取：`configs/zentao.local.json`
- 核心脚本入口：`platforms/zentao/scripts/get-token.sh`
- 真实敏感信息不进仓库，只保留 `configs/examples/zentao.example.json` 作为模板
- `resolve` 备注说明文字默认使用中文；如果本次经过部署，还应写清楚已部署到哪几台机。详见 `references/resolve-comment-guidelines.md`

## 后续建议补充

- `references/api.md`：常用接口清单
- `references/bug-workflow.md`：Bug 状态流转约定
- `scripts/list-bugs.sh`：查询类脚本
- `scripts/update-bug.sh`：写操作脚本

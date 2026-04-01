# OS Bugfix Resolve And Deploy

适用于 `os` 业务的修 Bug 到部署闭环。

## 输入

- 禅道 Bug ID
- 目标环境，例如 `test` 或 `prod`
- 本次修复说明

## 执行流程

1. 读取 `configs/os.local.json` 获取部署参数
2. 调用 `platforms/zentao/scripts/get-token.sh` 准备禅道认证
3. 查询 Bug 当前状态与关键字段
4. 完成代码修复、验证、构建
5. 执行 `os` 业务对应的部署命令
6. 验证服务是否正常
7. 回填禅道处理结果和部署信息

## 待补充

- 具体构建命令
- 具体部署脚本
- smoke test 清单
- 禅道备注模板

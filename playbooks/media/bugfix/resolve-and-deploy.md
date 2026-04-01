# Media Bugfix Resolve And Deploy

适用于 `media` 业务的修 Bug 到部署闭环。

## 输入

- 禅道 Bug ID
- 目标渠道：`mainland` 或 `international`
- 本次修复说明

## 执行流程

1. 调用 `platforms/zentao/scripts/get-token.sh` 准备禅道认证
2. 查询 Bug 当前状态与关键字段
3. 在业务源码仓库内完成代码修复和验证
4. 调用 `playbooks/media/deploy/scripts/deploy.sh --channel <channel>` 执行对应渠道部署
5. 验证服务是否正常
6. 回填禅道处理结果和部署信息

## Relationship With Deploy

`bugfix` 不维护自己的部署命令，而是复用 `deploy/` 目录下的独立部署脚本。

这样可以支持两种场景：

- 单独部署，不碰禅道
- 修复 Bug 后部署，并把结果回填到禅道

## Default Resolve Rule

若未手工传入 `--assigned-to`，默认按 `configs/media.local.json` 的 `bugResolution` 决定回转人：

1. 若 `typeValueToLabelMap` 里存在映射，脚本先把 API 返回的 `Bug类型` 底层值归一化成业务标签
2. `rules` 只按业务标签匹配，并按顺序命中第一条规则
3. 若都未命中，则按 `defaultAssignTo` 兜底，当前默认回给提单人

推荐配置优先级：

1. 标题包含 `用户反馈` 时，优先回给 QA
2. 产品或设计提的非 UI 类型问题，回给 QA
3. `ui补充`、`UI还原` 等 UI 类型问题，直接回给提单人

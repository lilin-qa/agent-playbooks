# Media Bugfix Resolve And Deploy

`resolve-and-deploy.sh` 现在只作为低层手工场景下的单 Bug 直发入口，不属于 `$cpq-media-bugfix` 的日常闭环。

## When To Use

仅在以下场景使用：

- 单个 Bug 需要立即部署
- 不希望先进入本地队列
- 你已经明确知道这次要走单单闭环，而不是批量处理

日常默认流程请改用 `queue-workflow.md` 里的 queue 模式。只要是通过 `$cpq-media-bugfix` 处理，就应先入 queue，再批量 deploy / resolve。

## Inputs

- 禅道 Bug ID
- 目标渠道：`mainland` 或 `international`
- 可选业务 scope key，仅用于缩小源码排查范围，不参与部署
- 可选的 resolve 备注

## Flow

1. 查询 Bug 当前状态与关键字段
2. 若 Bug 涉及设计稿文案与页面文案不一致，先确认线上文案是否来自 `locales/` 目录；对 `locales/` 下已存在且已送审的国际化翻译，不允许在 Bugfix 中直接用设计稿文案覆盖，而应保持产品文案不变并反向推动设计修正设计稿
3. 在业务源码仓库内完成代码修复和验证
4. 调用 `playbooks/media/deploy/scripts/deploy.sh --channel <channel>`，由它转发到 media 仓库执行单 Bug 对应渠道部署
5. 验证服务是否正常
6. 调用 `platforms/zentao/scripts/resolve-bug.sh` 回填禅道处理结果

若 `configs/media/businesses.json` 配置了 `items[].scopeRoots`，修 Bug 时应优先从对应业务 scope 开始排查；但部署仍然只按 `channel` 执行，不新增 `business` 参数。

## Relationship With Queue Workflow

批量场景请改用：

- `playbooks/media/bugfix/scripts/queue-bug.sh`
- `playbooks/media/bugfix/scripts/list-queue.sh`
- `playbooks/media/bugfix/scripts/deploy-queue.sh`
- `playbooks/media/bugfix/scripts/resolve-queue.sh`

这样可以先把同一时段处理完的单子放入本地池子，统一部署一次后再统一 resolve。即使禅道标题里带有 `【国际化】` 这类前缀，也不要把它当成只发国际版的依据；queue deploy 默认仍按配置里的可部署渠道集合执行。若未显式限渠道且 `mainland` 与 `international` 都有服务器配置，则两条渠道都必须成功，才能把该批 Bug 视为完成部署并进入 resolve。

若遇到设计稿文案与 `locales/` 已送审翻译不一致，也沿用同一条硬规则：不要用设计稿文案覆盖 `locales/`，而应在 Bugfix 后反向推动设计修正文案。

## Default Resolve Rule

若未手工传入 `--assigned-to`，默认按 `configs/media/bug-resolution.json` 的 `bugResolution` 决定回转人：

1. 若 `typeValueToLabelMap` 里存在映射，脚本先把 API 返回的 `Bug类型` 底层值归一化成业务标签
2. `rules` 只按业务标签匹配，并按顺序命中第一条规则
3. 若都未命中，则按 `defaultAssignTo` 兜底，当前默认回给提单人

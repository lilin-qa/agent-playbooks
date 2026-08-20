---
name: trim-xmind-testcase-authoring
description: 用于根据产品文档创建或更新符合 xmind2testcase 解析规则和禅道导出结构的 XMind 测试用例。
---

# TRIM XMind 测试用例编写

## 概览

当需要把 PRD、飞书 Wiki、设计说明或功能笔记转成可被本地 `xmind2testcase` 工具解析的 XMind 测试用例时，使用本 Skill。

目标不只是“思维导图可读”，还要满足导出层级正确：

- 产品
- 模块
- 用例标题
- 测试步骤
- 预期结果

非平凡需求不能把原子覆盖点直接当成最终禅道用例粒度。应分两层：

- 原子覆盖矩阵：一行一个可独立判断的需求点
- 禅道场景 XMind：一条用例一个自然业务场景，步骤映射一个或多个原子点

两者之间必须有桥接文件：每个原子点都要映射到具体禅道用例步骤或预期结果。

## 使用场景

在这些场景使用：

- 用户需要新的 `.xmind` 用例文件
- 现有 XMind 需要重构以适配 `xmind2testcase`
- 导出时用例标题被错误合并
- 步骤被错误识别为用例标题
- 需要用优先级标记驱动用例识别

不要用于：

- 纯 Markdown 测试计划
- 自动化脚本
- 只做需求/设计/代码对齐但不产出正式用例的任务

## 本地参考资料

需要时使用：

- 指南：`<xmind2testcase webtool>/static/guide/index.md`
- 解析器：`<xmind2testcase webtool>/xmind2testcase/parser.py`
- 示例 JSON：`<xmind2testcase repo>/docs/xmind_to_testcase_json.json`
- 既有用例仓库：`<trim-testcases repo>`
- 编写检查清单：`references/authoring-checklist.md`
- 用例结构模板：`references/testcase-template.md`
- 证据备注模板：`references/evidence-template.md`
- 来源覆盖矩阵模板：`references/source-coverage-matrix-template.md`
- 来源台账模板：`references/source-ledger-template.md`
- 来源台账 warning 处置模板：`references/source-ledger-disposition-template.md`
- 需求事实提取模式：`references/fact-extraction-patterns.md`
- 禅道场景映射指南：`references/zentao-scenario-mapping.md`
- 原子覆盖检查器：`scripts/check_atomic_coverage.py`

找不到解析器时，使用 `XMIND2TESTCASE_ROOT` 或 `scripts/validate_xmind.py --parser-root <webtool-dir>` 指定路径。

依赖规则：`xmind2testcase` 导出校验可能需要 `flask`、`arrow` 等第三方包。不要自动安装依赖。如果 `validate_xmind.py` 报缺包，只把导出校验门禁标记为阻塞，并请用户批准明确命令，例如：

```bash
python -m pip install flask arrow
```

## 来源优先级

来源冲突时按以下顺序处理：

1. 最新范围澄清
2. 产品需求正文
3. 明确的设计交互或画面内容
4. 已验证实现行为
5. 评论、群聊记录、评审备注
6. 推断

不能静默合并冲突来源。冲突内容要拆到 `待确认`、移到 `暂不提测/后续补充`，或停止该切片的用例生成。

## 不允许静默遗漏

产品文档中的每个明确需求事实都必须有处理结果：

- `covered`
- `merged`
- `out-of-scope`
- `pending`

明确需求事实包括：

- 需求 bullet
- 表格行
- 可选项
- 默认值
- 校验规则
- 错误文案
- 状态流转
- 角色差异
- 类似“点击下一步后”的后续规则

不能因为某个点看起来次要就跳过。

## 需求提取纪律

遗漏通常来自提取不完整，而不是用例命名问题。编写用例前按顺序做这些提取：

1. 标题提取
2. 表格行提取
3. 嵌套事实递归提取
4. 选项列表提取
5. 默认值和回显提取
6. 校验和错误文案提取
7. 分支和状态流转提取
8. 状态变更流程提取
9. 列表行为提取
10. 范围澄清提取
11. 来源行/块台账提取
12. 对账

具体模式见 `references/fact-extraction-patterns.md`。

非平凡文档必须建立来源行/块台账。可以从模板 `references/source-ledger-template.md` 开始。对 Markdown、纯文本或 JSON 导出，可先生成台账骨架：

```bash
python3 trim-xmind-testcase-authoring/scripts/generate_source_ledger.py /abs/path/to/source-or-feishu.json --matrix /abs/path/to/coverage-matrix.md -o /abs/path/to/source-ledger.md
```

生成结果只是骨架，不代表审计完成。你仍要逐项复核、补齐遗漏来源块、修正矩阵 ID，再运行 `check_source_ledger.py`。

不要把已有覆盖矩阵当成来源真相。评审旧用例时，先从原始产品文档重建或抽样审计事实，再对比：

```text
source facts -> coverage matrix -> XMind
```

如果事实没有进入覆盖矩阵，这是用例评审失败，而不是有效通过。

## 必需层级

本地解析器行为：

1. 根节点 = 产品名
2. 根节点子节点 = 模块名，即 `suite`
3. 带优先级标记的节点 = 用例标题
4. 用例标题下的子节点 = 测试步骤
5. 每个步骤下第一个子节点 = 预期结果

重要约束：

- 只给用例标题节点打优先级标记
- 不要给模块节点打优先级标记
- 不要随意插入额外“功能分组”层，否则可能被拼进导出标题
- 如果导出标题需要模块名，直接把模块名前缀写进用例标题

## 编写规则

### 0. 证据优先

每条用例都必须有明确证据支持。

允许证据：

- 产品需求正文
- 明确设计稿或画面内容
- 最新范围澄清
- 已验证实现行为
- 已批准评审结论

没有证据的行为不能写成正式用例。

### 0.5 先建需求清单

写 XMind 节点前，先从产品来源建立需求清单。至少覆盖：

- 标题
- bullet 列表
- 表格行
- 列表/表格行为，例如分页、排序、筛选、搜索、空态、批量操作
- 选项列表
- 校验和错误文案
- 默认值和回显
- 状态说明
- 动作后分支，例如“点击下一步后”

使用 `references/source-coverage-matrix-template.md`。不要只提取标题和一级 bullet。

必须显式提取：

- 表格单元格内的嵌套 bullet
- 字段清单，例如 `字段：ID、标题、状态、操作`
- 列表行为，例如 `分页展示`、`按时间排序`、`支持搜索`
- 父子结构，例如 `operation -> edit -> status -> extra input`
- 每个可选项及其子条件、额外输入、限制、弹窗和分支结果
- 每个默认值、保存/回显规则、状态名、校验文案和错误文案

父事实不能默认覆盖子事实。任何 `parent -> child -> condition/result` 都要递归展开到可以独立 PASS、FAIL 或待确认的最小事实。

如果来源列出表格或列表字段，每个字段都是明确展示事实；字段有子规则时继续拆分。

不要因为某条原始需求是晚发现的，就标成“最新范围澄清”。来源标签必须反映真实来源。晚发现的原始需求是提取遗漏，不是新来源。

### 1. 标题格式

使用：

- `模块名-用例名`

示例：

- `应用中心-运营后台-禁用状态-高危漏洞禁用保存`
- `应用中心-安装与更新流程-下载目录创建与权限`

不要使用：

- `模块名 / 功能点 / 用例名`
- 把 `功能点` 放成额外父层，除非你明确希望它被导出到标题中

### 2. 用例粒度

禅道用例优先按场景，而不是按原子断言。

原子断言属于覆盖矩阵。禅道 XMind 要让人能读、能执行。当多个原子点共享同一角色、入口、前置和用户流程时，应合并成自然场景；但每个可独立失败的点仍要体现在具体步骤或预期中。

好的做法：

- 一条用例包含 2 到 6 个步骤，并且都属于同一业务场景

不好的做法：

- “打开弹窗”“看到按钮”“看到 placeholder”分别拆成三条用例，但它们本来属于同一连续流程
- 一条用例混合“有新版本”和“无新版本”
- 一条用例混合管理员和普通用户
- 一条用例混合“保存成功”和“取消不生效”
- 把相邻 bullet 机械拆成很多只有一个断言的小用例
- 因为每个原子点都被转换成用例，导致一条用例只有一个真实产品动作
- 步骤写成 `构造满足该用例的数据`、`按业务流程执行并观察`、`查看相关内容`
- 步骤写成 `留存证据`、`回写矩阵`、`记录执行结果`

这些是 QA 流程动作或占位符，不是产品测试步骤。证据留存规则应放在执行说明或报告里，不放进禅道用例步骤。

### 2.1 非平凡需求的必需产物

分别产出：

- `coverage-matrix-atomic.md`：原子覆盖矩阵，一行一个可独立判断点
- `testcase-zentao-scenario.xmind`：面向人工执行的禅道场景用例
- `atomic-to-zentao-scenario-mapping.md`：每个原子行到禅道用例步骤/预期的映射
- `quality-gate-report.json`：来源台账、原子矩阵、XMind 结构和映射完整性的质量门禁结果

当目标是禅道导入或评审时，不要把内部追溯信息放进 XMind：

- 标题不写矩阵 ID
- 标题不写来源 ID
- 标题不写证据层
- 禅道没有可用链接时，不写内部 notes

这些信息保存在映射表、覆盖矩阵或 QA 报告里。

### 2.2 映射完整性

每个原子矩阵行必须有且只有一种结论：

- 映射到禅道用例步骤或预期
- 范围外
- 待确认
- 阻塞，并记录 owner 和下一步

映射行要在 `atomic-to-zentao-scenario-mapping.md` 记录：

- 原子 ID
- 原子需求点
- 禅道用例标题
- 步骤序号
- 原子点由动作、预期或两者共同断言

任何原子行没有映射或处置时，不能声称无遗漏。

### 2.3 禅道场景用例质量

禅道场景用例应满足：

- 覆盖一个连贯业务场景
- 复杂流程通常 3 到 6 个真实产品步骤
- 简单导航或展示检查允许 2 个真实步骤
- 超过 6 个真实步骤时，除非流程不可拆，否则应拆分
- 标题使用简短中文业务标题，通常为 `模块名-场景名`
- 前置数据要具体，例如 `准备一个处于备份中的系统配置备份任务`
- 用户动作要具体，例如 `打开更多菜单，尝试点击还原和删除`
- 预期结果要能人工判断 PASS/FAIL

一步禅道用例只适用于明确的只读单展示检查，否则应合并到相邻场景。

### 2.5 步骤结果可追溯

允许场景级合并，但结果必须在步骤层可追溯。不要把多个选项、状态、按钮、角色、分支或保存结果合并到一个步骤里，导致测试人无法标记单点失败。

错误示例：

- step: `分别选择上线、下线、灰度、内测`
  expected: `四种发布状态均可被选择并保存`

正确示例：

- step: `选择发布状态为"上线"并保存`
  expected: `发布状态"上线"可保存成功`
- step: `选择发布状态为"下线"并保存`
  expected: `发布状态"下线"可保存成功`
- step: `选择发布状态为"灰度"并保存`
  expected: `发布状态"灰度"可保存成功`
- step: `选择发布状态为"内测"并保存`
  expected: `发布状态"内测"可保存成功`

来源包含选项列表、状态列表、菜单项或多个动作后结果时，都要遵守此规则。每个可独立失败的操作或状态必须有自己的步骤；当 setup 或分支不同，则拆成不同用例。

### 2.6 状态变更流程完整性

需求描述会改变产品状态的能力时，不能只覆盖字段、按钮或可选值。要检查完整状态变更流程。

适用范围：

- 配置、设置、编辑、修改、保存、发布、应用
- 创建、删除、启用、禁用、上线、下线、灰度、内测
- 开关
- 授权、取消授权、绑定、解绑
- 安装、卸载、更新、回滚
- 导入、导出、迁移

每个状态变更能力都要检查来源是否定义：

- 入口
- 动作前状态
- 可编辑/可选择字段
- 提交/保存/应用动作
- 成功结果
- 动作后展示状态
- 持久化或重新打开回显
- 取消/关闭/不保存行为
- 失败、校验、冲突或不可用状态处理
- 权限或状态限制

每项都必须在覆盖矩阵中标记为 covered、merged、out-of-scope 或 pending。来源只说字段存在但没定义保存、回显、取消或失败时，要记录 pending，不要静默省略。

### 2.7 递归展开嵌套事实

任何嵌套需求结构都必须先递归展开，再组合用例。

适用：

- 表格单元格里的 bullet 或编号列表
- 字段清单，例如 `已配置列表展示字段`
- 操作列，例如 `编辑`、`删除`、`配置`
- 选项子规则，例如 `内测 -> 选择内测组`
- 包含取消和确定的确认弹窗
- 状态特定字段、限制、校验或后续状态
- 权限或角色特定子行为

不要让父行吸收子事实。

### 2.8 列表和表格字段覆盖

来源说明列表或表格展示字段时，每个字段都必须处理。字段包括：

- `ID`
- `标题`
- `描述`
- `创建时间`
- `状态`
- `操作`
- 版本、负责人、角色、权限、数量、进度、标签等

每个字段都要生成矩阵行，并映射到用例步骤或合并用例。字段有状态特定展示规则时继续拆分。

不要只写一行 `列表字段展示正确`。

### 2.9 列表行为覆盖

列表或表格行为要与字段展示分开处理。行为包括：

- 分页和翻页
- 排序
- 筛选和搜索
- 空态
- 加载态或错误态
- 行操作和批量操作
- 每页条数、总数或范围展示

例如来源只写 `分页展示` 时，不要发明每页条数或总数；覆盖已声明的分页行为即可。

### 2.10 原子覆盖门禁

覆盖矩阵中的每一行都必须可独立判断。可以描述一个场景，但不能把多个可独立失败的字段、操作、状态、证据层或分支混成一个不可拆的 PASS。

以下情况要拆行：

- 字段、配置、状态、通知、互斥、新建/编辑要求
- 创建和编辑
- 勾选/有值提交与未勾选/空值提交
- 详情/回显、持久化、取消/不保存
- UI 展示/交互与后端 API/RPC 契约
- Web UI、App UI、NAS 本地行为
- 父选项与选项特定子输入、限制、弹窗或分支

UI 入口类需求必须独立成原子点。只要来源出现入口、按钮、菜单、更多操作、Tab、链接、卡片动作、弹窗动作、点击跳转、禁用态或空态入口，就要单独建行，至少覆盖：

- 入口是否出现或隐藏
- 入口文案、图标或菜单项是否正确
- 入口可点击、禁用或无选项状态是否正确
- 点击后是否进入预期页面、弹窗、菜单或流程

相似概念必须拆分，不能因为后端接口相同、流程相邻或文案相似而合并。例如：全部/批量备份与单应用立即备份、添加备份与设置定时备份、未安装查看说明与无说明不可操作、本机备份删除与非本机备份删除，都应独立成行。

UI 原子点不能被 API、RPC、数据库、NAS 落盘、日志或配置文件证据关闭。API/数据层可以有自己的 PASS 行；UI 入口行只有在有浏览器/App/截图/录屏/可访问性树/DOM 等 UI 层证据时才能 PASS。

如果评审中发现“UI 入口缺口”，不能只写进风险报告。预期明确时应进入 Bug；预期、范围或环境不明确时，对应原子行必须标为 `pending`、`blocked` 或等价状态，并写清 owner 和下一步。

这个门禁作用于覆盖矩阵，而不是直接限制禅道用例数量。只要映射表能证明每个原子行都由具体步骤或预期断言，较宽的禅道场景用例是允许的。

声明矩阵或 XMind 覆盖完成前，运行：

```bash
python3 trim-xmind-testcase-authoring/scripts/check_atomic_coverage.py /abs/path/to/coverage-matrix.md --json --strict
```

`--strict` 报 `error` 时，必须拆行或记录明确处置。warning 也要在交付前复核。API/后端证据不能关闭 Web/App UI 需求，除非 UI 行为另有 UI 证据或明确范围外；UI 入口被 API/数据证据关闭属于 error。

### 3. 步骤结构

每个步骤应包含：

- 动作
- 预期结果

示例：

- step: `打开上线配置弹窗`
  expected: `上线配置弹窗打开成功`

- step: `选择"高危漏洞"并提交`
  expected: `应用版本列表状态显示"禁用-高危漏洞"`

### 4. 前置条件

用例需要前置条件时，放在用例 notes 中。

解析器会收集祖先节点 notes 作为前置条件，所以不要在模块节点放噪音 notes，除非它确实适用于该模块所有用例。

只写真实执行前置，例如：

- 账号角色
- 功能开关已开启
- 应用已安装
- 存储空间不可用

不要把背景说明、讨论记录或推测写成前置条件。

### 5. 优先级

只在用例标题节点使用优先级标记。

默认建议：

- `priority-1`：核心阻塞流程
- `priority-2`：普通功能覆盖
- `priority-3`：范围外、后续补充或低优先级用例

## 质量护栏

### 不编造

不能编造：

- 功能行为
- 默认值
- 校验规则
- 错误文案
- 角色差异
- 持久化行为
- 状态流转
- 兜底行为

缺少证据时，移到：

- `待确认`
- `暂不提测`
- `后续补充`

### 范围控制

写用例节点前，明确区分：

- `本次提测`
- `明确不提测`
- `待补需求`

当前范围外的内容不能出现在主用例树里。

### 覆盖核算

交付前，需求清单每一行都必须指向以下之一：

- 正式用例标题
- 合并到的用例标题
- 范围外记录
- 待澄清记录

任何明确需求事实没有去向，用例集都不完整。

反向也要检查：原始文档中的每个带需求含义的来源块，都必须指向一个或多个清单行。覆盖矩阵看起来干净，不代表来源提取完整。

特别注意：

- 表格行包含多个选项 bullet 时，每个选项仍需要清单行
- 列表/表格章节提到分页、排序、筛选、搜索、空态或批量操作时，每个行为仍需要清单行
- 多个选项由一条用例覆盖时，每个选项仍需要自己的可执行步骤和预期
- 状态变更需求必须覆盖入口、保存/提交、动作后展示、持久化/回显、取消和失败处理，或标记 pending
- 一个段落同时包含默认值和例外时，通常应拆成两行
- “点击下一步后”不是可忽略叙述，而是明确后续事实

### 覆盖检查清单

按模块检查是否需要覆盖：

- 正向流程
- 必填校验
- 默认值和回显
- 取消、关闭或不保存路径
- 空态
- 不可用或异常状态
- 权限或角色差异
- 状态持久化
- 前后状态联动
- 边界或特殊值

不要强行把十项都套到每个模块。只覆盖有证据支持的点。

### 信息缺失处理

关键行为被提到但定义不清时：

1. 不猜
2. 不写正式用例
3. 记录到 `待确认` 或 `后续补充`
4. 说明缺少哪个来源

常见遗漏：

- 表格行有主描述和多个选项 bullet，只把主描述写成用例，选项被漏掉
- 把“保存后回显”写成泛化保存用例，却漏掉准确回显状态、标签或持久化值

这些都不允许。

## 推荐工作流

1. 阅读产品文档，只收集稳定事实
2. 按 `references/fact-extraction-patterns.md` 做提取
3. 从原始文档建立来源行/块台账；Markdown、文本或 JSON 导出可从 `scripts/generate_source_ledger.py` 开始
4. 使用 `references/source-coverage-matrix-template.md` 建立需求清单
5. 对账 `source ledger -> requirement inventory`；任何来源块没有矩阵行都是阻塞型提取缺陷
6. 拆分 `本次提测 / 不提测 / 待补需求`
7. 将范围内事实分组到模块
8. 检查每个候选用例是否有明确证据
9. 把重复检查合并为场景级用例
10. 将不同分支、角色和结果拆成不同用例
11. 标题写成 `模块名-用例名`
12. 正式交付文件需要证据 notes 时，使用 `references/evidence-template.md`
13. 用例标题下写动作步骤
14. 每个步骤下写预期结果
15. 只给用例标题打优先级图标
16. 将每个清单行对账到目标用例或排除状态
17. 对账 `requirement inventory -> XMind`；每个 covered 或 merged 行都必须由可执行步骤或预期断言
18. 用 `scripts/validate_xmind.py` 校验
19. 用 `scripts/lint_xmind_quality.py` 做质量 lint
20. 有来源台账时，用 `scripts/check_source_ledger.py` 校验
21. 有清单文件时，用 `scripts/check_coverage_matrix.py` 校验
22. 对覆盖矩阵运行 `scripts/check_atomic_coverage.py` 并处理所有 error
23. 评审旧用例时，如果有源文本，用 `scripts/check_source_against_matrix.py` 对比来源和矩阵

## 校验

交付前运行统一质量门禁：

```bash
python3 trim-xmind-testcase-authoring/scripts/run_quality_gate.py \
  --source /abs/path/to/source-or-feishu.json \
  --ledger /abs/path/to/source-ledger.md \
  --matrix /abs/path/to/coverage-matrix.md \
  --xmind /abs/path/to/file.xmind \
  --report /abs/path/to/quality-gate-report.json \
  --warnings-dir /abs/path/to/quality-gate-warnings \
  --disposition /abs/path/to/source-ledger-disposition.md
```

最终交付中说明质量门禁状态和报告路径。只有报告显示 `passed: true`，或跳过项都有明确理由，才可以声称通过。

聚焦调试时使用：

```bash
python3 trim-xmind-testcase-authoring/scripts/validate_xmind.py /abs/path/to/file.xmind --parser-root /abs/path/to/xmind2testcases/webtool
python3 trim-xmind-testcase-authoring/scripts/lint_xmind_quality.py /abs/path/to/file.xmind
python3 trim-xmind-testcase-authoring/scripts/generate_source_ledger.py /abs/path/to/source-or-feishu.json --matrix /abs/path/to/coverage-matrix.md -o /abs/path/to/source-ledger.md
python3 trim-xmind-testcase-authoring/scripts/check_source_ledger.py /abs/path/to/source-ledger.md --matrix /abs/path/to/coverage-matrix.md
python3 trim-xmind-testcase-authoring/scripts/check_coverage_matrix.py /abs/path/to/coverage-matrix.md
python3 trim-xmind-testcase-authoring/scripts/check_atomic_coverage.py /abs/path/to/coverage-matrix.md --json --strict
python3 trim-xmind-testcase-authoring/scripts/check_source_against_matrix.py /abs/path/to/source.txt /abs/path/to/coverage-matrix.md
python3 trim-xmind-testcase-authoring/scripts/test_source_ledger_pipeline.py
python3 trim-xmind-testcase-authoring/scripts/validate_skill_package.py
```

如果 `check_source_ledger.py` 失败，先运行 triage：

```bash
python3 trim-xmind-testcase-authoring/scripts/triage_source_ledger_warnings.py \
  /abs/path/to/quality-gate-warnings/source-ledger-warnings.json \
  --matrix /abs/path/to/coverage-matrix.md \
  -o /abs/path/to/source-ledger-triage.json
```

triage 报告只是辅助，不会自动解决 warning。每项 warning 都必须变成矩阵映射、新矩阵行、`non-requirement`、`out-of-scope` 或 `pending`。

用 `references/source-ledger-disposition-template.md` 记录最终处置，再校验：

```bash
python3 trim-xmind-testcase-authoring/scripts/check_source_ledger_disposition.py \
  /abs/path/to/source-ledger-disposition.md \
  --warnings /abs/path/to/quality-gate-warnings/source-ledger-warnings.json \
  --matrix /abs/path/to/coverage-matrix.md \
  --strict
```

只处理仍出现在 `source-ledger-warnings.json` 中的来源块。已经被台账映射且不再 warning 的来源块，不要写入处置文件。

## 交付检查项

检查：

- 用例数量合理
- 导出用例名没有意外多余层级
- 步骤被解析为步骤，不是用例标题
- 重要用例至少有一个预期结果
- 用例标题以 `模块名-` 开头
- 没有明显范围外用例
- 没有仅凭推断编造的用例
- 没有把连续场景拆成大量单步骤用例
- 没有超大用例混合无关分支
- 没有把多个可独立失败的选项或状态合并成一个 PASS/FAIL 步骤
- 状态变更流程没有只覆盖字段而漏掉编辑、保存、回显、取消和失败
- 正式范围内用例有证据 notes，或祖先节点有真正适用的证据 notes
- `待确认` 或 `后续补充` 没有混入正式模块
- 覆盖矩阵中每个明确需求事实都有去向
- 原始来源章节、表格行、列表项和嵌套 bullet 都已对账到需求清单
- 来源台账校验没有未知矩阵 ID 或缺失矩阵 ID 的 warning
- 统一质量门禁已运行，未跳过来源台账、矩阵、XMind 导出、XMind lint 和来源回归
- 最终交付引用质量门禁报告路径，或说明无法生成报告的原因
- 如仍有来源台账 warning，必须有 triage 和明确后续处置
- 覆盖矩阵已对照原始来源审计，尤其是嵌套表格单元格和操作/状态子规则
- 表格选项、默认值、列表字段、列表行为和子事实都没有遗漏
- UI/App 行为不能只用 API/RPC/后端证据标 PASS
- 提取过程覆盖标题、表格、选项、默认值、校验、分支和状态回显

## 常见错误

- 模块和用例之间多了一层功能分组  
  修复：拍平成 `module -> testcase`

- 功能分组上打了优先级  
  修复：只把优先级移到用例标题节点

- 一条用例只有一个很小的断言  
  修复：合并同场景检查为多步骤场景用例

- 一条大用例覆盖无关分支  
  修复：按场景拆分，而不是只按章节标题

- 导出标题缺少模块名  
  修复：直接把模块名前缀写入用例标题

- 把评论串想法写成正式用例行为  
  修复：评论只作线索，除非产品正文或最新澄清确认

- 编造来源中不存在的校验或错误文案  
  修复：标记 `待确认`，不要写成正式用例

- 正式用例没有证据 notes  
  修复：使用 `references/evidence-template.md` 记录至少一个强来源

- 把 `待确认` 或 `不提测` 内容放进正常模块  
  修复：移动到 `暂不提测/后续补充`，或停止该切片生成

- 把 PRD 每个 bullet 都当成一条用例  
  修复：属于同一用户流程的 bullet 合并成场景用例

- 用 `分别选择 A、B、C` 合并多个选项操作  
  修复：可以保留一个场景用例，但每个选项要拆成自己的步骤和预期

- 状态变更能力只覆盖字段存在  
  修复：同时核算入口、保存/提交、动作后展示、持久化/回显、取消、不保存、失败和权限/状态限制；来源未定义则新增 pending 行

- 沿用旧用例结构而不重新判断新需求范围  
  修复：编写前重新划分范围内和范围外

- 只读章节标题，漏掉表格行或选项 bullet  
  修复：先建需求清单，再对账每个明确事实

- 只覆盖主动作，漏掉默认值、校验文案或状态回显  
  修复：默认值、校验和状态回显都视为明确事实

- 一个表格单元格有多个需求却只提一行  
  修复：拆分嵌套 bullet、选项、默认值和例外子句

- 把“点击下一步后”“保存后”“返回列表后”当成叙述  
  修复：动作后结果都是明确分支事实

- 只检查 `coverage matrix -> XMind`，跳过 `source -> coverage matrix`  
  修复：先从原始文档重建或抽样审计来源事实

- 父事实遮住子事实  
  修复：递归展开到每个可独立失败的子条件、输入、限制、弹窗和分支

- 把列表字段写成泛化展示正确  
  修复：拆每个列和列特定子规则

- 把列表行为混在字段展示中  
  修复：分页、排序、筛选、搜索、空态、批量操作等单独建行

- 因为晚发现原始需求就标成“最新澄清”  
  修复：保留真实证据来源；晚发现是提取遗漏

## 输出标准

最终 XMind 必须同时满足：

- QA 能按场景阅读和手工执行
- `xmind2testcase` 能正确导出，不把步骤误识别为标题，也不拍错层级
- 主树中的正式用例都有证据、在范围内、非编造
- 非平凡文档有来源台账或等价来源块审计，证明原始需求提取完整

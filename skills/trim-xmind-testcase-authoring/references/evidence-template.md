# Evidence Template

Use this template when a testcase needs explicit source backing.

Prefer putting the evidence note on the testcase node.

If multiple child testcases truly share the exact same evidence, the note may live on the module node instead.

## Minimal Evidence Note

```text
证据来源:
1. 产品正文-<章节名>
2. 最新范围澄清-<日期或出处>
```

## Full Evidence Note

```text
前置条件:
1. 当前账号为管理员
2. 应用已安装

证据来源:
1. 产品正文-默认安装位置
2. 设计稿-安装位置弹窗
3. 最新范围澄清-2026-04-21

证据结论:
1. 当前需求明确要求先选位置再下载
2. 本次提测不包含自动创建桌面图标
3. “自动运行新应用”正文未定义，不生成正式 testcase
```

## Strong Source Examples

Strong sources include:

- 产品正文
- 最新范围澄清
- 明确设计稿交互
- 已验证实现行为
- 已确认评审结论

Recommended wording:

- `产品正文-自动更新和安全检查`
- `产品正文-应用安装位置和图标`
- `最新范围澄清-2026-04-21 飞书消息`
- `设计稿-安装位置选择弹窗`
- `已验证实现行为-test_app_center.py`

## Weak Source Warnings

Do not use these alone as formal evidence:

- 评论区讨论
- 群消息猜测
- 个人口头描述
- 历史老版本用例
- 推断出的默认值

These may be recorded as context, but they do not justify a formal testcase by themselves.

## Missing Information Wording

When a point is mentioned but not defined clearly, use wording like:

```text
证据来源:
1. 变更记录-2026-04-08

证据结论:
1. 仅在变更记录中提及“自动运行新应用”
2. 正文未定义触发条件、默认状态和异常处理
3. 当前不生成正式 testcase，转入后续补充
```

## Placement Rules

- Put testcase-specific evidence on the testcase node
- Put common module-wide evidence on the module node only if all child cases share it
- Avoid putting noisy evidence notes on the root product node

## Quick Check

Before delivery, ask:

- If this testcase is challenged, can I point to a concrete source?
- Is the source strong enough to support a formal testcase?
- Am I recording evidence, or just repeating assumptions?

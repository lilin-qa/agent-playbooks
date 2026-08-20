# Testcase Template

Use this template when starting a new module from scratch.

## Recommended XMind Shape

```text
产品名
└── 模块名
    ├── 模块名-场景1
    │   ├── 步骤1
    │   │   └── 预期1
    │   ├── 步骤2
    │   │   └── 预期2
    │   └── 步骤3
    │       └── 预期3
    ├── 模块名-场景2
    │   ├── 步骤1
    │   │   └── 预期1
    │   └── 步骤2
    │       └── 预期2
    └── 模块名-场景3
        ├── 步骤1
        │   └── 预期1
        └── 步骤2
            └── 预期2
```

## Copyable Scenario Patterns

### Pattern A: Display + Interaction + Save

Title:

```text
模块名-入口展示与保存
```

Steps:

```text
1. 打开目标页面或弹窗
   -> 页面或弹窗打开成功
2. 查看关键控件或文案
   -> 目标控件或文案展示正确
3. 修改配置并提交
   -> 保存成功并回显正确
```

### Pattern B: Validation

Title:

```text
模块名-必填项校验
```

Steps:

```text
1. 打开目标弹窗
   -> 弹窗打开成功
2. 保持必填项为空并点击保存
   -> 提示对应校验信息
3. 补全必填项后再次保存
   -> 保存成功
```

### Pattern C: Cancel / Close / No-save

Title:

```text
模块名-取消后不生效
```

Steps:

```text
1. 打开目标弹窗并修改配置
   -> 配置项可编辑
2. 点击取消或关闭
   -> 弹窗关闭
3. 重新进入查看配置
   -> 原配置保持不变
```

### Pattern D: Empty / Unavailable State

Title:

```text
模块名-无可用资源提示
```

Steps:

```text
1. 进入目标流程
   -> 流程正常打开
2. 查看无资源状态
   -> 显示空状态或不可用提示
```

### Pattern E: State transition

Title:

```text
模块名-状态切换后列表回显
```

Steps:

```text
1. 在详情页或弹窗中切换状态并提交
   -> 提交成功
2. 返回列表页查看状态
   -> 列表状态回显正确
```

## Notes Template

Use testcase notes only when needed.

Example:

```text
前置条件:
1. 当前账号为管理员
2. 应用已安装
3. 存储空间1处于不可用状态

证据来源:
1. 产品正文-默认安装位置
2. 2026-04-21 范围澄清
```

## Split vs Merge Guide

Merge into one testcase when:

- the checks are part of one continuous user flow
- later steps depend on earlier steps
- the scenario would be run together by QA

Split into separate testcases when:

- different branches are involved
- different roles are involved
- different validation outcomes are involved
- different saved states are being asserted

## Priority Guide

- `priority-1`: core blocking path, major regression risk
- `priority-2`: normal functional coverage
- `priority-3`: low priority, follow-up, or explicitly out of scope

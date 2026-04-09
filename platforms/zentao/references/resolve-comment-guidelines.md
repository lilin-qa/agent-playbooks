# Zentao Resolve Comment Guidelines

`resolve` 备注是提单人和后续协作者最直接看到的信息，必须可读、准确、可复盘。

## Shared Rule

- `resolve` 备注说明文字必须使用中文
- 允许保留英文专业术语，例如：
  - IP
  - Bug ID
  - token
  - build / deploy / resolve
  - 模块名、路径名、命令名
- 不要把整段备注写成英文句子

## Deployment-Specific Rule

如果这次 Bug 修复经过了部署，`resolve` 备注还必须：

- 写清楚已部署到哪几台机
- 不要只写 `mainland` / `international`
- 不要只写“已部署到国际版”这类对提单人不透明的表述
- 不要使用“服务器”这个词，统一写“机”或“设备”

## Good Examples

### Single machine

```text
问题已修复，已部署到 192.168.9.80 这台机。
```

### Multiple machines

```text
问题已修复，已部署到以下几台机：192.168.9.80、192.168.9.27。
```

### With technical terms

```text
问题已修复，Storage Space 的异常提示文案已调整，已部署到以下几台机：192.168.9.80。
```

## Bad Examples

```text
Bug fixed and deployed to international channel on 192.168.9.80.
```

问题：

- 说明文字是英文
- 只强调 channel，不符合中文备注规范

```text
问题已修复，已部署到国际版。
```

问题：

- 没写清楚具体是哪几台机

```text
问题已修复，已部署到以下服务器：192.168.9.80。
```

问题：

- “服务器” 不是这里推荐的措辞

## Workflow Reminder

在真正 `resolve` 前，先把准备写入禅道的中文备注草稿展示出来，确认：

- 说明文字是中文
- 专业术语保留英文
- 如果发生部署，已写清楚成功部署的机列表

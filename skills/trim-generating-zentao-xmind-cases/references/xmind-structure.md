# XMind 结构约束

当前 XMind 结构以 Skill 内置的 QA 已认可样例为参考：

- `C:\case\genter-case\trim-generating-zentao-xmind-cases\assets\seek-login-project-cases.xmind`

## 固定层级

- 根节点：测试集标题
- 一级节点：`模块名称`
- 二级节点：`<项目名>-<模块名>-<场景标题> [优先级]`（按执行测试优先级：P1 为阻塞上线/冒烟主流程，P2 为重要功能细节，P3 为低频/兼容/兜底/未来规划/体验类）
- 二级节点 note：前置条件，多行文本
- 三级节点：步骤
- 四级节点：预期结果

## 不要变更的约束

- 不要插入额外层级
- 不要把前置条件拆成单独子节点
- 不要把多个步骤的预期合并成一个大节点
- 不要随意改变 `content.xml` / `styles.xml` / `manifest.xml` 的基本结构

## 当前脚本策略

- 先写出 `content.xml`
- 再写 `meta.xml`、`styles.xml`、`META-INF/manifest.xml`
- 最后按当前平台打包成 `.xmind`

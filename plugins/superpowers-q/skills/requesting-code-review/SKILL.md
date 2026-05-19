---
name: requesting-code-review
description: 当完成任务、实现主要功能或合并前使用，以验证工作符合需求
---

# 请求代码审查

分派 superpowers:code-reviewer 子代理，在问题扩散前及时发现。审查者获得精心构建的评估上下文——而非你的会话历史。这让审查者专注于工作成果而非你的思考过程，同时为你自己保留上下文用于继续工作。

**核心原则：** 早审查，勤审查。

## 何时请求审查

**强制：**
- 子代理开发中每个任务完成后
- 完成主要功能后
- 合并到 main 之前

**可选但有价值：**
- 卡住时（获得新视角）
- 重构之前（基线检查）
- 修复复杂 bug 后

## 如何请求

**1. 获取 git SHA：**
```bash
BASE_SHA=$(git rev-parse HEAD~1)  # 或 origin/main
HEAD_SHA=$(git rev-parse HEAD)
```

**2. 分派 code-reviewer 子代理：**

使用 Task 工具并选择 superpowers:code-reviewer 类型，填写 `code-reviewer.md` 中的模板

**占位符：**
- `{WHAT_WAS_IMPLEMENTED}` - 你刚构建了什么
- `{PLAN_OR_REQUIREMENTS}` - 它应该做什么
- `{BASE_SHA}` - 起始提交
- `{HEAD_SHA}` - 结束提交
- `{DESCRIPTION}` - 简要摘要

**3. 处理反馈：**
- 立即修复严重问题
- 继续前修复重要问题
- 记录次要问题留待后续
- 如果审查者有误则反驳（附理由）

## 示例

```
[刚完成任务 2：添加验证函数]

你：在继续前让我请求代码审查。

BASE_SHA=$(git log --oneline | grep "Task 1" | head -1 | awk '{print $1}')
HEAD_SHA=$(git rev-parse HEAD)

[分派 superpowers:code-reviewer 子代理]
  WHAT_WAS_IMPLEMENTED: 会话索引的验证和修复函数
  PLAN_OR_REQUIREMENTS: docs/superpowers/plans/deployment-plan.html 中的任务 2
  BASE_SHA: a7981ec
  HEAD_SHA: 3df7661
  DESCRIPTION: 添加了 verifyIndex() 和 repairIndex()，处理 4 种问题类型

[子代理返回]：
  优点：架构清晰，测试真实
  问题：
    重要：缺少进度指示器
    次要：魔法数字（100）用于报告间隔
  评估：可以继续

你：[修复进度指示器]
[继续任务 3]
```

## 与工作流集成

**子代理驱动开发：**
- 每个任务后审查
- 在问题叠加前发现
- 修复后再进入下个任务

**执行计划：**
- 每批次（3 个任务）后审查
- 获取反馈，应用，继续

**临时开发：**
- 合并前审查
- 卡住时审查

## 红线

**绝不：**
- 因为"很简单"就跳过审查
- 忽视严重问题
- 带着未修复的重要问题继续
- 对有效的技术反馈争辩

**如果审查者有误：**
- 用技术理由反驳
- 展示证明其可行的代码/测试
- 请求澄清

参见模板：requesting-code-review/code-reviewer.md

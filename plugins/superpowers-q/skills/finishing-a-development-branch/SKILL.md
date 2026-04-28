---
name: finishing-a-development-branch
description: 当实现完成、所有测试通过、需要决定如何集成工作时使用——通过结构化选项引导完成合并、PR 或清理
---

# 完成开发分支

## 概述

通过清晰的选项引导完成开发工作，并执行所选的工作流。

**核心原则：** 验证测试 → 展示选项 → 执行选择 → 清理。

**开始时宣布：** "我正在使用 finishing-a-development-branch 技能来完成这项工作。"

## 流程

### 步骤 1：验证测试

**在展示选项之前，验证测试通过：**

```bash
# 运行项目的测试套件
npm test / cargo test / pytest / go test ./...
```

**如果测试失败：**
```
测试失败（<N> 个失败）。必须修复后才能继续：

[显示失败详情]

在测试通过之前无法进行合并/PR。
```

停止。不要进入步骤 2。

**如果测试通过：** 继续步骤 2。

### 步骤 2：确定基准分支

```bash
# 尝试常见的基准分支
git merge-base HEAD main 2>/dev/null || git merge-base HEAD master 2>/dev/null
```

或询问："这个分支是从 main 分出来的——对吗？"

### 步骤 3：展示选项

严格展示以下 4 个选项：

```
实现已完成。你想怎么做？

1. 本地合并回 <基准分支>
2. 推送并创建 Pull Request
3. 保持分支现状（我稍后处理）
4. 丢弃这项工作

选哪个？
```

**不要添加额外说明** — 保持选项简洁。

### 步骤 4：执行选择

#### 选项 1：本地合并

```bash
git checkout <基准分支>
git pull
git merge <功能分支>
<测试命令>
# 如果测试通过
git branch -d <功能分支>
```

然后：清理 worktree（步骤 5）

#### 选项 2：推送并创建 PR

```bash
git push -u origin <功能分支>
gh pr create --title "<标题>" --body "$(cat <<'EOF'
## 摘要
<2-3 条变更要点>

## 测试计划
- [ ] <验证步骤>
EOF
)"
```

然后：清理 worktree（步骤 5）

#### 选项 3：保持现状

报告："保留分支 <名称>。Worktree 保留在 <路径>。"

**不要清理 worktree。**

#### 选项 4：丢弃

**先确认：**
```
这将永久删除：
- 分支 <名称>
- 所有提交：<提交列表>
- Worktree 位于 <路径>

输入 'discard' 确认。
```

确认后：
```bash
git checkout <基准分支>
git branch -D <功能分支>
```

然后：清理 worktree（步骤 5）

### 步骤 5：清理 Worktree

**选项 1、2、4：**
```bash
git worktree list | grep $(git branch --show-current)
# 如果在 worktree 中：
git worktree remove <worktree-路径>
```

**选项 3：** 保留 worktree。

## 快速参考

| 选项 | 合并 | 推送 | 保留 Worktree | 清理分支 |
|------|------|------|--------------|---------|
| 1. 本地合并 | ✓ | - | - | ✓ |
| 2. 创建 PR | - | ✓ | ✓ | - |
| 3. 保持现状 | - | - | ✓ | - |
| 4. 丢弃 | - | - | - | ✓（强制） |

## 红线

**绝不：**
- 在测试失败时继续
- 不验证合并结果就合并
- 不经确认就删除工作
- 未经明确要求就 force-push

**始终：**
- 在提供选项前验证测试
- 严格展示 4 个选项
- 选项 4 要求输入确认
- 仅在选项 1 和 4 时清理 worktree

## 集成

**被以下技能调用：**
- **subagent-driven-development**（步骤 7）- 所有任务完成后
- **executing-plans**（步骤 5）- 所有批次完成后

**配合使用：**
- **using-git-worktrees** - 清理该技能创建的 worktree

---
name: test-driven-development
description: 在实现任何功能或修复 bug 时使用，在编写实现代码之前
---

# 测试驱动开发（TDD）

## 概述

先写测试。看它失败。写最少的代码让它通过。

**核心原则：** 如果你没有看到测试失败，你就不知道它是否测试了正确的东西。

**违反规则的字面意义就是违反规则的精神。**

## 何时使用

**始终：**
- 新功能
- Bug 修复
- 重构
- 行为变更

**例外（请征求你的人类伙伴）：**
- 一次性原型
- 生成的代码
- 配置文件

想着"这次跳过 TDD"？停下来。那是在给自己找借口。

## 铁律

```
没有失败的测试，就不能写生产代码
```

在测试之前写了代码？删掉它。从头开始。

**没有例外：**
- 不要保留它作为"参考"
- 不要在写测试时"调整"它
- 不要看它
- 删除就是删除

从测试开始全新实现。句号。

## 红-绿-重构

```dot
digraph tdd_cycle {
    rankdir=LR;
    red [label="红灯\n写失败的测试", shape=box, style=filled, fillcolor="#ffcccc"];
    verify_red [label="验证正确\n失败", shape=diamond];
    green [label="绿灯\n最少代码", shape=box, style=filled, fillcolor="#ccffcc"];
    verify_green [label="验证通过\n全部绿灯", shape=diamond];
    refactor [label="重构\n清理代码", shape=box, style=filled, fillcolor="#ccccff"];
    next [label="下一个", shape=ellipse];

    red -> verify_red;
    verify_red -> green [label="是"];
    verify_red -> red [label="错误的\n失败"];
    green -> verify_green;
    verify_green -> refactor [label="是"];
    verify_green -> green [label="否"];
    refactor -> verify_green [label="保持\n绿灯"];
    verify_green -> next;
    next -> red;
}
```

### 红灯 - 写失败的测试

写一个最小的测试来展示预期的行为。

<Good>
```typescript
test('retries failed operations 3 times', async () => {
  let attempts = 0;
  const operation = () => {
    attempts++;
    if (attempts < 3) throw new Error('fail');
    return 'success';
  };

  const result = await retryOperation(operation);

  expect(result).toBe('success');
  expect(attempts).toBe(3);
});
```
清晰的名称，测试真实行为，只测一件事
</Good>

<Bad>
```typescript
test('retry works', async () => {
  const mock = jest.fn()
    .mockRejectedValueOnce(new Error())
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce('success');
  await retryOperation(mock);
  expect(mock).toHaveBeenCalledTimes(3);
});
```
名称模糊，测试的是 mock 而非代码
</Bad>

**要求：**
- 一个行为
- 清晰的名称
- 真实代码（除非不得已否则不用 mock）

### 验证红灯 - 看它失败

**强制步骤。绝不跳过。**

```bash
npm test path/to/test.test.ts
```

确认：
- 测试失败（不是报错）
- 失败信息符合预期
- 因为功能缺失而失败（不是拼写错误）

**测试通过了？** 你在测试已有的行为。修改测试。

**测试报错了？** 修复错误，重新运行直到它正确地失败。

### 绿灯 - 最少代码

写最简单的代码让测试通过。

<Good>
```typescript
async function retryOperation<T>(fn: () => Promise<T>): Promise<T> {
  for (let i = 0; i < 3; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i === 2) throw e;
    }
  }
  throw new Error('unreachable');
}
```
刚好够让测试通过
</Good>

<Bad>
```typescript
async function retryOperation<T>(
  fn: () => Promise<T>,
  options?: {
    maxRetries?: number;
    backoff?: 'linear' | 'exponential';
    onRetry?: (attempt: number) => void;
  }
): Promise<T> {
  // YAGNI
}
```
过度工程化
</Bad>

不要添加功能、重构其他代码，或做超出测试要求的"改进"。

### 验证绿灯 - 看它通过

**强制步骤。**

```bash
npm test path/to/test.test.ts
```

确认：
- 测试通过
- 其他测试仍然通过
- 输出干净（无错误、无警告）

**测试失败了？** 修改代码，不是测试。

**其他测试失败了？** 立即修复。

### 重构 - 清理代码

仅在绿灯之后：
- 消除重复
- 改进命名
- 提取辅助函数

保持测试绿灯。不要添加行为。

### 重复

为下一个功能写下一个失败的测试。

## 好的测试

| 质量 | 好的做法 | 坏的做法 |
|------|---------|---------|
| **最小化** | 只测一件事。名称中有"和"？拆分它。 | `test('validates email and domain and whitespace')` |
| **清晰** | 名称描述行为 | `test('test1')` |
| **展示意图** | 展示期望的 API | 模糊了代码应该做什么 |

## 为什么顺序很重要

**"我会在之后写测试来验证它能工作"**

代码之后写的测试会立即通过。立即通过什么都证明不了：
- 可能测试了错误的东西
- 可能测试了实现而非行为
- 可能遗漏了你忘记的边缘情况
- 你从未看到它捕获过 bug

先写测试迫使你看到测试失败，证明它确实在测试某些东西。

**"我已经手动测试了所有边缘情况"**

手动测试是临时的。你认为自己测试了一切，但是：
- 没有测试记录
- 代码变更时无法重新运行
- 在压力下容易遗忘
- "我试过可以用" 不等于 全面测试

自动化测试是系统性的。它们每次以相同的方式运行。

**"删除 X 小时的工作很浪费"**

沉没成本谬误。时间已经过去了。你现在的选择是：
- 删除并用 TDD 重写（再花 X 小时，高置信度）
- 保留并之后补测试（30 分钟，低置信度，很可能有 bug）

"浪费"的是保留你无法信任的代码。没有真正测试的可运行代码就是技术债务。

**"TDD 太教条了，务实意味着灵活变通"**

TDD 就是务实的：
- 在提交前发现 bug（比之后调试更快）
- 防止回归（测试立即捕获问题）
- 记录行为（测试展示如何使用代码）
- 支持重构（自由修改，测试捕获问题）

"务实的"快捷方式 = 在生产环境调试 = 更慢。

**"之后补测试也能达到同样的目标——重要的是精神而非仪式"**

不是的。后写的测试回答的是"这做了什么？"先写的测试回答的是"这应该做什么？"

后写的测试受你的实现偏见影响。你测试的是你构建了什么，而非要求了什么。你验证的是记住的边缘情况，而非发现的边缘情况。

先写测试迫使你在实现之前发现边缘情况。后写测试验证的是你记住了一切（你并没有）。

30 分钟的后补测试 不等于 TDD。你获得了覆盖率，却失去了测试有效性的证明。

## 常见的自我合理化

| 借口 | 现实 |
|------|------|
| "太简单了不需要测试" | 简单的代码也会出错。测试只需 30 秒。 |
| "我之后补测试" | 立即通过的测试什么都证明不了。 |
| "后补测试也能达到同样目标" | 后写测试 = "这做了什么？" 先写测试 = "这应该做什么？" |
| "已经手动测试过了" | 临时的 不等于 系统性的。没有记录，无法重新运行。 |
| "删除 X 小时的工作很浪费" | 沉没成本谬误。保留未验证的代码就是技术债务。 |
| "保留作为参考，先写测试" | 你会去调整它的。那就是后写测试。删除就是删除。 |
| "需要先探索" | 可以。探索完就扔掉，从 TDD 开始。 |
| "测试难写 = 设计不清晰" | 听从测试的反馈。难以测试 = 难以使用。 |
| "TDD 会拖慢我" | TDD 比调试更快。务实 = 先写测试。 |
| "手动测试更快" | 手动测试无法证明边缘情况。每次变更你都得重新测试。 |
| "现有代码没有测试" | 你在改进它。为现有代码添加测试。 |

## 危险信号 - 停下来从头开始

- 测试之前写了代码
- 实现之后补测试
- 测试立即通过
- 无法解释测试为什么失败
- "之后"补的测试
- 给"就这一次"找理由
- "我已经手动测试过了"
- "后补测试也能达到同样目的"
- "重要的是精神而非仪式"
- "保留作为参考"或"调整现有代码"
- "已经花了 X 小时，删除太浪费了"
- "TDD 太教条了，我是在务实"
- "这次不一样因为..."

**以上所有情况都意味着：删除代码。从 TDD 重新开始。**

## 示例：Bug 修复

**Bug：** 接受了空的邮箱地址

**红灯**
```typescript
test('rejects empty email', async () => {
  const result = await submitForm({ email: '' });
  expect(result.error).toBe('Email required');
});
```

**验证红灯**
```bash
$ npm test
FAIL: expected 'Email required', got undefined
```

**绿灯**
```typescript
function submitForm(data: FormData) {
  if (!data.email?.trim()) {
    return { error: 'Email required' };
  }
  // ...
}
```

**验证绿灯**
```bash
$ npm test
PASS
```

**重构**
如果需要，提取验证逻辑用于多个字段。

## 验证清单

标记工作完成之前：

- [ ] 每个新函数/方法都有测试
- [ ] 在实现之前看过每个测试失败
- [ ] 每个测试因预期的原因失败（功能缺失，而非拼写错误）
- [ ] 为每个测试写了最少的代码让它通过
- [ ] 所有测试通过
- [ ] 输出干净（无错误、无警告）
- [ ] 测试使用真实代码（仅在不得已时使用 mock）
- [ ] 覆盖了边缘情况和错误场景

无法勾选所有项？你跳过了 TDD。从头开始。

## 遇到困难时

| 问题 | 解决方案 |
|------|---------|
| 不知道怎么测试 | 写出你期望的 API。先写断言。请教你的人类伙伴。 |
| 测试太复杂 | 设计太复杂。简化接口。 |
| 必须 mock 所有东西 | 代码耦合太紧。使用依赖注入。 |
| 测试设置太庞大 | 提取辅助函数。还是复杂？简化设计。 |

## 调试集成

发现了 bug？写一个失败的测试来重现它。遵循 TDD 循环。测试既证明修复有效，又防止回归。

修复 bug 必须有测试。

## 测试反模式

添加 mock 或测试工具时，阅读 @testing-anti-patterns.md 以避免常见陷阱：
- 测试 mock 行为而非真实行为
- 向生产类添加仅用于测试的方法
- 在不理解依赖关系的情况下使用 mock

## 最终规则

```
生产代码 → 测试存在且先失败过
否则 → 不是 TDD
```

没有你的人类伙伴的许可，不允许例外。

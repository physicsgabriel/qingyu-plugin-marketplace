---
name: writing-skills
description: 在创建新技能、编辑现有技能或在部署前验证技能时使用
---

# 编写技能

## 概述

**编写技能就是将测试驱动开发（TDD）应用于流程文档。**

**个人技能存放在 agent 专属目录中（Claude Code 使用 `~/.claude/skills`，Codex 使用 `~/.agents/skills/`）**

你编写测试用例（使用子 agent 的压力场景），观察它们失败（基线行为），编写技能（文档），观察测试通过（agent 遵守），然后重构（堵住漏洞）。

**核心原则：** 如果你没有观察到 agent 在没有技能的情况下失败，你就不知道技能是否教授了正确的内容。

**必备背景知识：** 在使用此技能之前，你必须理解 superpowers:test-driven-development。该技能定义了基本的红-绿-重构循环。本技能将 TDD 适配到文档编写。

**官方指南：** 有关 Anthropic 官方的技能编写最佳实践，请参阅 anthropic-best-practices.md。该文档提供了补充本技能中 TDD 导向方法的额外模式和指南。

## 什么是技能？

**技能**是经过验证的技术、模式或工具的参考指南。技能帮助未来的 Claude 实例发现并应用有效的方法。

**技能是：** 可复用的技术、模式、工具、参考指南

**技能不是：** 关于你曾经如何解决一个问题的叙事

## TDD 映射到技能创建

| TDD 概念 | 技能创建 |
|-------------|----------------|
| **测试用例** | 使用子 agent 的压力场景 |
| **生产代码** | 技能文档（SKILL.md） |
| **测试失败（红色）** | agent 在没有技能时违反规则（基线） |
| **测试通过（绿色）** | agent 在有技能时遵守规则 |
| **重构** | 在保持合规的同时堵住漏洞 |
| **先写测试** | 在编写技能之前运行基线场景 |
| **观察失败** | 记录 agent 使用的确切合理化借口 |
| **最小代码** | 编写针对那些特定违规的技能 |
| **观察通过** | 验证 agent 现在遵守规则 |
| **重构循环** | 发现新的合理化借口 → 堵住 → 重新验证 |

整个技能创建过程遵循红-绿-重构。

## 何时创建技能

**在以下情况创建：**
- 技术对你来说不是直觉上显而易见的
- 你会在不同项目中反复引用它
- 模式具有广泛适用性（不限于特定项目）
- 其他人也会受益

**不要为以下情况创建：**
- 一次性解决方案
- 在其他地方已有良好文档的标准实践
- 项目特定的约定（放在 CLAUDE.md 中）
- 机械性约束（如果可以用正则表达式/验证来强制执行，就自动化它——把文档留给需要判断的场景）

## 技能类型

### 技术
具有步骤的具体方法（condition-based-waiting、root-cause-tracing）

### 模式
思考问题的方式（flatten-with-flags、test-invariants）

### 参考
API 文档、语法指南、工具文档（office docs）

## 目录结构


```
skills/
  skill-name/
    SKILL.md              # 主参考文件（必需）
    supporting-file.*     # 仅在需要时使用
```

**扁平命名空间** - 所有技能在一个可搜索的命名空间中

**以下情况使用单独文件：**
1. **大量参考内容**（100+ 行）- API 文档、综合语法
2. **可复用工具** - 脚本、工具、模板

**保持内联：**
- 原则和概念
- 代码模式（< 50 行）
- 其他所有内容

## SKILL.md 结构

**前置元数据（YAML）：**
- 两个必需字段：`name` 和 `description`（参见 [agentskills.io/specification](https://agentskills.io/specification) 了解所有支持的字段）
- 总计最多 1024 个字符
- `name`：仅使用字母、数字和连字符（不要使用括号、特殊字符）
- `description`：第三人称，仅描述何时使用（不是描述它做什么）
  - 以"Use when..."开头以聚焦触发条件
  - 包含具体的症状、情境和上下文
  - **绝不要概括技能的流程或工作流**（原因见 CSO 章节）
  - 尽量保持在 500 个字符以内

```markdown
---
name: Skill-Name-With-Hyphens
description: Use when [specific triggering conditions and symptoms]
---

# 技能名称

## 概述
这是什么？用 1-2 句话说明核心原则。

## 何时使用
[如果决策不明显，使用小型内联流程图]

列出症状和用例的要点
何时不使用

## 核心模式（用于技术/模式类型）
前后代码对比

## 快速参考
用于扫描常用操作的表格或要点

## 实现
简单模式使用内联代码
大量参考或可复用工具链接到文件

## 常见错误
什么会出错 + 修复方法

## 实际影响（可选）
具体结果
```


## Claude 搜索优化（CSO）

**对发现至关重要：** 未来的 Claude 需要能找到你的技能

### 1. 丰富的描述字段

**目的：** Claude 阅读描述以决定为给定任务加载哪些技能。让它回答："我现在应该阅读这个技能吗？"

**格式：** 以"Use when..."开头以聚焦触发条件

**关键：描述 = 何时使用，而不是技能做什么**

描述应该仅描述触发条件。不要在描述中概括技能的流程或工作流。

**为什么这很重要：** 测试发现，当描述概括了技能的工作流时，Claude 可能会按照描述行事而不是阅读完整的技能内容。一个写着"任务间进行代码审查"的描述导致 Claude 只做了一次审查，尽管技能的流程图清楚地显示了两次审查（规范合规性审查然后代码质量审查）。

当描述被改为仅包含"Use when executing implementation plans with independent tasks"（没有工作流摘要），Claude 正确地阅读了流程图并遵循了两阶段审查流程。

**陷阱：** 概括工作流的描述会创建 Claude 将采用的捷径。技能正文变成了 Claude 跳过的文档。

```yaml
# 错误：概括了工作流 - Claude 可能会按此执行而不是阅读技能
description: Use when executing plans - dispatches subagent per task with code review between tasks

# 错误：流程细节太多
description: Use for TDD - write test first, watch it fail, write minimal code, refactor

# 正确：仅触发条件，无工作流摘要
description: Use when executing implementation plans with independent tasks in the current session

# 正确：仅触发条件
description: Use when implementing any feature or bugfix, before writing implementation code
```

**内容：**
- 使用具体的触发条件、症状和表明此技能适用的情境
- 描述*问题*（竞态条件、不一致行为），而不是*特定语言的症状*（setTimeout、sleep）
- 保持触发条件与技术无关，除非技能本身是特定技术的
- 如果技能是特定技术的，在触发条件中明确说明
- 使用第三人称书写（注入系统提示）
- **绝不要概括技能的流程或工作流**

```yaml
# 错误：太抽象、模糊，没有包含何时使用
description: For async testing

# 错误：第一人称
description: I can help you with async tests when they're flaky

# 错误：提到了技术，但技能不是特定于该技术的
description: Use when tests use setTimeout/sleep and are flaky

# 正确：以"Use when"开头，描述问题，无工作流
description: Use when tests have race conditions, timing dependencies, or pass/fail inconsistently

# 正确：特定技术的技能，带有明确的触发条件
description: Use when using React Router and handling authentication redirects
```

### 2. 关键词覆盖

使用 Claude 会搜索的词汇：
- 错误消息："Hook timed out"、"ENOTEMPTY"、"race condition"
- 症状："flaky"、"hanging"、"zombie"、"pollution"
- 同义词："timeout/hang/freeze"、"cleanup/teardown/afterEach"
- 工具：实际命令、库名、文件类型

### 3. 描述性命名

**使用主动语态，动词在前：**
- `creating-skills` 而不是 `skill-creation`
- `condition-based-waiting` 而不是 `async-test-helpers`

### 4. Token 效率（关键）

**问题：** getting-started 和常用技能会加载到每个对话中。每个 token 都很重要。

**目标字数：**
- getting-started 工作流：每个 <150 词
- 常用技能：总共 <200 词
- 其他技能：<500 词（仍需简洁）

**技巧：**

**将细节移到工具帮助中：**
```bash
# 错误：在 SKILL.md 中记录所有标志
search-conversations supports --text, --both, --after DATE, --before DATE, --limit N

# 正确：引用 --help
search-conversations supports multiple modes and filters. Run --help for details.
```

**使用交叉引用：**
```markdown
# 错误：重复工作流细节
When searching, dispatch subagent with template...
[20 行重复的指令]

# 正确：引用其他技能
Always use subagents (50-100x context savings). REQUIRED: Use [other-skill-name] for workflow.
```

**压缩示例：**
```markdown
# 错误：冗长的示例（42 词）
your human partner: "How did we handle authentication errors in React Router before?"
You: I'll search past conversations for React Router authentication patterns.
[Dispatch subagent with search query: "React Router authentication error handling 401"]

# 正确：精简的示例（20 词）
Partner: "How did we handle auth errors in React Router?"
You: Searching...
[Dispatch subagent → synthesis]
```

**消除冗余：**
- 不要重复交叉引用技能中已有的内容
- 不要解释从命令中就能明显看出的内容
- 不要包含同一模式的多个示例

**验证：**
```bash
wc -w skills/path/SKILL.md
# getting-started 工作流：目标每个 <150
# 其他常用技能：目标总共 <200
```

**以你做什么或核心洞察来命名：**
- `condition-based-waiting` > `async-test-helpers`
- `using-skills` 而不是 `skill-usage`
- `flatten-with-flags` > `data-structure-refactoring`
- `root-cause-tracing` > `debugging-techniques`

**动名词（-ing）适合用于流程：**
- `creating-skills`、`testing-skills`、`debugging-with-logs`
- 主动的，描述你正在执行的操作

### 4. 交叉引用其他技能

**当编写引用其他技能的文档时：**

仅使用技能名称，带有明确的要求标记：
- 正确：`**REQUIRED SUB-SKILL:** Use superpowers:test-driven-development`
- 正确：`**REQUIRED BACKGROUND:** You MUST understand superpowers:systematic-debugging`
- 错误：`See skills/testing/test-driven-development`（不清楚是否必需）
- 错误：`@skills/testing/test-driven-development/SKILL.md`（强制加载，消耗上下文）

**为什么不使用 @ 链接：** `@` 语法会立即强制加载文件，在你需要之前就消耗 200k+ 的上下文。

## 流程图使用

```dot
digraph when_flowchart {
    "需要展示信息？" [shape=diamond];
    "我可能做错的决策？" [shape=diamond];
    "使用 markdown" [shape=box];
    "小型内联流程图" [shape=box];

    "需要展示信息？" -> "我可能做错的决策？" [label="是"];
    "我可能做错的决策？" -> "小型内联流程图" [label="是"];
    "我可能做错的决策？" -> "使用 markdown" [label="否"];
}
```

**仅在以下情况使用流程图：**
- 不明显的决策点
- 你可能过早停止的流程循环
- "何时使用 A vs B"的决策

**永远不要将流程图用于：**
- 参考资料 → 表格、列表
- 代码示例 → Markdown 代码块
- 线性指令 → 编号列表
- 没有语义含义的标签（step1、helper2）

参见 @graphviz-conventions.dot 了解 graphviz 样式规则。

**为你的人类伙伴可视化：** 使用此目录中的 `render-graphs.js` 将技能的流程图渲染为 SVG：
```bash
./render-graphs.js ../some-skill           # 每个图表分别渲染
./render-graphs.js ../some-skill --combine # 所有图表合并为一个 SVG
```

## 代码示例

**一个优秀的示例胜过许多平庸的示例**

选择最相关的语言：
- 测试技术 → TypeScript/JavaScript
- 系统调试 → Shell/Python
- 数据处理 → Python

**好的示例：**
- 完整且可运行
- 注释良好，解释为什么
- 来自真实场景
- 清晰地展示模式
- 可以直接适配（不是通用模板）

**不要：**
- 用 5+ 种语言实现
- 创建填空模板
- 编写生造的示例

你擅长移植——一个优秀的示例就够了。

## 文件组织

### 自包含技能
```
defense-in-depth/
  SKILL.md    # 所有内容内联
```
适用于：所有内容都能放下，不需要大量参考

### 带可复用工具的技能
```
condition-based-waiting/
  SKILL.md    # 概述 + 模式
  example.ts  # 可适配的工作辅助代码
```
适用于：工具是可复用的代码，不仅仅是叙述

### 带大量参考的技能
```
pptx/
  SKILL.md       # 概述 + 工作流
  pptxgenjs.md   # 600 行 API 参考
  ooxml.md       # 500 行 XML 结构
  scripts/       # 可执行工具
```
适用于：参考资料太大，无法内联

## 铁律（与 TDD 相同）

```
没有失败的测试，就没有技能
```

这适用于新技能和对现有技能的编辑。

在测试之前就写了技能？删除它。从头开始。
在没有测试的情况下编辑了技能？同样违规。

**没有例外：**
- 不适用于"简单的添加"
- 不适用于"只是添加一个章节"
- 不适用于"文档更新"
- 不要将未测试的更改保留为"参考"
- 不要在运行测试时"调整"
- 删除就是删除

**必备背景知识：** superpowers:test-driven-development 技能解释了为什么这很重要。相同的原则适用于文档。

## 测试所有技能类型

不同的技能类型需要不同的测试方法：

### 纪律执行型技能（规则/要求）

**示例：** TDD、verification-before-completion、designing-before-coding

**测试方法：**
- 学术问题：他们理解规则吗？
- 压力场景：他们在压力下遵守吗？
- 多重压力叠加：时间 + 沉没成本 + 疲劳
- 识别合理化借口并添加明确的反驳

**成功标准：** agent 在最大压力下遵守规则

### 技术型技能（操作指南）

**示例：** condition-based-waiting、root-cause-tracing、defensive-programming

**测试方法：**
- 应用场景：他们能正确应用技术吗？
- 变体场景：他们能处理边缘情况吗？
- 缺失信息测试：指令是否有空白？

**成功标准：** agent 成功将技术应用于新场景

### 模式型技能（心智模型）

**示例：** reducing-complexity、information-hiding 概念

**测试方法：**
- 识别场景：他们能识别何时适用该模式吗？
- 应用场景：他们能使用该心智模型吗？
- 反面示例：他们知道何时不应该应用吗？

**成功标准：** agent 正确识别何时/如何应用模式

### 参考型技能（文档/API）

**示例：** API 文档、命令参考、库指南

**测试方法：**
- 检索场景：他们能找到正确的信息吗？
- 应用场景：他们能正确使用找到的信息吗？
- 空白测试：常见用例是否被覆盖？

**成功标准：** agent 找到并正确应用参考信息

## 跳过测试的常见合理化借口

| 借口 | 现实 |
|--------|---------|
| "技能明显很清楚" | 对你清楚 ≠ 对其他 agent 清楚。测试它。 |
| "这只是参考" | 参考可能有空白、不清楚的部分。测试检索。 |
| "测试太过了" | 未测试的技能都有问题。总是。15 分钟测试省几个小时。 |
| "如果出问题了我再测试" | 出问题 = agent 无法使用技能。部署前测试。 |
| "测试太无聊了" | 测试没有在生产环境调试坏技能无聊。 |
| "我有信心它没问题" | 过度自信保证出问题。还是测试吧。 |
| "学术审查就够了" | 阅读 ≠ 使用。测试应用场景。 |
| "没时间测试" | 部署未测试的技能会浪费更多时间修复。 |

**以上所有都意味着：部署前测试。没有例外。**

## 让技能防合理化

执行纪律的技能（如 TDD）需要抵抗合理化。agent 很聪明，在压力下会找漏洞。

**心理学备注：** 理解为什么说服技术有效有助于你系统地应用它们。参见 persuasion-principles.md 了解关于权威、承诺、稀缺性、社会证明和统一性原则的研究基础（Cialdini, 2021; Meincke et al., 2025）。

### 明确堵住每一个漏洞

不要仅仅陈述规则——明确禁止特定的变通方法：

<Bad>
```markdown
在测试之前写了代码？删除它。
```
</Bad>

<Good>
```markdown
在测试之前写了代码？删除它。从头开始。

**没有例外：**
- 不要将其保留为"参考"
- 不要在写测试时"调整"它
- 不要看它
- 删除就是删除
```
</Good>

### 应对"精神 vs 字面"论点

尽早添加基础原则：

```markdown
**违反规则的字面意思就是违反规则的精神。**
```

这切断了整类"我在遵循精神"的合理化借口。

### 建立合理化借口表

从基线测试中捕获合理化借口（见下方测试章节）。agent 的每个借口都放入表中：

```markdown
| 借口 | 现实 |
|--------|---------|
| "太简单不需要测试" | 简单的代码也会出错。测试只需 30 秒。 |
| "我之后再测试" | 测试立即通过什么都证明不了。 |
| "之后测试达到相同目标" | 之后测试 = "这做了什么？" 先测试 = "这应该做什么？" |
```

### 创建红旗列表

让 agent 在合理化时容易自检：

```markdown
## 红旗 - 停止并从头开始

- 在测试之前写了代码
- "我已经手动测试过了"
- "之后测试达到相同目的"
- "这是关于精神而非仪式"
- "这种情况不同因为..."

**以上所有都意味着：删除代码。用 TDD 从头开始。**
```

### 更新 CSO 以包含违规症状

在描述中添加：你即将违反规则时的症状：

```yaml
description: use when implementing any feature or bugfix, before writing implementation code
```

## 技能的红-绿-重构

遵循 TDD 循环：

### 红色：编写失败的测试（基线）

在没有技能的情况下用子 agent 运行压力场景。记录确切行为：
- 他们做了什么选择？
- 他们使用了什么合理化借口（逐字记录）？
- 哪些压力触发了违规？

这就是"观察测试失败"——你必须在编写技能之前看到 agent 自然会做什么。

### 绿色：编写最小技能

编写针对那些特定合理化借口的技能。不要为假设情况添加额外内容。

用技能运行相同的场景。agent 现在应该遵守。

### 重构：堵住漏洞

agent 找到了新的合理化借口？添加明确的反驳。重新测试直到无懈可击。

**测试方法论：** 参见 @testing-skills-with-subagents.md 了解完整的测试方法论：
- 如何编写压力场景
- 压力类型（时间、沉没成本、权威、疲劳）
- 系统地堵住漏洞
- 元测试技术

## 反面模式

### 叙事示例
"在 2025-10-03 的会话中，我们发现空的 projectDir 导致了..."
**为什么不好：** 太具体，无法复用

### 多语言稀释
example-js.js、example-py.py、example-go.go
**为什么不好：** 质量平庸，维护负担重

### 流程图中的代码
```dot
step1 [label="import fs"];
step2 [label="read file"];
```
**为什么不好：** 无法复制粘贴，难以阅读

### 通用标签
helper1、helper2、step3、pattern4
**为什么不好：** 标签应该有语义含义

## 停下：在继续下一个技能之前

**在编写任何技能之后，你必须停下来完成部署流程。**

**不要：**
- 批量创建多个技能而不测试每一个
- 在当前技能验证之前就转向下一个
- 因为"批量更高效"就跳过测试

**下面的部署检查清单对每个技能都是强制性的。**

部署未测试的技能 = 部署未测试的代码。这违反了质量标准。

## 技能创建检查清单（TDD 适配版）

**重要：使用 TodoWrite 为下面每个检查清单项创建待办事项。**

**红色阶段 - 编写失败的测试：**
- [ ] 创建压力场景（纪律型技能需要 3+ 个组合压力）
- [ ] 在没有技能的情况下运行场景 - 逐字记录基线行为
- [ ] 识别合理化借口/失败的模式

**绿色阶段 - 编写最小技能：**
- [ ] 名称仅使用字母、数字、连字符（不使用括号/特殊字符）
- [ ] YAML 前置元数据包含必需的 `name` 和 `description` 字段（最多 1024 字符；参见 [规范](https://agentskills.io/specification)）
- [ ] 描述以"Use when..."开头并包含具体的触发条件/症状
- [ ] 描述使用第三人称
- [ ] 全文包含搜索关键词（错误、症状、工具）
- [ ] 清晰的概述和核心原则
- [ ] 针对红色阶段识别的具体基线失败
- [ ] 代码内联或链接到单独文件
- [ ] 一个优秀的示例（不要多语言）
- [ ] 用技能运行场景 - 验证 agent 现在遵守

**重构阶段 - 堵住漏洞：**
- [ ] 从测试中识别新的合理化借口
- [ ] 添加明确的反驳（如果是纪律型技能）
- [ ] 从所有测试迭代中建立合理化借口表
- [ ] 创建红旗列表
- [ ] 重新测试直到无懈可击

**质量检查：**
- [ ] 仅在决策不明显时使用小型流程图
- [ ] 快速参考表
- [ ] 常见错误章节
- [ ] 没有叙事式讲故事
- [ ] 辅助文件仅用于工具或大量参考

**部署：**
- [ ] 将技能提交到 Git 并推送到你的 fork（如已配置）
- [ ] 考虑通过 PR 回馈贡献（如果广泛有用）

## 发现工作流

未来的 Claude 如何找到你的技能：

1. **遇到问题**（"测试不稳定"）
3. **找到技能**（描述匹配）
4. **扫描概述**（这相关吗？）
5. **阅读模式**（快速参考表）
6. **加载示例**（仅在实现时）

**为此流程优化** - 将可搜索的术语尽早和尽多地放置。

## 底线

**创建技能就是流程文档的 TDD。**

相同的铁律：没有失败的测试就没有技能。
相同的循环：红色（基线）→ 绿色（编写技能）→ 重构（堵住漏洞）。
相同的收益：更好的质量、更少的意外、无懈可击的结果。

如果你对代码遵循 TDD，就对技能也遵循 TDD。这是相同的纪律应用于文档。

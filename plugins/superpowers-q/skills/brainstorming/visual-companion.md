# 可视化伴侣指南

基于浏览器的可视化头脑风暴伴侣，用于展示模型、图表和选项。

## 何时使用

逐问决定，而非逐会话决定。判断标准：**用户看到它会比阅读它更容易理解吗？**

**使用浏览器** 当内容本身是视觉性的：

- **UI 模型** —— 线框图、布局、导航结构、组件设计
- **架构图** —— 系统组件、数据流、关系图
- **并排视觉对比** —— 对比两种布局、两种配色方案、两种设计方向
- **设计打磨** —— 当问题关于外观感受、间距、视觉层次
- **空间关系** —— 状态机、流程图、实体关系渲染为图表

**使用终端** 当内容是文本或表格形式的：

- **需求和范围问题** —— "X 是什么意思？"、"哪些功能在范围内？"
- **概念性 A/B/C 选择** —— 在用文字描述的方案之间选择
- **权衡列表** —— 优缺点、对比表
- **技术决策** —— API 设计、数据建模、架构方案选择
- **澄清问题** —— 任何答案是文字而非视觉偏好的问题

关于 UI 话题的问题不自动成为视觉问题。"你想要什么样的向导？"是概念性的——使用终端。"这些向导布局中哪个感觉合适？"是视觉性的——使用浏览器。

## 工作原理

服务器监视目录中的 HTML 文件，并向浏览器提供最新的文件。你将 HTML 内容写入 `screen_dir`，用户在浏览器中看到它并可以点击选择选项。选择记录到 `state_dir/events`，你在下一轮对话中读取。

**内容片段 vs 完整文档：** 如果你的 HTML 文件以 `<!DOCTYPE` 或 `<html` 开头，服务器按原样提供（只注入辅助脚本）。否则，服务器会自动将你的内容包装在框架模板中——添加页眉、CSS 主题、选择指示器和所有交互基础设施。**默认编写内容片段。** 只有在需要完全控制页面时才编写完整文档。

## 启动会话

**推荐：全局模式** —— 持久化服务器，固定端口，跨项目。

```bash
scripts/start-server.sh --global

# 返回: {"type":"server-started","port":52356,"url":"http://localhost:52356",
#           "screen_dir":"/root/.superpowers/brainstorm/content",
#           "state_dir":"/root/.superpowers/brainstorm/state"}
```

**备选：会话模式** —— 按项目，随机端口，每次全新启动。

```bash
scripts/start-server.sh --project-dir /path/to/project

# 返回: {"type":"server-started","port":52341,"url":"http://localhost:52341",
#           "screen_dir":"/path/to/project/.superpowers/brainstorm/12345-1706000000/content",
#           "state_dir":"/path/to/project/.superpowers/brainstorm/12345-1706000000/state"}
```

保存响应中的 `screen_dir` 和 `state_dir`。告诉用户打开 URL。

**查找连接信息：** 服务器将其启动 JSON 写入 `$STATE_DIR/server-info`。如果你在后台启动了服务器且未捕获 stdout，读取该文件获取 URL 和端口。使用 `--project-dir` 时，在 `<project>/.superpowers/brainstorm/` 中查找会话目录。

**注意：** 将项目根目录作为 `--project-dir` 传入，这样模型文件会持久保存在 `.superpowers/brainstorm/` 中，在服务器重启后仍然存在。如果不传，文件会放到 `/tmp` 并在清理时被删除。如果 `.superpowers/` 尚未在 `.gitignore` 中，提醒用户添加。

**按平台启动服务器：**

**Claude Code (macOS / Linux):**
```bash
# 默认模式即可——脚本自身会将服务器放到后台
scripts/start-server.sh --project-dir /path/to/project
```

**Claude Code (Windows):**
```bash
# Windows 自动检测并使用前台模式，这会阻塞工具调用。
# 在 Bash 工具调用上设置 run_in_background: true，以便服务器在对话轮次之间存活。
scripts/start-server.sh --project-dir /path/to/project
```
通过 Bash 工具调用时，设置 `run_in_background: true`。然后在下一轮对话中读取 `$STATE_DIR/server-info` 获取 URL 和端口。

**Codex:**
```bash
# Codex 会回收后台进程。脚本自动检测 CODEX_CI 并切换到前台模式。
# 正常运行即可——不需要额外标志。
scripts/start-server.sh --project-dir /path/to/project
```

**Gemini CLI:**
```bash
# 使用 --foreground 并在 shell 工具调用上设置 is_background: true，
# 以便进程在对话轮次之间存活
scripts/start-server.sh --project-dir /path/to/project --foreground
```

**其他环境：** 服务器必须在对话轮次之间在后台持续运行。如果你的环境会回收分离的进程，使用 `--foreground` 并通过你的平台的后台执行机制启动命令。

如果 URL 从你的浏览器无法访问（在远程/容器化环境中常见），绑定非本地回环地址：

```bash
scripts/start-server.sh \
  --project-dir /path/to/project \
  --host 0.0.0.0 \
  --url-host localhost
```

使用 `--url-host` 控制返回的 URL JSON 中显示的主机名。

### 全局模式（推荐）

使用 `--global` 获得持久化、跨项目的服务器，固定端口（52356）。服务器直接绑定到 `0.0.0.0:52356`——不需要 socat。如果已在运行，命令返回现有服务器信息而不重启。

```bash
# 启动（或复用）全局服务器——可安全重复调用
scripts/start-server.sh --global

# 推送任意 markdown 文件（screen_dir 从全局服务器自动发现）
scripts/render-md.sh path/to/any-file.md
scripts/render-md.sh path/to/other.md "" custom-name
```

- **固定目录：** `~/.superpowers/brainstorm/`（跨会话持久化）
- **固定端口：** 52356，绑定到 0.0.0.0
- **最多 5 个页面：** 当推送第 6 个时自动清除最旧的
- **空闲超时：** 4 小时（会话模式为 30 分钟）
- **跨项目：** 任何项目都可以通过 `render-md.sh` 推送到同一服务器

用户访问 `http://<公网IP>:52356`。确保防火墙允许该端口：

```bash
ufw allow 52356/tcp comment "Brainstorm Visual Companion"
```

**始终优先使用 `--global` 而非 `--project-dir` 来运行可视化伴侣。** 会话模式（`--project-dir`）每次创建新目录和随机端口，会丢失之前的页面。

### 公网访问（会话模式）

使用会话模式（非 `--global`）且用户需要公网访问时，使用 `socat` 将服务器的随机端口转发到固定的公网端口：

```bash
# 1. 启动服务器（注意输出 JSON 中的随机端口）
scripts/start-server.sh --project-dir /path/to/project --host 0.0.0.0 --url-host localhost
# 返回: {"port": 63059, ...}

# 2. 转发到固定公网端口（例如 52356）
nohup socat TCP4-LISTEN:52356,fork,reuseaddr TCP4:127.0.0.1:63059 &>/dev/null &

# 3. 开放防火墙（UFW 示例）
ufw allow 52356/tcp comment "Brainstorm Visual Companion"
```

用户随后可以通过 `http://<公网IP>:52356` 访问。会话结束时，进行清理：

```bash
ufw delete allow 52356/tcp
pkill -f "socat.*52356"
```

## 循环流程

1. **检查服务器是否存活**，然后**将 HTML 写入** `screen_dir` 中的新文件：
   - 每次写入前，检查 `$STATE_DIR/server-info` 是否存在。如果不存在（或 `$STATE_DIR/server-stopped` 存在），说明服务器已关闭——在继续之前用 `start-server.sh` 重启。服务器在 30 分钟无活动后自动退出。
   - 使用语义化文件名：`platform.html`、`visual-style.html`、`layout.html`
   - **永远不要重复使用文件名** —— 每个屏幕使用新文件
   - 使用 Write 工具——**永远不要用 cat/heredoc**（会在终端产生噪音输出）
   - 服务器自动提供最新的文件

2. **告诉用户期待什么并结束你的回合：**
   - 每一步都提醒他们 URL（不仅是第一次）
   - 简要文字总结屏幕上的内容（例如"展示首页的 3 种布局选项"）
   - 要求他们在终端回复："看一下，告诉我你的想法。如果需要，点击选择一个选项。"

3. **在你的下一轮** —— 用户在终端回复后：
   - 如果存在，读取 `$STATE_DIR/events`——其中包含用户的浏览器交互（点击、选择），格式为 JSON 行
   - 与用户的终端文本合并以获取完整画面
   - 终端消息是主要反馈；`state_dir/events` 提供结构化的交互数据

4. **迭代或推进** —— 如果反馈改变了当前屏幕，写一个新文件（例如 `layout-v2.html`）。只有在当前步骤验证通过后才进入下一个问题。

5. **返回终端时卸载** —— 当下一步不需要浏览器时（例如澄清问题、权衡讨论），推送一个等待屏幕以清除过期内容：

   ```html
   <!-- 文件名: waiting.html（或 waiting-2.html 等） -->
   <div style="display:flex;align-items:center;justify-content:center;min-height:60vh">
     <p class="subtitle">在终端中继续...</p>
   </div>
   ```

   这可以防止用户盯着一个已经解决的选择，而对话已经继续。当下一个视觉问题出现时，照常推送新的内容文件。

6. 重复直到完成。

## 编写内容片段

只编写放入页面内部的内容。服务器会自动将其包装在框架模板中（页眉、主题 CSS、选择指示器和所有交互基础设施）。

**最小示例：**

```html
<h2>哪种布局更好？</h2>
<p class="subtitle">考虑可读性和视觉层次</p>

<div class="options">
  <div class="option" data-choice="a" onclick="toggleSelect(this)">
    <div class="letter">A</div>
    <div class="content">
      <h3>单列</h3>
      <p>简洁、专注的阅读体验</p>
    </div>
  </div>
  <div class="option" data-choice="b" onclick="toggleSelect(this)">
    <div class="letter">B</div>
    <div class="content">
      <h3>双列</h3>
      <p>侧边栏导航加主内容区</p>
    </div>
  </div>
</div>
```

就这些。不需要 `<html>`、CSS 或 `<script>` 标签。服务器会提供所有这些。

## 可用的 CSS 类

框架模板为你的内容提供以下 CSS 类：

### 选项（A/B/C 选择）

```html
<div class="options">
  <div class="option" data-choice="a" onclick="toggleSelect(this)">
    <div class="letter">A</div>
    <div class="content">
      <h3>标题</h3>
      <p>描述</p>
    </div>
  </div>
</div>
```

**多选：** 在容器上添加 `data-multiselect` 以允许用户选择多个选项。每次点击切换该项。指示条显示数量。

```html
<div class="options" data-multiselect>
  <!-- 相同的选项标记——用户可以选择/取消选择多个 -->
</div>
```

### 卡片（视觉设计）

```html
<div class="cards">
  <div class="card" data-choice="design1" onclick="toggleSelect(this)">
    <div class="card-image"><!-- 模型内容 --></div>
    <div class="card-body">
      <h3>名称</h3>
      <p>描述</p>
    </div>
  </div>
</div>
```

### 模型容器

```html
<div class="mockup">
  <div class="mockup-header">预览：仪表板布局</div>
  <div class="mockup-body"><!-- 你的模型 HTML --></div>
</div>
```

### 分栏视图（并排）

```html
<div class="split">
  <div class="mockup"><!-- 左侧 --></div>
  <div class="mockup"><!-- 右侧 --></div>
</div>
```

### 优缺点

```html
<div class="pros-cons">
  <div class="pros"><h4>优点</h4><ul><li>好处</li></ul></div>
  <div class="cons"><h4>缺点</h4><ul><li>不足</li></ul></div>
</div>
```

### 模拟元素（线框图构建块）

```html
<div class="mock-nav">Logo | 首页 | 关于 | 联系</div>
<div style="display: flex;">
  <div class="mock-sidebar">导航</div>
  <div class="mock-content">主内容区域</div>
</div>
<button class="mock-button">操作按钮</button>
<input class="mock-input" placeholder="输入字段">
<div class="placeholder">占位区域</div>
```

### 排版和区块

- `h2` —— 页面标题
- `h3` —— 章节标题
- `.subtitle` —— 标题下方的副文本
- `.section` —— 带底部间距的内容块
- `.label` —— 小号大写标签文本

## 浏览器事件格式

当用户在浏览器中点击选项时，他们的交互记录到 `$STATE_DIR/events`（每行一个 JSON 对象）。当你推送新屏幕时，该文件会自动清空。

```jsonl
{"type":"click","choice":"a","text":"Option A - Simple Layout","timestamp":1706000101}
{"type":"click","choice":"c","text":"Option C - Complex Grid","timestamp":1706000108}
{"type":"click","choice":"b","text":"Option B - Hybrid","timestamp":1706000115}
```

完整的事件流显示了用户的探索路径——他们可能在最终确定之前点击多个选项。最后一个 `choice` 事件通常是最终选择，但点击模式可能揭示值得询问的犹豫或偏好。

如果 `$STATE_DIR/events` 不存在，用户没有与浏览器交互——仅使用他们的终端文本。

## 设计技巧

- **保真度与问题匹配** —— 布局问题用线框图，打磨问题用精细设计
- **每页解释问题** —— "哪种布局更专业？"而不仅是"选一个"
- **推进前先迭代** —— 如果反馈改变了当前屏幕，写一个新版本
- **每个屏幕最多 2-4 个选项**
- **重要时使用真实内容** —— 对于摄影作品集，使用真实图片（Unsplash）。占位内容会掩盖设计问题。
- **保持模型简洁** —— 专注于布局和结构，而非像素级精确的设计

## 文件命名

- 使用语义化名称：`platform.html`、`visual-style.html`、`layout.html`
- 永远不要重复使用文件名——每个屏幕必须是新文件
- 迭代时：附加版本后缀，如 `layout-v2.html`、`layout-v3.html`
- 服务器按修改时间提供最新文件

## 渲染 Markdown 文件

要在浏览器中显示 Markdown 文件（设计规格、计划等），使用 `render-md.sh` 脚本，而不是手动生成 HTML：

```bash
scripts/render-md.sh <markdown-file> <screen-dir> [output-name]
```

示例：
```bash
scripts/render-md.sh docs/superpowers/specs/my-design-draft.md $SCREEN_DIR spec-preview
```

这会将 markdown 内容嵌入 `scripts/md-template.html`（一个带有 marked.js 客户端渲染的样式化模板）并将结果写入 `screen_dir`。可视化伴侣会自动提供它。

**何时使用：** 在编写或更新设计规格或计划文档后，将其渲染到浏览器，以便用户在终端讨论的同时进行审查。这避免了为文档内容重新生成自定义 HTML。

**相关文件：**
- `scripts/render-md.sh` —— 合并 markdown + 模板的 Shell 脚本
- `scripts/md-template.html` —— 带有深色/浅色主题、表格样式、代码块和 marked.js CDN 的 HTML 模板

## 清理

```bash
scripts/stop-server.sh $SESSION_DIR
```

如果会话使用了 `--project-dir`，模型文件会持久保存在 `.superpowers/brainstorm/` 中供以后参考。只有 `/tmp` 会话会在停止时被删除。

## 参考

- 框架模板（CSS 参考）：`scripts/frame-template.html`
- 辅助脚本（客户端）：`scripts/helper.js`
- Markdown 渲染器：`scripts/render-md.sh` + `scripts/md-template.html`

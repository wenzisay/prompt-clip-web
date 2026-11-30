# Spec: Prompt 列表两栏布局（替换详情抽屉）

> 状态：已实现（2026-11-30）。实现细节与计划偏差见 `prompt-split-view.plan.md`。

## 1. 背景与问题

现在点 Prompt 卡片会从右侧弹出详情抽屉（`DetailPanel` → `SideDrawer`）；点「编辑」再弹出另一个抽屉（`CreateModal`，同样是 `SideDrawer`）。用了一段时间后发现：

- 查看、编辑都挤在浮层里，一层叠一层；
- 浮层盖住列表，想连续看多条要反复「打开 → 关闭 → 再点」。

目标：参考印象笔记，点卡片后页面变成「左边单列列表 + 右边详情」两栏，查看和编辑都在右栏原地完成。

## 2. 结论速览

| # | 决策点 | 结论 |
|---|--------|------|
| Q1 | 与抽屉的关系 | **替换**。网格仍是首页；点卡片进入两栏；可退回网格；Prompt 详情/编辑抽屉全部去掉 |
| Q2 | 查看与编辑 | 右栏默认只读；点「编辑」或双击正文，右栏**原地**切成编辑表单；「保存 / 取消」退出。保存逻辑、历史版本逻辑不变 |
| Q3 | 未保存修改 | 有改动时离开 → 确认框「保存 / 不保存 / 取消」；无改动直接切。沿用 Skill 详情页的做法 |
| Q4 | 左栏条目样式 | 紧凑条目（约 80–90px）：标题 + 2 行摘要 + 日期/收藏星；悬停显示复制按钮；当前项高亮；保留「⋯」菜单 |
| Q5 | 空间分配 | 标签侧栏不自动变化（仍可手动折叠）；列表栏默认 340px，可拖动 280–480px 并记在本地；筛选按钮放列表栏顶部；搜索栏不动 |
| Q6 | 返回网格 / Esc | 详情头部左上角「返回网格」按钮；Esc：只读时回网格，编辑时等于「取消编辑」（有改动先确认） |
| Q7 | 筛选/搜索变化 | 留在两栏，左栏刷新；右栏继续显示当前条，直到用户点别的（此时左栏可能没有高亮项） |
| Q8 | 新建 | 也进两栏：右栏显示空白编辑表单（自动带上当前筛选标签）；保存后选中新条目并转只读；取消回到新建前的状态 |
| Q9 | 删除当前条 | 选中下一条，没有就选上一条；列表空了回网格。删除确认弹窗保留 |
| Q10 | 键盘导航 | ↑/↓ 切换上一条/下一条，左栏自动滚到可见；仅只读状态且焦点不在输入框时生效 |
| Q11 | 窄窗口 | 主区域（标签栏右侧）宽度 < 820px 时隐藏列表栏，详情占满，「返回」回网格；变宽后自动恢复两栏 |
| Q12 | 批量选择 | 只在网格里做；两栏列表条目不显示勾选框，「⋯」菜单里也不出现「选择」；已勾选状态进出两栏保留 |
| Q13 | 详情区排版 | 沿用抽屉里的内容结构；头部操作栏固定；正文最大宽度约 860px 居中；编辑表单同一区域 |
| Q14 | 其他细节 | 见第 4 节，全部按默认方案 |

## 3. 交互说明

### 3.1 状态机

```mermaid
stateDiagram-v2
    [*] --> Grid
    Grid --> SplitView: 点卡片 / Cmd+K 选中 / 快速搜索窗打开详情
    Grid --> SplitEdit: 卡片⋯菜单「编辑」
    Grid --> SplitCreate: 新建按钮 / Cmd+N
    SplitView --> SplitView: 点左栏其他条 / ↑↓ / 删除后选下一条
    SplitView --> SplitEdit: 「编辑」/ 双击正文
    SplitView --> SplitCreate: 新建 / Cmd+N
    SplitEdit --> SplitView: 保存 / 取消 / Esc（有改动先确认）
    SplitCreate --> SplitView: 保存（选中新条目）
    SplitCreate --> Grid: 取消（原来在网格）
    SplitCreate --> SplitView: 取消（原来在两栏）
    SplitView --> Grid: 「返回网格」/ Esc / 删除后列表为空
```

「离开编辑态」的入口都要经过未保存检查：点左栏其他条、返回网格、Esc、Cmd+N、Cmd+K 选中、快速搜索窗打开详情、从「⋯」菜单删除、切到 Skill 分区、切换数据目录。
**不**需要检查的：搜索、切标签、切「全部/最近/收藏」（Q7，右栏不受影响）。

### 3.2 布局草图

```
┌──────────┬───────────────────────────────────────────────────────┐
│          │ TopBar（目录名 + 搜索）                                  │
│  标签     ├──────────────────┬┬──────────────────────────────────┤
│  侧栏     │ 全部 最近 收藏    ││ [← 网格]        编辑 分享 [复制]    │ ← 固定
│ (可折叠)  ├──────────────────┤│──────────────────────────────────│
│          │ ▌标题 A      ★   ││      标题                          │
│          │  摘要两行……       ││      #tag #tag                     │
│          │  11-28           ││      字数 · 使用次数 · 收藏 · 批注 · 历史│
│          │ 标题 B           ││      ─────────────                 │
│          │  ……              ││      正文（预览/纯文本）≤860px 居中   │
│          │                  ││      批注区                         │
│          │  列表栏 340px     ↔│ 详情区                             │
└──────────┴──────────────────┴┴──────────────────────────────────┘
```

编辑态：头部右侧按钮换成「取消 / 保存」；内容区换成 标题输入框 + 标签选择 + Markdown 编辑器（即现在 `CreateModal` 的表单）。

### 3.3 左栏条目（`PromptListItem`）

- 内容：标题（1 行）、摘要（2 行，`prompt.preview`）、日期、收藏星（已收藏时常显，可点击切换）。
- 悬停：显示复制按钮和「⋯」菜单（收藏 / 分享 / 编辑 / 删除，无「选择」）。
- 当前项：背景高亮 + 左侧色条。
- 列表虚拟滚动（沿用 `@tanstack/react-virtual`），单列。

## 4. 其他细节（Q14 默认方案）

1. 刷新页面回到网格，不记住两栏状态（与现在刷新后抽屉关闭一致）。
2. Cmd+K 命令面板、桌面端快速搜索窗「打开详情」：直接进入两栏并选中该条。
3. 进入两栏时左栏滚到选中项；回到网格时网格滚到刚才看的那张卡片。
4. 网格卡片「⋯」菜单里的「编辑」：直接进入两栏编辑态。
5. 编辑态新增 Cmd/Ctrl+S 保存。
6. 文件被外部删除（如在 Finder 中删除）：只读时按 Q9 规则选下一条/回网格并提示；编辑时保留表单内容并提示「源文件已被删除」，由用户自行复制内容或取消。
7. 回收站详情抽屉（`RecycleDetailDrawer`）不在本次范围，保持不变；`SideDrawer` 组件因此保留。
8. 网格 ↔ 两栏不做复杂动画，最多一个很短的淡入。

## 5. 实现思路（供 PLAN 阶段细化）

### 5.1 组件拆分

| 新/改 | 组件 | 说明 |
|-------|------|------|
| 新 | `prompt/PromptDetailView.tsx` | 从 `DetailPanel` 的 `<article>` 抽出：标题、标签、信息行、正文、批注 |
| 新 | `prompt/PromptEditForm.tsx` | 从 `CreateModal` 抽出表单与保存逻辑（新建/编辑共用） |
| 新 | `prompt/PromptDetailPane.tsx` | 右栏：固定头部 + 在 View / EditForm 之间切换 |
| 新 | `prompt/PromptListItem.tsx` | 紧凑条目 |
| 新 | `prompt/PromptList.tsx` | 单列虚拟列表 + 顶部 `FilterTabs` |
| 新 | `prompt/PromptSplitView.tsx` | 两栏容器 + 可拖动分隔条 + 窄窗口降级 |
| 改 | `prompt/PromptManagerPage.tsx` | 根据状态渲染 `PromptGrid` 或 `PromptSplitView`；去掉 `DetailPanel`、`CreateModal` |
| 改 | `prompt/PromptCard.tsx` | 「编辑」进入两栏编辑态 |
| 删 | `layout/DetailPanel.tsx`、`prompt/CreateModal.tsx` | 内容迁走后删除（`AnnotationSummaryIndicator`、`HistoryAction`、`PromptContentView` 随 `PromptDetailView` 迁移） |

### 5.2 状态（`uiStore`）

- `isDetailOpen` 继续表示「两栏打开」，`selectedPromptId` 不变。
- 新增 `detailMode: 'view' | 'edit' | 'create'`，取代 `modalType` 里的 `'create' | 'edit'`（`share/export/delete` 等仍走 `modalType`）。
- 草稿（title/content/tags）仍留在编辑表单组件内部；store 只放三样东西：是否有改动 `isEditorDirty`、表单注册的保存函数 `editorSaveHandler`、等待执行的离开动作 `pendingLeaveAction`。这样侧栏、命令面板、快捷键等外部入口也能检查改动并触发保存。
- 新增 `requestLeaveEdit(onProceed)`：无改动直接执行；有改动弹「保存 / 不保存 / 取消」确认框。
- 回到网格时保留 `selectedPromptId`（用于网格滚回刚才那张卡片）。
- 列表栏宽度存 `localStorage`（参考 `SideDrawer` 的 `promptclip:drawer-width`）。

### 5.3 其他改动点

- `useKeyboardShortcuts`：Esc 新规则、↑/↓、Cmd/Ctrl+S；Cmd+N / Cmd+K 走 `requestLeaveEdit`。
- `useWorkspaceFileWatcher`：选中项被外部删除时按第 4 节第 6 条处理（现在是直接 `setSelectedPrompt(null)`）。
- `CommandPalette`、`useQuickSearchBridge`：仍调用 `setSelectedPrompt`，但要经过未保存检查。
- `Sidebar`：切到 Skill 分区、切换目录时经过未保存检查（`Sidebar` 已有 `onSelectSection` 钩子可复用）。
- i18n：新增「返回网格」、未保存确认框（标题、说明、「不保存」）、「源文件已被删除」、外部删除提示、列表栏无障碍标签等，四种语言都要加。选中项不在筛选结果里时左栏只是不高亮，不额外提示。
- 图标：如新增 `grid_view` / `arrow_back` 等，需运行 `bash scripts/subset-material-symbols.sh` 并完成 AGENTS.md 要求的字体校验。

### 5.4 测试重点

- `uiStore`：模式切换、`requestLeaveEdit` 三种分支、删除后选下一条/上一条/回网格。
- `PromptSplitView`：窄窗口降级、分隔条宽度限制与持久化。
- `PromptDetailPane`：只读 ↔ 编辑切换、Esc 行为、Cmd/Ctrl+S。
- `PromptList`：高亮项、↑/↓ 导航与滚动、筛选后选中项不在列表时右栏保持。
- 迁移原 `DetailPanel.test.tsx`、`CreateModal.test.tsx` 的用例到新组件。

## 6. 不在范围内

- 自动保存（会刷掉历史版本、反复重命名文件）。
- 两栏中的批量选择。
- 回收站详情抽屉改造。
- 记住两栏状态跨刷新。

## 7. 待确认 / 风险

- **已定**：store 只放「是否有改动 + 保存回调 + 待执行动作」，草稿留在表单组件内（见 5.2）。
- **待用户确认**：网格卡片「⋯」里的「分享」现在会顺带打开详情抽屉；改版后若照搬会直接切进两栏。计划改成只弹分享窗、不切布局。
- **文档与代码不一致**：`AGENTS.md`「核心数据流」第 6 条写「无文件监听」，但代码里已有 `useWorkspaceFileWatcher`（外部增删文件会自动重新加载）。本方案按代码现状设计。

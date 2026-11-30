# Plan: Prompt 列表两栏布局（替换详情抽屉）

**目标：** 点 Prompt 卡片后进入「左单列列表 + 右详情」两栏，查看、编辑、新建都在右栏原地完成，去掉 Prompt 的详情/编辑抽屉。  
**架构：** `uiStore` 增加 `detailMode` 与一组导航动作，作为唯一的状态来源；`PromptManagerPage` 根据 `isDetailOpen` 渲染 `PromptGrid` 或 `PromptSplitView`；从 `DetailPanel` / `CreateModal` 中抽出 `PromptDetailView` / `PromptEditForm` 两个纯内容组件复用。未保存检查放在 store（`requestLeaveEdit`），草稿留在表单组件内。  
**技术 / 命令：** `npm run test -- --run` · `npm run type-check` · `npm run lint` · `npm run build`；新增图标时 `bash scripts/subset-material-symbols.sh && npm run test -- --run src/iconFontAssets.test.ts`  
**规格：** `docs/specs/prompt-split-view.md`

**进度：** 任务 1–12 已完成（自动化验证全部通过；真实界面的手工验收待用户执行）。

**与计划的偏差：**
- 任务 2：`PromptDetailView` 只接收 `{ prompt, onEdit }`，历史版本弹窗放在组件内部，没有 `onOpenHistory` 参数（更简单）。
- 任务 3：`openShareModal` 提前到任务 3 加入（列表条目菜单需要用到）；`PromptCardActionsMenu` 的 `onSelect` 改成可选，不传就不显示「选择」，网格和列表共用这一个菜单。
- 任务 4：`openModal('create' | 'edit')` 不再关闭两栏（任务 7 之后这两个值已删除）。
- 任务 5：网格滚回用 `scrollToOffset`（自行加上行间距），不用 `scrollToIndex`，因为网格行位置额外叠加了 `ROW_GAP`，`scrollToIndex` 会越滚越偏。
- 任务 7、8 合并实现：二者共用 uiStore 的守卫契约，分开做会来回改同一批文件。
- `requestLeaveEdit`：无改动时也会先 `finishEdit()` 再执行动作，「不保存」同理。这样切到 Skill 分区等动作之后不会残留编辑态。
- 任务 9：「切换文件夹」确认后会先回到网格并清空选中，避免换目录后右栏指向不存在的条目。
- 任务 11：编辑中源文件被外部删除后点「取消」，没法知道原来的位置，所以选中当前列表第一条（列表为空则回网格），不是严格的「下一条」。由 `PromptDetailPane` 兜底处理。
- 原 `CreateModal.test.tsx` 里其实没有校验/保存/新建带标签的用例，这次在 `PromptEditForm.test.tsx` 里补上了。

## 范围

**包含：** 规格第 2–5 节全部内容（Q1–Q14）。  
**不包含：** 自动保存；两栏里的批量选择；回收站详情抽屉；跨刷新记住两栏状态；Skill 分区的任何改动。

## 成功标准

- 网格点卡片 → 两栏；左栏紧凑列表高亮当前项；右栏只读详情；「返回网格」/ Esc 回到网格，网格滚到刚才那张卡片。
- 右栏「编辑」/双击正文 → 原地编辑；保存后回只读并生成历史版本（与现在一致）；Cmd/Ctrl+S 可保存。
- 新建（按钮 / Cmd+N / 命令面板）在右栏进行；保存后选中新条目，取消回到之前的状态。
- 有未保存修改时，从规格 3.1 列出的任一入口离开都会弹「保存 / 不保存 / 取消」。
- 删除当前条后选中下一条/上一条，列表空了回网格；外部删除按规格第 4 节第 6 条处理。
- 列表栏可拖动 280–480px 并记住；主区域 < 820px 时只显示详情。
- 代码库中不再有 `DetailPanel.tsx`、`CreateModal.tsx`；`ModalType` 不再包含 `'create' | 'edit'`；`type-check` / `lint` / 全量测试 / `build` 通过。

## 全局约束

- 依赖方向 types → constants → utils → services → stores → hooks → components，禁止反向。
- 组件命名导出 + 同目录 `*.test.tsx`；新增模块同步更新所在目录的 `index.ts`。
- 用户可见文字走 i18n，四种语言（`zh-CN` / `zh-TW` / `en-US` / `ja-JP`）都要加。
- Tailwind utility class，不引入新样式方案；不新增依赖（虚拟滚动沿用 `@tanstack/react-virtual`）。
- 只用已在 `scripts/icon-glyphs.txt` 里的图标（`arrow_back`、`edit`、`ios_share`、`content_copy`、`check`、`star`、`star_border`、`more_horiz`、`warning` 等）；如必须新增，按 AGENTS.md 重新生成字体子集并校验。
- 每个任务结束时 `npm run type-check` 与相关测试必须通过（工作树始终可用）。

## 假设

- A1：网格卡片「⋯」里的「分享」改为只弹分享窗、不切换到两栏（现在会顺带打开抽屉）。**需用户确认**，见未决问题。
- A2：标题改名后 `PromptService.updatePrompt` 可能返回新 id（`CreateModal` 现有逻辑如此）；保存后右栏跟随新 id。
- A3：Esc 处理跳过 `event.defaultPrevented === true` 的事件，这样 TagSelect 输入框、编辑器斜杠菜单里按 Esc 只关闭自己（两者都已 `preventDefault`）。
- A4：jsdom 测试中虚拟列表沿用 `PromptGrid.test.tsx` 的 `vi.mock('@tanstack/react-virtual')` 写法；`ResizeObserver` 沿用其 `FakeResizeObserver`。
- A5：不做切换动画（`tailwind.config.js` 里没有现成的 keyframes，规格写的是「最多」一个淡入）。

## 评审焦点

| 失败模式 | 期望行为 | 归属 |
|----------|----------|------|
| 编辑中按 Esc，但焦点在标签输入框 / 斜杠菜单 | 只关闭输入框/菜单，不退出编辑 | 任务 8 |
| 编辑中改标题保存，id 变化 | 右栏仍显示这条（新 id），左栏高亮跟随 | 任务 7 |
| 未保存确认框里点「保存」但校验失败（标题为空等） | 不执行离开动作，留在编辑态并显示错误 | 任务 8 |
| 编辑中，正在编辑的文件被外部删除 | 表单内容保留，显示「源文件已被删除」，保存按钮禁用 | 任务 11 |
| 筛选后当前条不在列表里，按 ↓ | 选中列表第一条 | 任务 5 |
| 网格滚回：首次渲染列数还没测出来就滚动，位置错 | 等列数测出后再滚一次 | 任务 5 |

## 文件 / 接口地图

### 新建
| 文件 | 职责 | 任务 |
|------|------|------|
| `src/utils/promptNavigation.ts` (+test) | 纯函数：相邻条目、删除后选邻居 | 1 |
| `src/stores/uiStore.test.ts` | uiStore 新动作的测试 | 1 |
| `src/components/prompt/PromptDetailView.tsx` (+test) | 只读详情内容（自 `DetailPanel` 迁出） | 2 |
| `src/components/prompt/PromptListItem.tsx` (+test) | 紧凑列表条目 | 3 |
| `src/components/prompt/PromptList.tsx` (+test) | 单列虚拟列表 + 顶部 `FilterTabs` | 3 |
| `src/components/prompt/PromptDetailPane.tsx` (+test) | 右栏：固定头部 + 只读/编辑切换 | 4、7 |
| `src/components/prompt/PromptSplitView.tsx` (+test) | 两栏容器、分隔条、窄窗口降级 | 4、6 |
| `src/hooks/useElementWidth.ts` | ResizeObserver 测宽 | 6 |
| `src/components/prompt/PromptEditForm.tsx` (+test) | 编辑/新建表单（自 `CreateModal` 迁出） | 7 |
| `src/components/prompt/UnsavedChangesModal.tsx` (+test) | 「保存 / 不保存 / 取消」确认框 | 8 |
| `src/hooks/useKeyboardShortcuts.test.tsx` | 快捷键测试 | 5、8 |

### 删除
`src/components/layout/DetailPanel.tsx`(+test)（任务 4）、`src/components/prompt/CreateModal.tsx`(+test)（任务 7）

### 接口契约（后续任务不得另起名字）

```ts
// src/types/ui.ts
export type DetailMode = 'view' | 'edit' | 'create';
// ModalType 在任务 7 删除 'create' | 'edit'

// src/utils/promptNavigation.ts
/** 不循环；current 不在列表时 direction=1 返回第一条、-1 返回最后一条；空列表返回 null */
export function getAdjacentPromptId(ids: readonly string[], currentId: string | null, direction: 1 | -1): string | null;
/** 返回下一条，没有则上一条；removedId 不在列表时返回 ids[0] ?? null；删除后为空返回 null */
export function pickNeighborAfterRemoval(ids: readonly string[], removedId: string): string | null;

// src/stores/uiStore.ts（任务 1 新增）
detailMode: DetailMode;
createOrigin: { isDetailOpen: boolean; selectedPromptId: string | null } | null;
openPromptDetail(promptId: string): void;      // isDetailOpen=true, selected=id, mode='view'
closeDetail(): void;                           // isDetailOpen=false, mode='view', 保留 selectedPromptId
startEditPrompt(promptId: string): void;       // isDetailOpen=true, selected=id, mode='edit'
startCreatePrompt(): void;                     // 记录 createOrigin, isDetailOpen=true, mode='create'
finishEdit(savedPromptId?: string): void;      // edit→view（selected=savedPromptId ?? 原值）；
                                               // create+savedId→选中新条 view；create 无 savedId→恢复 createOrigin
selectAfterRemoval(neighborId: string | null): void; // 有→openPromptDetail；无→closeDetail 且 selected=null
setSelectedPrompt(promptId: string | null): void;    // 兼容：id→openPromptDetail；null→selectAfterRemoval(null)
// 任务 4 新增
openShareModal(promptId: string): void;        // selected=id, modalType='share'，不改 isDetailOpen
// 任务 4 删除 toggleDetail
// 任务 8 新增
isEditorDirty: boolean;
setEditorDirty(dirty: boolean): void;
editorSaveHandler: (() => Promise<boolean>) | null;
setEditorSaveHandler(handler: (() => Promise<boolean>) | null): void;
pendingLeaveAction: (() => void) | null;
requestLeaveEdit(action: () => void): void;    // mode==='view' 或 !isEditorDirty → 立即执行；否则挂起
resolvePendingLeave(choice: 'save' | 'discard' | 'cancel'): Promise<void>;
                                               // save: await handler()，true 才执行；discard: 清 dirty 后执行；cancel: 清挂起

// src/components/prompt/PromptEditForm.tsx（任务 7）
export interface PromptEditFormProps {
  mode: 'create' | 'edit';
  promptId: string | null;
  onSaved: (prompt: Prompt) => void;
  onCancel: () => void;
}
// 表单内部通过 uiStore.setEditorDirty / setEditorSaveHandler 上报（任务 8 接入）

// src/components/prompt/PromptListItem.tsx（任务 3）
export interface PromptListItemProps {
  prompt: Prompt;
  isActive: boolean;
  onSelect: (promptId: string) => void;
  onMenuOpenChange?: (promptId: string | null) => void;
}

// src/components/prompt/PromptSplitView.tsx（任务 6）
export const LIST_WIDTH_DEFAULT = 340, LIST_WIDTH_MIN = 280, LIST_WIDTH_MAX = 480;
export const NARROW_BREAKPOINT = 820;
export const LIST_WIDTH_STORAGE_KEY = 'promptclip:split-list-width';
export function clampListWidth(width: number): number;

// src/hooks/useElementWidth.ts（任务 6）
export function useElementWidth<T extends HTMLElement>(): { ref: (node: T | null) => void; width: number };
```

### i18n 新增键（`messages.ts` 的 `app` 段，四语言）
| 键 | zh-CN 示例 | 任务 |
|----|-----------|------|
| `backToGrid` | 返回网格 | 4 |
| `promptList` | Prompt 列表（列表栏 aria-label） | 3 |
| `resizeList` | 调整列表宽度 | 6 |
| `unsavedChangesTitle` | 有未保存的修改 | 8 |
| `unsavedChangesMessage` | 离开前要保存这些修改吗？ | 8 |
| `discardChanges` | 不保存 | 8 |
| `sourceFileDeleted` | 源文件已被删除，无法保存。可先复制内容再取消。 | 11 |
| `promptRemovedExternally` | 该 Prompt 已在外部被删除 | 11 |

不再使用的旧键（`detailPanel`、`resizeDrawer` 等）在任务 12 统一检查删除，避免中途误删仍被引用的键。

## 依赖图

```mermaid
flowchart LR
    T1["1 状态与导航函数"] --> T3["3 列表条目与列表"]
    T2["2 抽出只读详情"] --> T4["4 两栏只读接入"]
    T3 --> T4
    T4 --> T5["5 键盘与滚动"]
    T4 --> T6["6 分隔条与窄窗口"]
    T4 --> T7["7 原地编辑与新建"]
    T7 --> T8["8 未保存确认（右栏内）"]
    T8 --> T9["9 外部入口接入确认"]
    T4 --> T10["10 删除后选邻居"]
    T8 --> T11["11 外部删除"]
    T10 --> T11
    T5 & T6 & T9 & T11 --> T12["12 收尾与验收"]
```

---

## 行动项

### 阶段 1：只读两栏

#### 任务 1：uiStore 导航状态与纯函数

**说明：** 增加 `DetailMode`、导航动作和两个纯函数，旧接口（`setSelectedPrompt`、`toggleDetail`、`openModal('create'|'edit')`）保持可用，界面暂无变化。

**文件：**
- 修改：`src/types/ui.ts`（新增 `DetailMode`）
- 新建：`src/utils/promptNavigation.ts`、`src/utils/promptNavigation.test.ts`
- 修改：`src/utils/index.ts`（barrel）
- 修改：`src/stores/uiStore.ts`（新增状态与动作；`setSelectedPrompt` 改为委托）
- 新建：`src/stores/uiStore.test.ts`

**接口：** 产出见「接口契约」中任务 1 部分。

**验收标准：**
- [ ] `getAdjacentPromptId`：`(['a','b','c'],'b',1)→'c'`；`('c',1)→'c'`（不循环）；`('x',1)→'a'`；`('x',-1)→'c'`；`([],…)→null`
- [ ] `pickNeighborAfterRemoval`：`(['a','b','c'],'b')→'c'`；`('c')→'b'`；`(['a'],'a')→null`；`('x')→'a'`
- [ ] `startCreatePrompt` 后 `finishEdit()` 恢复原状态（从网格来回网格，从两栏 X 来回到 X）；`finishEdit('new')` 选中 `new` 且 `mode='view'`
- [ ] `closeDetail` 后 `selectedPromptId` 保留

**验证：**
- [ ] 运行：`npm run test -- --run src/utils/promptNavigation.test.ts src/stores/uiStore.test.ts` — 全部通过
- [ ] 运行：`npm run type-check` — 无错误

**依赖：** 无 **体量：** S

---

#### 任务 2：抽出只读详情 `PromptDetailView`（纯迁移）

**说明：** 把 `DetailPanel` 中 `<article>` 部分（标题、标签、信息行、正文、批注）及 `AnnotationSummaryIndicator` / `HistoryAction` / `PromptContentView` 移到 `PromptDetailView.tsx`；正文容器加 `max-w-[860px] mx-auto`。`DetailPanel` 改为引用它，抽屉行为不变。

**文件：**
- 新建：`src/components/prompt/PromptDetailView.tsx`
- 移动：`src/components/layout/DetailPanel.test.tsx` → `src/components/prompt/PromptDetailView.test.tsx`（改 import）
- 修改：`src/components/layout/DetailPanel.tsx`（删除迁出的部分，改为引用）
- 修改：`src/components/prompt/index.ts`

**接口：** 产出 `PromptDetailView({ prompt, onEdit, onOpenHistory })`（复制、收藏、内容加载等逻辑随之迁入或保留在调用方，以「`DetailPanel` 行为不变」为准）。

**验收标准：**
- [ ] 原 `DetailPanel.test.tsx` 用例迁移后全部通过
- [ ] 手工：抽屉打开详情，显示与改动前一致

**验证：**
- [ ] 运行：`npm run test -- --run src/components/prompt/PromptDetailView.test.tsx` — 通过
- [ ] 运行：`npm run type-check` — 无错误

**依赖：** 无 **体量：** S

---

#### 任务 3：紧凑列表条目与单列列表

**说明：** 新建 `PromptListItem`（标题 1 行、摘要 2 行、日期、收藏星；悬停显示复制和「⋯」；无「选择」菜单项）和 `PromptList`（顶部 `FilterTabs` + 单列虚拟列表，读取 `filteredPrompts` 与 `selectedPromptId`）。此任务只建组件，尚未接入页面。

**文件：**
- 新建：`src/components/prompt/PromptListItem.tsx`、`PromptListItem.test.tsx`
- 新建：`src/components/prompt/PromptList.tsx`、`PromptList.test.tsx`
- 修改：`src/components/prompt/index.ts`
- 修改：`src/i18n/messages.ts`（`promptList`）

**接口：**
- 消费：`openPromptDetail`、`selectedPromptId`（任务 1）
- 产出：`PromptListItemProps`；`PromptList()` 无 props

**验收标准：**
- [ ] `isActive` 时条目有高亮样式（断言 `aria-current="true"`）；点击调用 `onSelect(prompt.id)`
- [ ] 复制按钮点击不触发 `onSelect`；「⋯」菜单含收藏/分享/编辑/删除，不含「选择」
- [ ] 列表渲染 `filteredPrompts` 全部条目（虚拟化 mock 下）；`selectedPromptId` 不在列表时没有条目高亮
- [ ] 列表复制按钮复用 `PromptCard` 的 `copyPromptToClipboard` 逻辑（不重复实现）

**验证：**
- [ ] 运行：`npm run test -- --run src/components/prompt/PromptListItem.test.tsx src/components/prompt/PromptList.test.tsx` — 通过
- [ ] 运行：`npm run type-check` — 无错误

**依赖：** 任务 1 **体量：** S

---

#### 任务 4：两栏只读接入页面，去掉详情抽屉

**说明：** 新建 `PromptDetailPane`（只读态：固定头部「← 返回网格 | 编辑 分享 复制」+ `PromptDetailView`）和 `PromptSplitView`（先用固定 340px 列表栏）。`PromptManagerPage` 按 `isDetailOpen` 渲染网格或两栏，删除 `DetailPanel`。头部「编辑」暂时仍调用 `openModal('edit')`（编辑抽屉保留到任务 7）。网格卡片「分享」改用 `openShareModal`（假设 A1）。删除 `toggleDetail`，Esc 暂时改调 `closeDetail`。

**文件：**
- 新建：`src/components/prompt/PromptDetailPane.tsx`、`PromptDetailPane.test.tsx`
- 新建：`src/components/prompt/PromptSplitView.tsx`
- 修改：`src/components/prompt/PromptManagerPage.tsx`
- 修改：`src/components/prompt/PromptCard.tsx`（分享改用 `openShareModal`）
- 修改：`src/stores/uiStore.ts`（加 `openShareModal`，删 `toggleDetail`）、`src/hooks/useKeyboardShortcuts.ts`（Esc 用 `closeDetail`）
- 删除：`src/components/layout/DetailPanel.tsx`；修改 `src/components/layout/index.ts`
- 修改：`src/i18n/messages.ts`（`backToGrid`）

**接口：**
- 消费：`PromptDetailView`（任务 2）、`PromptList`（任务 3）、`openPromptDetail` / `closeDetail`（任务 1）
- 产出：`PromptDetailPane()`、`PromptSplitView()` 无 props；`openShareModal`

**验收标准：**
- [ ] 点网格卡片 → 页面变两栏，左栏高亮该条，右栏显示其详情；点左栏另一条 → 右栏切换
- [ ] 点「返回网格」或按 Esc → 回到网格
- [ ] 网格卡片「⋯ → 分享」只弹分享窗，布局不变
- [ ] 两栏模式下 Cmd+K 选中某条、桌面端快速搜索窗打开详情 → 右栏显示该条（复用 `setSelectedPrompt`，不需改调用方）

**验证：**
- [ ] 运行：`npm run test -- --run src/components/prompt src/hooks src/stores` — 通过
- [ ] 运行：`npm run type-check && npm run lint` — 无错误
- [ ] 手工（`npm run dev`，Chrome 打开 http://127.0.0.1:5173，选含 .md 的目录）：上述 4 条逐一操作

**依赖：** 任务 2、3 **体量：** M（约 10 个文件）  
**风险：** 中——首次替换主布局，`FilterTabs` 放进 340px 宽度可能换行，需要手工看效果再微调样式。

#### 检查点：任务 1–4 之后
- [ ] `npm run test -- --run` 全量通过
- [ ] `npm run build` 干净
- [ ] 核心流程：网格 → 两栏 → 切换条目 → 返回网格
- [ ] 人审后再继续

---

#### 任务 5：键盘导航与滚动定位

**说明：** ↑/↓ 在两栏只读态切换条目（焦点不在 input/textarea/contenteditable、无弹窗/命令面板时生效）；左栏随选中项 `scrollToIndex`；回到网格时网格滚到 `selectedPromptId` 所在行（列数测出后再滚）。

**文件：**
- 修改：`src/hooks/useKeyboardShortcuts.ts`
- 新建：`src/hooks/useKeyboardShortcuts.test.tsx`
- 修改：`src/components/prompt/PromptList.tsx`（选中项变化时滚动）、`PromptList.test.tsx`
- 修改：`src/components/prompt/PromptGrid.tsx`（挂载时滚回）、`PromptGrid.test.tsx`

**接口：** 消费 `getAdjacentPromptId`、`openPromptDetail`、`filteredPrompts`。

**验收标准：**
- [ ] 两栏只读态按 ↓/↑：`selectedPromptId` 变为下一条/上一条；在末尾按 ↓ 不变
- [ ] 当前条不在筛选结果中按 ↓ → 选中第一条
- [ ] 焦点在搜索框时按 ↓ 不切换；网格模式下按 ↓ 不切换
- [ ] `PromptList` 在 `selectedPromptId` 变化时以对应 index 调用 `scrollToIndex`；`PromptGrid` 挂载且列数确定后以对应行号调用 `scrollToIndex`（mock 断言）

**验证：**
- [ ] 运行：`npm run test -- --run src/hooks/useKeyboardShortcuts.test.tsx src/components/prompt/PromptList.test.tsx src/components/prompt/PromptGrid.test.tsx` — 通过
- [ ] 手工：长列表里连续按 ↓，左栏跟着滚；返回网格后能看到刚才那张卡片

**依赖：** 任务 4 **体量：** S

---

#### 任务 6：列表栏拖动调宽与窄窗口降级

**说明：** `PromptSplitView` 增加可拖动分隔条（280–480px，存 `localStorage`，实现方式参考 `SideDrawer` 的宽度拖动）；用 `useElementWidth` 测主区域宽度，< 820px 时不渲染列表栏。

**文件：**
- 新建：`src/hooks/useElementWidth.ts`；修改 `src/hooks/index.ts`
- 修改：`src/components/prompt/PromptSplitView.tsx`
- 新建：`src/components/prompt/PromptSplitView.test.tsx`
- 修改：`src/i18n/messages.ts`（`resizeList`）

**接口：** 产出见契约中任务 6 部分。

**验收标准：**
- [ ] `clampListWidth(100)=280`、`(1000)=480`、`(350)=350`
- [ ] 没有存储值时宽度为 340；存储值 `'400'` 时为 400；非法值回退 340
- [ ] 宽度 < 820（`FakeResizeObserver.trigger(800)`）时列表栏不渲染，详情仍在；回到 1200 时恢复两栏
- [ ] 分隔条有 `role="separator"` 和 `aria-label={t.app.resizeList}`

**验证：**
- [ ] 运行：`npm run test -- --run src/components/prompt/PromptSplitView.test.tsx` — 通过
- [ ] 手工：拖动分隔条后刷新再进两栏，宽度保持；把窗口拖窄，列表栏消失

**依赖：** 任务 4 **体量：** S

#### 检查点：任务 5–6 之后
- [ ] 全量测试 + `npm run build` 通过
- [ ] 只读两栏全部交互可用（规格 Q4–Q7、Q10、Q11）
- [ ] 人审后再继续

---

### 阶段 2：原地编辑

#### 任务 7：右栏原地编辑与新建，去掉编辑抽屉

**说明：** 从 `CreateModal` 抽出 `PromptEditForm`（表单状态、懒加载正文、校验、保存、改名换 id 处理全部迁入；自带固定头部「编辑 Prompt / 新建 Prompt | 取消 保存」，内容 `max-w-[860px] mx-auto`）。`PromptDetailPane` 按 `detailMode` 渲染只读或表单。所有 `openModal('create'|'edit')` 改为 `startCreatePrompt()` / `startEditPrompt(id)`；双击正文进入编辑。删除 `CreateModal`，`ModalType` 去掉 `'create' | 'edit'`。此任务内 Esc 在编辑态调用 `finishEdit()`（暂不检查改动，任务 8 补上）。

**文件：**
- 新建：`src/components/prompt/PromptEditForm.tsx`
- 移动：`CreateModal.test.tsx` → `PromptEditForm.test.tsx`（改为渲染 `PromptEditForm`）
- 删除：`src/components/prompt/CreateModal.tsx`
- 修改：`PromptDetailPane.tsx`(+test)、`PromptManagerPage.tsx`、`PromptCard.tsx`、`PromptListItem.tsx`（「编辑」）
- 修改：`src/components/layout/TopBar.tsx`、`src/components/command/CommandPalette.tsx`、`src/hooks/useKeyboardShortcuts.ts`（Cmd+N、Esc）
- 修改：`src/types/ui.ts`、`src/stores/uiStore.ts`（`openModal` 去掉 create/edit 分支）、`src/components/prompt/index.ts`

**接口：**
- 消费：`startEditPrompt` / `startCreatePrompt` / `finishEdit`（任务 1）
- 产出：`PromptEditFormProps`

**验收标准：**
- [ ] 原 `CreateModal.test.tsx` 中的校验、保存、新建带入当前标签等用例迁移后通过
- [ ] 编辑保存：调用 `PromptService.updatePrompt` 一次，右栏回到只读并显示新内容；返回的 id 变化时 `selectedPromptId` 等于新 id
- [ ] 新建保存后左栏出现并高亮新条目，右栏只读；从网格进入新建后取消 → 回到网格
- [ ] 网格卡片「⋯ → 编辑」直接进入两栏编辑态；双击正文进入编辑
- [ ] `grep -rn "CreateModal\|'create' | 'edit'" src` 无结果

**验证：**
- [ ] 运行：`npm run test -- --run src/components/prompt src/components/command src/components/layout src/hooks` — 通过
- [ ] 运行：`npm run type-check && npm run lint` — 无错误
- [ ] 手工：编辑并保存一条，打开历史版本能看到上一版

**依赖：** 任务 4 **体量：** M（约 13 个文件）  
**风险：** 高——迁移保存逻辑（含改名换 id、懒加载正文、用户已输入时不覆盖）最容易出回归；必须先把旧测试原样迁过去跑绿，再改 UI。

---

#### 任务 8：未保存确认（右栏内入口）+ Cmd/Ctrl+S

**说明：** uiStore 加脏状态、保存回调与挂起动作；`PromptEditForm` 上报 dirty（与初始值比较 title/content/tags）并注册保存函数（返回是否成功）；新增 `UnsavedChangesModal`（由 `PromptManagerPage` 在 `pendingLeaveAction` 非空时渲染）。右栏内的离开入口改走 `requestLeaveEdit`：点左栏其他条、返回网格、Esc、表单「取消」。`useKeyboardShortcuts` 增加编辑态 Cmd/Ctrl+S；Esc 跳过 `defaultPrevented` 的事件。

**文件：**
- 修改：`src/stores/uiStore.ts`、`src/stores/uiStore.test.ts`
- 修改：`src/components/prompt/PromptEditForm.tsx`(+test)
- 新建：`src/components/prompt/UnsavedChangesModal.tsx`、`UnsavedChangesModal.test.tsx`
- 修改：`PromptManagerPage.tsx`、`PromptList.tsx`、`PromptDetailPane.tsx`
- 修改：`src/hooks/useKeyboardShortcuts.ts`(+test)
- 修改：`src/i18n/messages.ts`（`unsavedChangesTitle`、`unsavedChangesMessage`、`discardChanges`）

**接口：** 产出见契约中任务 8 部分。

**验收标准：**
- [ ] 无改动时点左栏另一条 → 直接切换，不弹框
- [ ] 有改动时点左栏另一条 → 弹框；「取消」留在编辑且内容不变；「不保存」切到目标条；「保存」先保存再切换
- [ ] 「保存」失败（如标题为空）→ 不切换，表单显示错误
- [ ] 编辑态 Cmd/Ctrl+S 调用保存并 `preventDefault`；只读态 Cmd/Ctrl+S 不拦截
- [ ] Esc 事件 `defaultPrevented` 时不退出编辑；否则编辑态 Esc 走 `requestLeaveEdit(finishEdit)`

**验证：**
- [ ] 运行：`npm run test -- --run src/stores/uiStore.test.ts src/components/prompt/PromptEditForm.test.tsx src/components/prompt/UnsavedChangesModal.test.tsx src/hooks/useKeyboardShortcuts.test.tsx` — 通过
- [ ] 手工：在标签输入框里按 Esc 只关闭输入框；编辑器斜杠菜单里按 Esc 只关闭菜单

**依赖：** 任务 7 **体量：** M（约 11 个文件）

---

#### 任务 9：外部入口接入未保存确认

**说明：** 让右栏以外的入口也经过 `requestLeaveEdit`：TopBar「新建」、Cmd+N、命令面板（新建 + 选中 Prompt）、桌面端快速搜索窗「打开详情」、侧栏切换到 Skill 分区、侧栏切换数据目录。

**文件：**
- 修改：`src/components/layout/TopBar.tsx`、`src/components/command/CommandPalette.tsx`、`src/hooks/useKeyboardShortcuts.ts`
- 修改：`src/hooks/useQuickSearchBridge.ts`(+test)
- 修改：`src/components/layout/Sidebar.tsx`(+test)（切换目录走守卫）、`PromptManagerPage.tsx`（给 `Sidebar` 传 `onSelectSection`）

**接口：** 消费 `requestLeaveEdit`（任务 8）。

**验收标准：**
- [ ] 编辑有改动时，上述 6 个入口都弹确认框；选「不保存」后各自动作照常执行
- [ ] 无改动或只读态时，上述入口行为与改动前一致（现有 `useQuickSearchBridge.test.tsx`、`Sidebar.test.tsx` 通过）
- [ ] Skill 分区（`SkillManagerPage` 自己传的 `onSelectSection`）不受影响

**验证：**
- [ ] 运行：`npm run test -- --run src/hooks src/components/layout src/components/command` — 通过
- [ ] 手工：编辑中按 Cmd+K 选另一条 → 弹确认框

**依赖：** 任务 8 **体量：** S

#### 检查点：任务 7–9 之后
- [ ] 全量测试 + `npm run build` 通过
- [ ] 核心流程：只读 → 编辑 → 改动 → 点别的条 → 确认框三种选择；新建 → 保存 / 取消
- [ ] 人审后再继续

---

### 阶段 3：删除与外部变化

#### 任务 10：删除当前条后选中邻居

**说明：** `DeleteConfirm` 删除成功后，若删的是两栏中正在看的那条：在删除前用 `filteredPrompts` 的 id 列表算出 `pickNeighborAfterRemoval`，删除后调用 `selectAfterRemoval`。网格中删除、或删的不是当前条时行为不变。

**文件：**
- 修改：`src/components/prompt/DeleteConfirm.tsx`
- 新建：`src/components/prompt/DeleteConfirm.test.tsx`

**接口：** 消费 `pickNeighborAfterRemoval`、`selectAfterRemoval`（任务 1）。

**验收标准：**
- [ ] 列表 a,b,c 看 b 时删 b → 选中 c；看 c 时删 c → 选中 b；只剩 a 时删 a → 回到网格
- [ ] 两栏中删除非当前条 → 当前条不变；网格中删除 → 仍在网格

**验证：**
- [ ] 运行：`npm run test -- --run src/components/prompt/DeleteConfirm.test.tsx` — 通过

**依赖：** 任务 4 **体量：** XS

---

#### 任务 11：文件被外部删除

**说明：** `useWorkspaceFileWatcher` 重载后若 `selectedPromptId` 已不存在：只读态 → 用重载前的 `filteredPrompts` 算邻居并 `selectAfterRemoval`，弹 `promptRemovedExternally` 提示；编辑态 → 不切换。`PromptEditForm` 在 `mode==='edit'` 且找不到原 Prompt 时显示 `sourceFileDeleted` 警告条并禁用保存（`editorSaveHandler` 返回 false）。

**文件：**
- 修改：`src/hooks/useWorkspaceFileWatcher.ts`(+test)
- 修改：`src/components/prompt/PromptEditForm.tsx`(+test)
- 修改：`src/i18n/messages.ts`（`sourceFileDeleted`、`promptRemovedExternally`）

**接口：** 消费 `pickNeighborAfterRemoval`、`selectAfterRemoval`、`addToast`。

**验收标准：**
- [ ] 只读态当前条被外部删除 → 选中邻居并弹提示；列表空了回网格
- [ ] 编辑态当前条被外部删除 → 仍在编辑态，表单内容保留，显示警告，保存按钮禁用；「取消」后按只读态规则处理
- [ ] 未选中任何条或网格模式下外部删除 → 不弹提示

**验证：**
- [ ] 运行：`npm run test -- --run src/hooks/useWorkspaceFileWatcher.test.tsx src/components/prompt/PromptEditForm.test.tsx` — 通过
- [ ] 手工：两栏中在 Finder 删除正在看的 .md 文件，观察切换与提示

**依赖：** 任务 8、10 **体量：** S  
**风险：** 中——「取消」后当前条已不存在，`finishEdit()` 要走「选邻居/回网格」而不是停在一个空详情。

---

#### 任务 12：收尾与端到端验收

**说明：** 清理不再引用的 i18n 键；确认图标都在字体子集里；修正文档与代码不一致处；全量验证并按规格逐条手工验收。

**文件：**
- 修改：`src/i18n/messages.ts`（删除无引用旧键，如 `detailPanel`、`noPromptSelected`、`resizeDrawer`——先 grep 确认 `RecycleDetailDrawer` 等未使用）
- 修改：`AGENTS.md`（「核心数据流」第 6 条改为说明有 `useWorkspaceFileWatcher`；交互说明改为两栏）
- 修改：`docs/specs/prompt-split-view.md`（状态改为「已实现」）
- 修改：`CHANGELOG.md`（按现有格式记一条）

**验收标准：**
- [ ] 规格「结论速览」Q1–Q14 与第 4 节 8 条逐条手工走过并勾选
- [ ] 四种语言各切一次，新文案无缺失

**验证：**
- [ ] 运行：`npm run test -- --run` — 全部通过
- [ ] 运行：`npm run type-check && npm run lint && npm run build` — 无错误
- [ ] 运行：`npm run test -- --run src/iconFontAssets.test.ts` — 通过（若新增了图标，先跑 `bash scripts/subset-material-symbols.sh` 和 `verify-subset.py`）

**依赖：** 任务 5、6、9、11 **体量：** S

#### 检查点：全部完成
- [ ] 全量测试、构建通过
- [ ] 手工验收清单全部勾选
- [ ] 人审

---

## 并行建议

- 任务 1、2 可并行。
- 任务 4 完成后，任务 5、6、7、10 互不依赖，可并行（注意 5 和 7 都改 `useKeyboardShortcuts.ts`，并行时需合并冲突）。
- 任务 8 → 9 → 11 须串行（共用 uiStore 的守卫契约）。

## 风险与缓解

| 风险 | 影响 | 缓解 |
|------|------|------|
| 迁移 `CreateModal` 保存逻辑时出回归（改名换 id、懒加载正文覆盖用户输入） | 高 | 任务 7 先迁旧测试跑绿再改 UI；评审焦点表已列出 |
| Esc / 快捷键与编辑器、标签输入、弹窗互相抢 | 中 | 统一在 `useKeyboardShortcuts` 判断；跳过 `defaultPrevented`；任务 8 手工验证 |
| 340px 列表栏里 `FilterTabs` 换行或拥挤 | 低 | 任务 4 手工检查，必要时在列表栏内让筛选按钮可横向滚动 |
| 虚拟列表滚动定位在列数未确定时不准 | 低 | 任务 5 在列数变化后再滚，并用 mock 断言 |
| `toggleDetail` / `modalType` 删除后漏改调用点 | 中 | 每个任务跑 `type-check`；任务 7 用 grep 验收 |

## 未决问题

- **A1 需确认**：网格卡片「⋯ → 分享」改为只弹分享窗、不切换到两栏，可以吗？（现在会顺带打开详情抽屉）

---
title: CSS 盒模型体系：从 display 双类型到居中与工程实践
date: 2026-12-29
category: 前端
tag:
  - CSS
  - 布局
excerpt: 把 display 双类型、三种盒、BFC/IFC、居中方案串成一条完整的 CSS 布局主线，并补齐盒模型本体、包含块、margin 合并、层叠上下文与行盒等缺失环节。
---

# CSS 盒模型体系：从 display 双类型到居中与工程实践

最近把 CSS 布局的零碎知识点拆成了几篇原子笔记。回看时发现，它们其实沿着同一条主线：**浏览器先生成盒 → 决定盒的尺寸 → 把盒放进某种格式化上下文 → 处理间距与对齐 → 落成工程配方**。

本文把这条主线整理成体系，并补齐原先缺失的关键一环 —— **盒模型本体（box-sizing / 包含块）**、**margin 合并的完整规则**、**层叠上下文与格式化上下文的区别**、**行盒与基线的细节**。

## 0. 体系地图

| 层次 | 要回答的问题 | 核心概念 | 对应原子笔记 |
| --- | --- | --- | --- |
| ① 盒生成 | 元素会产生什么盒？ | `display` 外显 / 内显、替换元素、块级与行内级 | [display 的双类型](../notes/css-display-two-values.md) |
| ② 盒尺寸 | 这个盒占多大地方？ | `box-sizing`、四层结构、包含块、`min/max-*`、`aspect-ratio` | **本文 §1、§2**（原笔记缺失，已补全） |
| ③ 三种基础盒 | 块、行内、行内块有何差异？ | `block flow` / `inline flow` / `inline flow-root` | [三种盒特性对比](../notes/css-three-box-types.md) |
| ④ 盒排布 | 盒如何参与布局？ | BFC / IFC / FFC / GFC、浮动、绝对定位、层叠上下文 | [BFC 与 IFC](../notes/css-bfc-ifc.md) + **本文 §4** |
| ⑤ 行盒与间距 | 同行怎么排、margin 怎么算？ | line box、`line-height`、基线、margin 合并 | **本文 §5、§4.3**（补全） |
| ⑥ 对齐 | 怎么把元素放到正中间？ | `text-align`、`margin: auto`、Flex 双轴、Grid `place-items` | [居中对齐完全指南](./css-center-alignment-guide.md) |
| ⑦ 工程落地 | 项目里直接抄什么？ | `border-box`、`flow-root`、`min-width: 0`、`auto-fit` | [最佳实践清单](../notes/css-layout-best-practices.md) |

---

## 1. 盒模型本体：四层结构与 box-sizing

这是整个体系最底下的一层，也是前面四篇笔记都没专门写、却最容易被默认跳过的一块。

### 1.1 从内到外的四层

```text
┌─────────────── margin（外边距，透明，不参与背景） ───────────────┐
│  ┌────────────── border（边框） ──────────────┐               │
│  │  ┌────────── padding（内边距，有背景） ──────┐ │               │
│  │  │  ┌────── content（内容：文字 / 子元素） ──┐ │ │               │
│  │  │  │                                      │ │ │               │
│  │  │  └──────────────────────────────────────┘ │ │               │
│  │  └──────────────────────────────────────────┘ │               │
│  └──────────────────────────────────────────────┘               │
└────────────────────────────────────────────────────────────────┘
```

- `padding` 和 `border` 会填充元素背景；`margin` 始终是透明的。
- `margin` 可以为负，`padding` 和 `border` 不能为负。
- **百分比的 `padding` / `margin`（含上下方向）都相对「包含块的宽度」计算** —— 这条看似反直觉的规则，正是 16:9 视频容器 padding hack 的理论依据（见 §7.7）。

### 1.2 content-box vs border-box

| `box-sizing` | `width` 的含义 | 实际占位宽度 |
| --- | --- | --- |
| `content-box`（默认值） | 仅内容区 | `width + padding-left/right + border-left/right` |
| `border-box` | 内容 + padding + border | 就是 `width` |

```css
.box {
  width: 200px;
  padding: 20px;
  border: 2px solid;
}
/* content-box → 实际 244px；border-box → 实际 200px，内容区只剩 156px */
```

`box-sizing` **不继承**，所以项目里用通配选择器统一重置：

```css
*, *::before, *::after { box-sizing: border-box; }
```

`margin` 永远不计入 `width`，无论哪种盒模型。

### 1.3 尺寸的「软约束」

`width: auto` 会按盒所在上下文自行填满或收缩；而 `min-width` / `max-width` 会反过来约束 `width`。几个常用的内容尺寸关键字：

| 值 | 含义 | 典型用途 |
| --- | --- | --- |
| `min-content` | 不换行前提下的最小宽度（约等于最长单词） | 让容器紧紧包住最短可行内容 |
| `max-content` | 所有内容不换行时的理想宽度 | 长标题禁止折行 |
| `fit-content` | `min(max-content, max(min-content, available))` | 未知宽度时配 `margin-inline: auto` 居中 |

::: tip 为什么 `min-width: 0` 反复出现
Flex 子项默认 `min-width: auto`（自动最小尺寸 ≈ 内容最小宽度），Grid 轨道的 `1fr` 默认最小值也是 `auto`。它们会「死守内容宽度、拒绝收缩」，于是长文本省略号和等分列双双失效。显式写 `min-width: 0` / `minmax(0, 1fr)` 才是真正可收缩。
:::

---

## 2. 包含块（containing block）：百分比与定位的参照系

另一个高频缺失概念。所有百分比尺寸、以及 `absolute` / `fixed` 的定位，都要先回答「相对谁」。

| 元素定位 | 包含块是谁 |
| --- | --- |
| `static` / `relative` | 最近的**块级容器**的内容区（通常是父元素 content box） |
| `absolute` | 最近的祖先中 `position` 不为 `static`，**或**设有 `transform` / `filter` / `perspective` / `contain: layout` / `will-change` 的元素的内边距区 |
| `fixed` | 视口；若祖先有 `transform` / `filter` / `contain: paint` 等，则退化成该祖先（弹窗被裁切的常见原因） |

这解释了两件事：
1. `position: absolute; inset: 0; margin: auto` 居中时，父级必须建立包含块（通常 `position: relative`）；
2. `padding-top: 56.25%` 之所以能撑出 16:9，是因为百分比 padding 相对的是**包含块宽度**，而不是高度（高度的百分比在父级高度未确定时往往失效）。

---

## 3. display 双类型：盒如何被生成

### 3.1 外显 + 内显

现代 CSS 的 `display` 由两个关键字构成：**外显类型**决定它如何参与父级布局，**内显类型**决定它的子元素如何布局。

| display 值 | 外显 | 内显 | 说明 |
| --- | --- | --- | --- |
| `block` | `block` | `flow` | 块级盒，独占一行 |
| `inline` | `inline` | `flow` | 行内盒，同行排布 |
| `inline-block` | `inline` | `flow-root` | 同行排布，内部独立成块 |
| `flow-root` | `block` | `flow-root` | 专门用来创建 BFC，无副作用 |
| `flex` / `inline-flex` | `block` / `inline` | `flex` | 弹性格式化上下文（FFC） |
| `grid` / `inline-grid` | `block` / `inline` | `grid` | 网格格式化上下文（GFC） |
| `list-item` | `block` | `flow` | 块级盒 + 列表标记 |
| `table` / `inline-table` | `block` / `inline` | `table` | 表格布局 |
| `contents` | 无 | 无 | **自身不生成盒**，子元素直接上提到父级布局 |
| `none` | 无 | 无 | 不生成盒，也不占据空间 |

HTML 标签的「块级 / 行内」只是 UA 默认样式表的历史叫法，真正决定布局的是 `display`。

### 3.2 三种「隐藏」的区别

| 写法 | 是否生成盒 | 占空间 | 事件 / 读屏 |
| --- | --- | --- | --- |
| `display: none` | ❌ | ❌ | 不可交互，读屏不可见 |
| `visibility: hidden` | ✅ | ✅ | 不可交互，读屏不可见；子元素可设 `visible` 反显 |
| `opacity: 0` | ✅ | ✅ | **仍可交互**（除非加 `pointer-events: none`） |

`display: contents` 常用于让 wrapper 不干扰 Grid / Flex 布局，但历史上部分浏览器对它的无障碍树支持有缺陷，用于语义化容器时要谨慎。

---

## 4. 三种基础盒：block / inline / inline-block

| 特性 | `block` | `inline` | `inline-block` |
| --- | --- | --- | --- |
| 同行排布 | ❌ | ✅ | ✅ |
| `width` / `height` | ✅ | ❌ 无效 | ✅ |
| 上下 `margin` | ✅ | ❌ 不占位 | ✅ |
| 左右 `margin` / `padding` | ✅ | ✅ | ✅ |
| 上下 `padding` / `border` | ✅ 撑开布局 | 视觉溢出但不撑开行盒 | ✅ 撑开布局 |
| 格式化上下文 | 参与上级 BFC | 参与上级 IFC | `inline flow-root`，内部独立成块 |

- **`inline` 为什么「上下边距不生效」**：非替换行内盒的尺寸由内容决定；上下 `margin` 不参与行盒高度计算，上下 `padding/border` 会绘制但也不撑开行盒，可能盖住上下行文字。
- **替换元素特例**：`<img>` / `<video>` / `<iframe>` 在 UA 样式表中是 `inline`，但因为有**固有尺寸**，`width/height` 立即生效；而 `<button>` / `<input>` 默认本就是 `inline-block`，两者结果相似、机制不同。
- **`inline-block` 的两个坑**：① 默认 `vertical-align: baseline` 为下伸部留出空间，导致底部 4~5px 缝隙，可用父级 `display: flex`、`vertical-align: middle`、`font-size: 0` 等化解；② 标签间的换行/空格会渲染成真实空白字符，产生额外间隙。

完整代码与选择指南见 [block / inline / inline-block 三种盒特性对比](../notes/css-three-box-types.md)。

---

## 5. 盒排布：格式化上下文、定位与层叠

### 5.1 三种定位方案

常规流（normal flow）之外还有浮动与绝对定位，三者共同决定盒的位置：

| 方案 | 机制 | 关键性质 |
| --- | --- | --- |
| 常规流 | BFC / IFC（+ Flex 的 FFC、Grid 的 GFC） | 盒按顺序排布，参与 margin 合并（仅块级、同 BFC） |
| 浮动 | `float: left / right` | 脱离常规流但仍影响行盒，自身建立独立格式化上下文 |
| 绝对定位 | `position: absolute / fixed` | 完全脱离常规流，相对包含块定位，不占原空间 |

### 5.2 BFC / IFC / FFC / GFC 对照

| 上下文 | 由谁建立 | 内部规则 |
| --- | --- | --- |
| **BFC** 块级格式化上下文 | `display: flow-root`、`overflow` 非 `visible/clip`、`float` 非 `none`、`position: absolute/fixed`、`inline-block`、`table-cell` 等 | 块级盒垂直堆叠；同 BFC 内相邻垂直 margin 合并；不与浮动重叠；高度计算包含内部浮动 |
| **IFC** 行内格式化上下文 | 块级容器内含行内级内容 | 行内盒组成行盒；`line-height` 与基线决定行高；文字环绕浮动发生于此 |
| **FFC** 弹性格式化上下文 | `display: flex / inline-flex` | 主轴 / 交叉轴分配空间，子项 margin 不合并 |
| **GFC** 网格格式化上下文 | `display: grid / inline-grid` | 二维轨道分配空间，子项 margin 不合并 |

创建 BFC 的正确姿势是 `display: flow-root` —— 唯一无副作用的方式。`overflow: hidden` 虽然也能建 BFC，却会裁掉 tooltip、浮层与阴影。

::: warning 两个容易说错的点
1. `display: flex / grid` 严格说建立的是 **FFC / GFC**，不是 BFC，但同样隔离 margin 合并与浮动，面试中常被并列讨论。
2. `overflow: clip` **不会**创建 BFC（它只裁剪不产生滚动容器），和 `hidden / auto / scroll` 不同。
:::

### 5.3 margin 合并的完整规则（补全）

前面笔记只提了「BFC 内相邻盒垂直 margin 合并」，这里补齐全部三类场景：

| 场景 | 表现 | 破解 |
| --- | --- | --- |
| 相邻兄弟 | 上元素的 `margin-bottom` 与下元素的 `margin-top` 取较大值 | `display: flex/grid`、`flow-root` 包裹其中一个、或用 `gap` |
| 父子穿透 | 父级无 border/padding/BFC 时，首子的 `margin-top` 会「穿透」到父级外 | 父级 `display: flow-root` 或加 `padding` / `border` |
| 空块自身 | 空块没有内容、border、padding、高度时，上下 margin 合并为一个 | 给最小高度或建立 BFC |

**不合并的情况**：行内盒、浮动盒、绝对定位盒、Flex / Grid 子项、以及不同 BFC 之间。

### 5.4 层叠上下文 vs 格式化上下文（补全）

这两个概念名字像、却管完全不同的事：

| | 格式化上下文（BFC / IFC / …） | 层叠上下文（stacking context） |
| --- | --- | --- |
| 管什么 | **几何**：盒怎么排、margin 合不合 | **绘制顺序**：谁盖在谁上面 |
| 典型触发 | `flow-root`、`overflow: hidden`、`flex`、`grid` | `position` + `z-index`、`opacity < 1`、`transform`、`filter`、`isolation: isolate`、`contain: paint` |

> 常见事故：`opacity: 0.9` 或 `transform: translateX(0)` 会悄悄创建层叠上下文，把子元素 `z-index: 9999` 困在父级层级里 —— 调高 z-index 也盖不住外面的元素。此时应检查父级是否意外创建了层叠上下文，而不是继续加大 z-index。

更多 BFC / IFC 细节见 [BFC 与 IFC：常规流的两种格式化上下文](../notes/css-bfc-ifc.md)。

---

## 6. 行盒、基线与文字排布（补全）

IFC 里真正决定「一行有多高」的不是单个元素，而是**行盒（line box）**：

1. 行内级内容生成行内盒（inline box），同一行的行内盒被包进一个行盒；放不下时自动折行。
2. 每个行盒还隐含一个由父元素 `font` / `line-height` 决定的 **strut**（无名行内盒），它决定了行盒的最小高度。
3. 行内盒默认按 `vertical-align: baseline` 对齐。基线要为字母下伸部（descender，如 `g / y / p`）预留空间 —— 这就是 `inline-block` 底部 4~5px 缝隙的来源。
4. `line-height` 推荐写**无单位数值**（如 `1.6`）：它会把系数继承给子元素，再按子元素自身 `font-size` 重算；写 `1.6em` 或 `160%` 则是先算成固定长度再继承，字号变化时容易行距失配。
5. 浮动盒会挤压同一 BFC 内后续 IFC 的行盒宽度，文字因此沿浮动元素边缘环绕；若想让整块文字避开浮动，把文字容器变成 BFC。

---

## 7. 居中对齐

居中作为体系中的独立一环，已单独成文：[CSS 居中对齐完全指南：7 类场景、边界条件与常见坑](./css-center-alignment-guide.md)。

这里只留一条主线：行内内容靠 `text-align`，定宽块级靠 `margin: 0 auto`，任意元素首选 Flex 双轴 `align-items + justify-content`（Grid 下可简写为 `place-items: center`），绝对定位则按尺寸是否已知选 `inset: 0; margin: auto` 或 `50% + translate(-50%, -50%)`。特别注意 `place-items` 在 Flex 容器中不能完成水平居中。

---

## 8. 工程落地：七条可直接抄的配方

```css
/* 1. 全局盒模型统一 */
*, *::before, *::after { box-sizing: border-box; }

/* 2. 清浮动 / 防 margin 穿透：flow-root 优先 */
.clearfix { display: flow-root; }

/* 3. 圣杯布局：两侧固定 + 中间自适应 */
.layout { display: flex; }
.layout .aside { flex: 0 0 200px; }
.layout .main  { flex: 1 1 0%; min-width: 0; }

/* 4. 响应式卡片网格：无媒体查询 */
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }

/* 5. Flex 内文本省略：min-width: 0 是前提 */
.ellipsis {
  flex: 1; min-width: 0;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}

/* 6. 居中三连 */
.center { display: flex; align-items: center; justify-content: center; }

/* 7. 16:9 视频容器（现代写法可直接用 aspect-ratio: 16 / 9） */
.video { position: relative; padding-top: 56.25%; }
.video > iframe { position: absolute; inset: 0; width: 100%; height: 100%; }
```

逐条原理与检查清单见 [CSS 布局最佳实践与工程落地清单](../notes/css-layout-best-practices.md)；`auto-fit` 与 `auto-fill` 的区别见 [CSS Grid 的 auto-fit 和 auto-fill 到底什么区别](../notes/css-grid-autofit-autofill.md)，Grid 版圣杯布局见 [用 CSS Grid 写响应式布局的清单](./css-grid-layout-checklist.md)。

---

## 9. 面试速查

- **`box-sizing` 默认值是什么？** `content-box`；`border-box` 让声明宽度包含 padding 与 border，不含 margin。
- **`display: none` / `visibility: hidden` / `opacity: 0` 区别？** 是否生成盒、是否占位、是否能响应事件，见 §3.2。
- **为什么 `inline` 设了 `width` 没用、上下 padding 却不撑开行盒？** 非替换行内盒尺寸由内容决定，上下 padding/margin 不参与行盒高度，见 §4。
- **什么是 BFC？怎么创建？** 独立块级格式化上下文，推荐 `display: flow-root`；可清浮动、隔 margin、避浮动，见 §5.2、§5.3。
- **margin 合并有哪些场景？** 相邻兄弟、父子穿透、空块自身；仅同 BFC 内常规流块级盒的垂直 margin，见 §5.3。
- **为什么省略号不生效？** Flex 子项默认 `min-width: auto`，需补 `min-width: 0`；四件套 `overflow: hidden; text-overflow: ellipsis; white-space: nowrap` 缺一不可。
- **为什么 `z-index` 拉满还是被盖住？** 父级创建了层叠上下文（`opacity`、`transform`、`isolation` 等），子级 z-index 只在父级内部比较，见 §5.4。
- **`padding-top: 56.25%` 为什么能撑出 16:9？** 百分比 padding 相对包含块**宽度**计算，56.25% = 9 / 16，见 §1.1、§2。

---

## 相关原子笔记

- [display 的双类型：外显 + 内显](../notes/css-display-two-values.md)
- [block / inline / inline-block 三种盒特性对比](../notes/css-three-box-types.md)
- [BFC 与 IFC：常规流的两种格式化上下文](../notes/css-bfc-ifc.md)
- [CSS 居中对齐总表（面试直接背）](../notes/css-center-alignment.md)
- [CSS 布局最佳实践与工程落地清单](../notes/css-layout-best-practices.md)

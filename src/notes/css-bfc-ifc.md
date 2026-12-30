---
title: BFC 与 IFC：常规流的两种格式化上下文
date: 2026-12-29
category: 前端
tag:
  - CSS
  - 原子笔记
excerpt: 常规流（normal flow）只有 BFC 与 IFC 两种格式化上下文：BFC 决定块级盒的垂直堆叠、margin 合并与浮动隔离，IFC 决定行盒、基线对齐与文字环绕浮动。
---

## 一句话

常规流里的每个盒都属于某一种**格式化上下文**：**BFC**（块级格式化上下文）管「块怎么堆、margin 合不合、会不会撞上浮动」，**IFC**（行内格式化上下文）管「一行怎么排、基线怎么对、文字怎么绕开浮动」。

## BFC vs IFC

| | BFC（块级格式化上下文） | IFC（行内格式化上下文） |
| --- | --- | --- |
| 排布方式 | 块级盒**垂直堆叠** | 行内内容生成**行盒（line box）**，同行排布 |
| 尺寸与对齐 | 内部相邻盒的**垂直 margin 合并** | 行高由 `line-height` 与**基线对齐**共同决定 |
| 与浮动的关系 | **不与浮动元素重叠**；计算高度时**包含内部浮动**（清浮动的原理） | **文字环绕浮动元素**就发生在这里 |
| 典型场景 | 清浮动、隔离 margin、自适应两栏 | 图文混排、行内元素垂直对齐 |

> 补充：`flex` / `grid` 建立的是独立的 flex / grid 格式化上下文（FFC / GFC），已不属于常规流；`position: absolute / fixed` 同样会脱离常规流并独立出格式化上下文。

## 创建 BFC 的方式（面试常问）

```css
display: flow-root;              /* ✅ 唯一无副作用的新方式（推荐） */
overflow: hidden;               /* ⚠️ 会裁掉浮层 / tooltip / 阴影 */
display: flex / grid;           /* 子项之间不合并 margin */
position: absolute / fixed;     /* 脱离常规流，隐式建立独立格式化上下文 */
float: left / right;            /* 浮动自身建立 BFC */
```

| 方式 | 说明 | 副作用 / 注意 |
| --- | --- | --- |
| `display: flow-root` | CSS 专为创建 BFC 设计的值 | **无副作用，首选** |
| `overflow: hidden` / `auto` / `scroll` | 传统「清浮动」写法（`overflow` 非 `visible`） | 会裁切溢出的浮层、tooltip、阴影；`auto` 还可能冒出滚动条 |
| `display: flex` / `grid` | 子项之间 margin 不合并，也能隔离浮动 | 严格说是 FFC / GFC，且会改变子项布局方式 |
| `position: absolute` / `fixed` | 脱离文档流，内容独立成块 | 父级失去该元素高度 |
| `float: left` / `right` | 浮动元素自身建立 BFC | 元素本身变为浮动，影响周围排布 |
| `display: inline-block` / `table-cell` | 也能建立独立格式化上下文 | 会改变外显类型，可能带来基线缝隙 |

## BFC 能解决什么

1. **清除浮动（解决父级高度塌陷）**：BFC 计算高度时会把内部浮动子元素算进去，不需要额外加空 `<div style="clear:both">`。

```css
.parent { display: flow-root; }
.child  { float: left; }
```

2. **阻止相邻块的垂直 margin 合并**：只有**同一个 BFC 内**的相邻块级盒才会折叠 margin；把元素放进不同 BFC，上下 margin 就各自生效。

3. **避免与浮动元素重叠（自适应两栏）**：BFC 区域不会与浮动盒重叠，左侧定宽浮动后，右侧设为 `display: flow-root` 即可自动占满剩余宽度，不必写 `margin-left`。

```css
.left  { float: left; width: 200px; }
.right { display: flow-root; }
```

4. **阻止文字环绕浮动**：行盒环绕浮动发生在 IFC；把文字容器变成 BFC，整块内容会避开浮动元素而非贴着它排字。

## IFC 的三个关键细节

- 行内元素生成**行内盒（inline box）**，同一行的行内盒被包进一个**行盒（line box）**；行盒高度由其中行内盒的高度与 `line-height` 决定，一行放不下时会自动折成新行。
- 行内盒按 `vertical-align`（默认 `baseline`）对齐；基线对齐要为字母下伸部（descender）预留空间 —— 这正是 `inline-block` 底部 4~5px 缝隙的成因。
- 浮动盒会挤压同一 BFC 内后续 IFC 的行盒宽度，于是文字沿着浮动元素的边缘排布，形成「文字环绕」。

> 记忆锚点：**BFC 管块、管合并、管隔离；IFC 管行、管基线、管环绕。** 需要新建 BFC 时，先想 `display: flow-root`。

## 相关笔记

- [display 的双类型：外显 + 内显](./css-display-two-values.md)
- [block / inline / inline-block 三种盒特性对比](./css-three-box-types.md)
- [CSS 盒模型体系：从 display 双类型到居中与工程实践](../posts/css-box-model-system.md)

---
title: block / inline / inline-block 三种盒特性对比
date: 2026-12-29
category: 前端
tag:
  - CSS
  - 原子笔记
excerpt: inline 同行排布但 width/height 与上下 margin 无效、上下 padding 不撑开行盒；inline-block 兼有同行排布和完整的盒尺寸控制，代价是基线缝隙与空白间隙。
---

## 一句话

`block` 独占一行但尺寸与内外边距全生效；`inline` 能同行排布，却忽略 `width/height` 和上下 `margin`，上下 `padding` 只是视觉溢出而不撑开行盒；`inline-block` 则兼得「同行排布」与「完整盒模型」。

## 特性对照表

| 特性 | `block` | `inline` | `inline-block` |
| --- | --- | --- | --- |
| 同行排布 | ❌ 独占一行 | ✅ | ✅ |
| `width` / `height` | ✅ | ❌ 无效 | ✅ |
| 上下 `margin` | ✅ | ❌ 不占位 | ✅ |
| 左右 `margin` / `padding` | ✅ | ✅ | ✅ |
| 上下 `padding` / `border` | ✅ 撑开布局 | 视觉溢出但不撑开行盒 | ✅ 撑开布局 |
| 建立格式化上下文 | 参与上级 BFC | 参与上级 IFC | `inline flow-root`：自身在 IFC 中同行，内部独立成块 |
| 常见元素 | `div` / `p` / `h1` | `span` / `a` / `strong` | `img` / `button` / `input` |

## 为什么 inline 的上下边距「不生效」

按 [display 的双类型](./css-display-two-values.md) 拆解，三者的本质分别是 `block flow`、`inline flow`、`inline flow-root`：

- **`width/height`**：只对块级盒和 *atomic inline-level* 盒（含 `inline-block` 与替换元素）生效；非替换的 `inline` 盒尺寸由内容决定，设了也白设。
- **上下 `margin`**：不参与行盒（line box）高度计算，所以既不会被上下内容推开，也不会把上下行挤走；水平方向则完全生效。
- **上下 `padding` / `border`**：**会被绘制出来**（背景和边框看得见），但不增加行盒高度，于是可能盖住上下行的文字 —— 这就是「视觉溢出但不撑开行盒」。
- **`inline-block`**：外显仍是 `inline`（所以能和文字同行），内显却是 `flow-root`（内部独立成块），因此宽高、上下 `margin/padding` 全部按块级规则生效。

用同一组样式作用于三个盒，效果一眼可辨：

```css
.box {
  width: 120px;
  height: 40px;
  padding: 10px;
  margin: 10px;
  background: #cfc7f5;
}
/* .block 独占一行且尺寸全生效；
   .inline 宽高与上下 margin 消失，padding 上下溢出；
   .inline-block 同行排布且尺寸全生效 */
```

## 两个特例

1. **replaced element**（替换元素，`<img>` / `<video>` / `<iframe>`）在 UA 样式表中是 `inline`，但因为内容来自外部资源、具有**固有尺寸**，`width/height` 立即生效。另外 `<button>` / `<input>` 在浏览器默认样式里其实是 `inline-block` —— 表面上和替换元素一样「同行且能设宽高」，机制却不同。
2. **`inline-block` 底部 4~5px 缝隙不是 bug**：行盒要为字母下伸部（descender）预留基线空间，而 `inline-block` 默认 `vertical-align: baseline`。

## inline-block 的两个经典坑

### 坑 1：底部 4~5px 缝隙

```css
.parent { display: flex; }                 /* ✅ 最推荐：父级直接取消行盒 */
.item   { vertical-align: middle; }        /* 或 top / bottom，避开基线对齐 */

/* 老办法：父级字号归零再给子元素设回字号 */
.parent { font-size: 0; }
.item   { font-size: 14px; }

/* 不需要同行时，索性改成块级 */
.item { display: block; }
```

### 坑 2：标签之间的空白间隙

两个 `inline-block` 之间若存在换行或空格，浏览器会把它渲染成一个空白字符（宽度约 `0.25em`），导致「明明没写 margin 却有间隔」。解法：父级 `display: flex / grid`、父级 `font-size: 0`（子元素重设）、或把标签紧贴写在一起。

## 怎么选

| 场景 | 选择 |
| --- | --- |
| 布局骨架、需要独占一行与完整盒模型 | `block` |
| 行内文字高亮、链接、加粗，不想打断行流 | `inline` |
| 图标 + 文字、按钮组、导航项、同排且要控宽高 | `inline-block`（或直接用 `flex`，更省心） |

> 记忆锚点：想「排在同一行」用 `inline` 系，想「这一行里还要控宽高和上下留白」就升到 `inline-block`；行内对齐与缝隙问题，本质都来自它身处 **IFC**。

## 相关笔记

- [display 的双类型：外显 + 内显](./css-display-two-values.md)
- [BFC 与 IFC：常规流的两种格式化上下文](./css-bfc-ifc.md)
- [CSS 盒模型体系：从 display 双类型到居中与工程实践](../posts/css-box-model-system.md)

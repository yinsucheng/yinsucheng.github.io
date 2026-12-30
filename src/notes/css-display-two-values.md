---
title: display 的双类型：外显 + 内显
date: 2026-12-29
category: 前端
tag:
  - CSS
  - 原子笔记
excerpt: display 由「外显类型」和「内显类型」两个关键字构成：外显决定元素如何参与父级布局，内显决定子元素如何布局；inline-* 只改外显，内显才是内部排列方式的开关。
---

## 一句话

现代 CSS 中 `display` 由两个关键字构成：**外显类型**（元素如何参与父级布局）+ **内显类型**（子元素如何布局）。

- **外显（outer）**：`block` / `inline` —— 这个盒自己在父级里独占一行，还是与兄弟同行排布。
- **内显（inner）**：`flow` / `flow-root` / `flex` / `grid` —— 它的子元素按什么布局上下文排列（另有 `table`、`ruby` 等）。

## 常见单值的双值拆解

| display 值 | 外显 | 内显 | 含义 |
| --- | --- | --- | --- |
| `block` | `block` | `flow` | 块级盒，独占一行 |
| `inline` | `inline` | `flow` | 行内盒，同行排布 |
| `inline-block` | `inline` | `flow-root` | 同行排布，内部是块级上下文 |
| `inline-flex` | `inline` | `flex` | 同行排布，子元素走 flex |
| `inline-grid` | `inline` | `grid` | 同行排布，子元素走 grid |

反过来推也成立：`flex` / `grid` / `flow-root` 这些单值省略了外显，默认都是 `block`：

| 单值写法 | 等价双值 | 说明 |
| --- | --- | --- |
| `flex` | `block flex` | 自身独占一行，子元素走 flex |
| `grid` | `block grid` | 自身独占一行，子元素走 grid |
| `flow-root` | `block flow-root` | 自身独占一行，建立新的块级格式化上下文（BFC） |

## 为什么 inline-block 的内显是 flow-root

`inline` 的内显是 `flow`，行内盒装不下块级子元素（会被拆成匿名块盒，把行打断）。

`inline-block` 把内显换成 `flow-root`：内部是一个**独立的块级格式化上下文**，可以正常放块级内容、包住浮动、不让外边距穿透；而对外仍然是 `inline`，整体作为一个行内盒和兄弟同行排布。

> 记忆锚点：`inline-` 前缀只负责「对外同行」，内显才是「内部怎么排」。想让一个容器同行排布又保留内部布局，就给对应布局加 `inline-` 前缀。

## 双值语法本身已可用

CSS Display Level 3 允许直接写双值，例如：

```css
.badge   { display: inline flow-root; } /* = inline-block */
.toolbar { display: block flex; }       /* = flex */
```

该语法已是 Baseline「广泛可用」（2026-01-21 起；Chrome / Edge 115+、Safari 15+、Firefox 70+）。日常写单值是历史惯性与简洁考虑，读规范或调布局时用双值拆解更清晰。

**结论**：HTML 标签的「块级 / 行内」只是 UA 默认样式表的历史叫法，真正决定布局的是 `display` 双类型。

## 相关笔记

- [block / inline / inline-block 三种盒特性对比](./css-three-box-types.md)
- [BFC 与 IFC：常规流的两种格式化上下文](./css-bfc-ifc.md)
- [CSS 盒模型体系：从 display 双类型到居中与工程实践](../posts/css-box-model-system.md)

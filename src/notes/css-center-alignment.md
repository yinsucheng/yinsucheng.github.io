---
title: CSS 居中对齐总表（面试直接背）
date: 2026-12-29
category: 前端
tag:
  - CSS
  - 原子笔记
excerpt: 按「行内 / 块级 / 任意元素 / 绝对定位定尺寸与不定尺寸 / Flex 单项」分类选居中方案；Flex 用 align-items + justify-content，Grid 一行 place-items 即可。
---

## 一句话

居中没有万能解，先分清**行内还是块级、常规流还是绝对定位、尺寸是否已知**，再挑方案；日常最通用的是 Flex 双轴居中与 Grid `place-items: center`。

## 居中方案总表

| 场景 | 方案 | 关键点 |
| --- | --- | --- |
| 行内元素水平居中 | 父级 `text-align: center` | 作用于行内级内容（文字、`inline`、`inline-block`），对块级子元素无效 |
| 块级元素水平居中 | 自身 `margin: 0 auto`（需定宽） | `width` 不能是 `auto`（或写 `width: fit-content`） |
| 任意元素垂直 + 水平居中（Flex） | 父级 `display: flex; align-items: center; justify-content: center` | 最通用，主轴 / 交叉轴分别控制 |
| 任意元素垂直 + 水平居中（Grid） | 父级 `display: grid; place-items: center` | 一行搞定，`place-items` = `align-items` + `justify-items` |
| 定尺寸绝对定位居中 | 子级 `position: absolute; inset: 0; margin: auto` | 父级需 `position: relative`；子元素需确定宽高 |
| 尺寸不定绝对定位居中 | 子级 `left: 50%; top: 50%; transform: translate(-50%, -50%)` | 父级需 `position: relative`；`translate` 相对**自身**尺寸 |
| Flex 单行内单项居中 | 父 `display: flex` + 子 `margin: auto` | `auto` 外边距吸收剩余空间，优先级高于 `justify-content` |

::: warning 易错点：`display: flex; place-items: center` 并不能水平居中
`place-items` 展开为 `align-items` + `justify-items`，而 **`justify-items` 在 Flex 容器中被忽略**，只有 `align-items: center` 生效，结果只是垂直居中。Flex 请写 `align-items: center; justify-content: center`；想用 `place-items: center` 一行双轴居中，容器必须是 `display: grid`。
:::

## 几个方案的边界条件

- **`text-align: center`**：可继承，能一次居中多行文字与行内盒；想让一个块级盒子被它居中，得先改成 `inline-block` 或 `inline-flex`。
- **`margin: 0 auto`**：要求元素有确定宽度，否则 `auto` 没有可分配空间；宽度未知时可用 `width: fit-content; margin-inline: auto`。
- **`inset: 0; margin: auto`**：四边归零 + 定宽高 + 绝对定位，三者缺一不可；若子元素不设宽高，会被直接拉伸填满包含块。
- **`50% + translate(-50%, -50%)`**：不需要预知尺寸，常用于 tooltip / 弹窗；`transform` 会创建新的层叠上下文，现代写法可用独立的 `translate: -50% -50%`。
- **Flex 子项 `margin: auto`**：会吃掉该轴全部剩余空间，适合「左侧内容 + 右侧按钮」这类推挤布局，比额外加 spacer 元素干净。

> 记忆锚点：**行内用 `text-align`，定宽块用 `margin: 0 auto`，任意元素用 Flex 双轴或 Grid `place-items`，绝对定位看尺寸定不定 —— 定尺寸 `inset:0 + margin:auto`，不定尺寸 `50% + translate(-50%,-50%)`。**

## 相关笔记

- [block / inline / inline-block 三种盒特性对比](./css-three-box-types.md)
- [BFC 与 IFC：常规流的两种格式化上下文](./css-bfc-ifc.md)
- [CSS 布局最佳实践与工程落地清单](./css-layout-best-practices.md)
- [用 CSS Grid 写响应式布局的清单](../posts/css-grid-layout-checklist.md)
- [CSS 盒模型体系：从 display 双类型到居中与工程实践](../posts/css-box-model-system.md)
- [CSS 居中对齐完全指南：7 类场景、边界条件与常见坑](../posts/css-center-alignment-guide.md)

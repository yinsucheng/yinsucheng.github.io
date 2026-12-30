---
title: CSS Grid 的 auto-fit 和 auto-fill 到底什么区别
date: 2025-12-27
category: 前端
tag:
  - CSS
  - Grid
  - 原子笔记
excerpt: 区别只在一件事：列数不够时，auto-fill 会保留空的 grid track，auto-fit 会折叠它们。
---

`repeat(auto-fill, minmax(200px, 1fr))` vs `repeat(auto-fit, minmax(200px, 1fr))`

只有 2 个 item，容器宽度 800px 时：

| 属性 | 行为 |
|---|---|
| `auto-fill` | 生成 4 列（800÷200=4），其中 2 列空着，空列占位 |
| `auto-fit` | 生成 4 列，但空列被折叠，item 拉伸填满 |

**记忆方法**：fill = 把格子填满（空的也留着）；fit = 把内容装进去（空的不留痕迹）。

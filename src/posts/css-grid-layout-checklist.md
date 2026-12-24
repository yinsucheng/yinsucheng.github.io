---
title: 用 CSS Grid 写响应式布局的清单
date: 2024-09-26
category: 前端
tag:
  - CSS
  - 布局
excerpt: 一份可以直接抄的 Grid 布局清单：自适应卡片、圣杯布局、留白节奏与容器查询。
---

# 用 CSS Grid 写响应式布局的清单

Flexbox 负责"一行里的分配"，Grid 负责"整个版面的骨架"。下面前四种写法覆盖了日常 90% 的场景。

## 1. 自适应卡片墙

不用写任何媒体查询，列宽自己会伸缩：

```css
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 16px;
}
```

## 2. 经典圣杯布局

```css
.layout {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr) 240px;
  grid-template-areas: "aside main toc";
  gap: 24px;
}

@media (max-width: 900px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      "main"
      "aside";
  }
}
```

::: tip 为什么用 `minmax(0, 1fr)`
`1fr` 的默认最小值是 `auto`，长英文单词或代码块会把列撑破；写成 `minmax(0, 1fr)` 才真正可收缩。
:::

## 3. 对齐与留白

`gap` 同时替代了原先的 margin 计算，`place-items: center` 一行解决居中：

```css
.hero {
  display: grid;
  place-items: center;
  min-height: 60vh;
}
```

## 4. 容器查询：组件自适应

媒体查询看视口，容器查询看父容器 —— 组件复用时不依赖页面宽度：

```css
.card-wrap {
  container-type: inline-size;
}

@container (min-width: 420px) {
  .card {
    display: flex;
    gap: 12px;
  }
}
```

## 收尾检查

- [x] 列宽用 `minmax()` 而不是固定像素
- [x] 布局切换只改 `grid-template-*`
- [x] 移动端优先，断点从内容出发而不是从设备出发
- [ ] 在真实设备上验一遍（模拟器不算）

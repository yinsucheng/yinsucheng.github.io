---
layout: Graph
title: 关系图
# 归档 / 工具页统一不参与博客体系（与主题自动生成的 /tag/ 等页面同口径）
article: false
index: false
feed: false
sitemap: false
---

全站双链关系图：每个点是一篇正文（文章 / 原子笔记 / 随想），连线来自正文里的站内链接。
数据由构建期扫描 `page.links` 生成，不需要手工维护。

页面本身不写内容，渲染逻辑见 `src/.vuepress/layouts/GraphLayout.vue`。

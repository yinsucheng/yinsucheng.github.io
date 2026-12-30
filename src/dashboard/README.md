---
layout: Dashboard
title: 仪表盘
article: false
index: false
feed: false
sitemap: false
---

写作体检台：双链健康度（零入链 / 零出链 / 被链排行）、待补全清单、标签厚度与最近动向。
数据全部来自 routeMeta，构建期算好，无运行时依赖。

渲染逻辑见 `src/.vuepress/layouts/DashboardLayout.vue`；
命令行侧的同类检查是 `npm run vault:check`（它会顺带查断链）。

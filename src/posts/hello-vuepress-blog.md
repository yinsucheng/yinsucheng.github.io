---
title: 用 VuePress 2 从零搭一个个人博客
date: 2024-11-02
category: 技术
tag:
  - VuePress
  - 博客
sticky: true
star: true
excerpt: 记录这套博客的搭建过程：目录结构、主题配置、文章写法，以及构建与部署的命令。
---

# 用 VuePress 2 从零搭一个个人博客

这套博客由 **VuePress 2** 与 **vuepress-theme-hope v2** 组成，特点是"写 Markdown 就够了"：
文章列表、分类、标签、时间轴、RSS、搜索都由主题插件自动生成。

## 目录结构

```text
Blog
├─ package.json          # 命令与依赖
├─ README.md             # 使用说明
└─ src
   ├─ README.md          # 博客首页（layout: Blog）
   ├─ about/README.md    # 关于页，路由为 /about/
   ├─ posts              # 所有文章都在这里
   └─ .vuepress
      ├─ config.ts       # 站点与主题配置
      ├─ navbar.ts       # 导航栏
      ├─ sidebar.ts      # 侧边栏（默认为 false）
      ├─ styles/index.scss
      └─ public          # 静态资源：logo、头像
```

## 常用命令

```bash
npm run dev     # 本地预览 http://localhost:8080
npm run build   # 产物输出到 src/.vuepress/dist
npm run clean   # 清理缓存
```

::: tip 端口被占用怎么办
`npm run dev -- --port 9527` 可以指定端口，避免和其他项目冲突。
:::

## 写一篇新文章

在 `src/posts` 下新建 `xxx.md`，补上 frontmatter 即可自动进入文章列表：

```yaml
---
title: 文章标题
date: 2024-11-02
category: 技术
tag:
  - VuePress
sticky: false
excerpt: 列表页展示的摘要。
---
```

配置里已经限制了博客的收录范围，只有 `posts/` 下的文件会被当成文章：

```ts
plugins: {
  blog: {
    filter: (page) => Boolean(page.filePathRelative?.startsWith("posts/")),
  },
}
```

## Markdown 增强

主题内置了容器、选项卡、任务列表、图片尺寸等语法：

::: important 重要
`important`、`note`、`tip`、`warning`、`caution`、`info` 六种容器开箱即用。
:::

::: tabs
@tab 任务列表

- [x] 搭建站点
- [x] 写第一篇文章
- [ ] 绑定自己的域名

@tab 选项卡语法

```md
::: tabs
@tab 第一个
内容一
@tab 第二个
内容二
:::
```
:::

**代码选项卡**用来对比同一件事的不同写法：

::: code-tabs
@tab npm
```bash
npm install
npm run build
```

@tab pnpm
```bash
pnpm install
pnpm build
```
:::

## 下一步

1. 把 `config.ts` 里的 `HOSTNAME`、作者信息换成自己的；
2. 需要评论就接 Waline / Giscus；
3. 用 GitHub Actions 推到 Pages，或者丢到任意静态托管。

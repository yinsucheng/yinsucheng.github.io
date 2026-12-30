# 书不尽言 · VuePress 2 个人博客

基于 **VuePress 2** + **vuepress-theme-hope v2** 的个人博客。
写 Markdown 就能发文，文章归档、分类、标签、时间轴、搜索、RSS 友好元数据都由主题自动生成。

## 快速开始

```bash
npm install     # 首次安装依赖
npm run dev     # 本地预览 http://localhost:8080
npm run build   # 构建到 src/.vuepress/dist
npm run clean   # 清理缓存与临时文件
```

需要 Node.js 20+（本项目在 Node 22 上验证通过）。

## 目录结构

```text
Blog
├─ package.json                # 命令与依赖
├─ src
│  ├─ README.md                # 博客首页（layout: Blog）
│  ├─ about/README.md          # 关于页 → /about/
│  ├─ posts/                   # 所有文章都在这里
│  └─ .vuepress
│     ├─ config.ts             # 站点 + 主题配置（主要改这里）
│     ├─ navbar.ts             # 导航栏
│     ├─ sidebar.ts            # 侧边栏（默认 false）
│     ├─ styles/index.scss     # 自定义样式
│     └─ public/               # logo.svg / avatar.svg 等静态资源
└─ .github/workflows/deploy.yml # 推送到 GitHub Pages
```

## 换成你自己的信息

| 改什么 | 文件 |
| --- | --- |
| 站名、描述、部署域名 `HOSTNAME`、作者、页脚 | `src/.vuepress/config.ts` |
| 博主名、头像、简介、社交链接 | `src/.vuepress/config.ts` 的 `blog` 字段 |
| 导航菜单 | `src/.vuepress/navbar.ts` |
| 首页文案与入口卡片 | `src/README.md` |
| 关于页 | `src/about/README.md` |
| 图标 | 替换 `src/.vuepress/public/logo.svg`、`avatar.svg` |
| 首页背景图 | 往 `src/.vuepress/public/hero/` 丢图（jpg / png / webp / avif / svg） |

## 首页全屏背景（hero）

`public/hero/` 是一个素材池：放进去的图片自动进入轮换，删掉即移出，不用改代码。
选图按「当天日期」哈希，同一天的访客看到同一张，刷新也不跳变；
池子为空或图片加载失败时回退到内置墨蓝渐变，不会白屏。

首屏铺满一屏（背景 + 标题 + 下滑按钮），navbar 只在滚过 hero 高度 85% 后淡入。
相关实现：`src/.vuepress/layouts/HomeHeroBg.vue`（背景层）、
`src/.vuepress/layouts/HomeNavReveal.vue`（navbar 显现）、
`src/.vuepress/layouts/BlogLayoutWrapper.vue`（经主题 `heroBg` 插槽注入），
样式在 `src/.vuepress/styles/index.scss` 末尾「首页 hero」一节。

建议素材：横向 ≥1920px、明度偏低或主体在上三分之一，标题压在中部才有对比度。

## 时间长河（/timeline/）

整页时间轴不是列表，而是一条自上而下蜿蜒的河道：每篇是河道上的一点水，
纸签（日期 + 标题）挂在河道凸出的外侧，每年是一处回水湾。
排列沿用主题的「新 → 旧」—— **上方是此刻（最新），下方是源头（最早）**，
往下滚就是溯流而上，水纹也朝着上端的此刻流。

相关实现：`src/.vuepress/layouts/TimelineRiver.vue`，经 `config.ts` 的
`@theme-hope/components/blog/TimelineItems` alias 顶替主题组件 ——
侧栏信息卡里的时间轴是另一个组件（`TimelineList`），仍是原样的紧凑列表。

- 河道形状只改 `TimelineRiver.vue` 顶部那组常量：`AMP` 摆幅、`ROW` 行距、
  `YEAR_ROW` 年份留白、`SOURCE` / `MOUTH` 两端水面。
- 几何在构建期算完（不读 DOM、无 ResizeObserver），窄屏靠 CSS 变量
  `--cx` / `--cw` 把河道收成左侧一条水线，水滴始终严格压在河上。
- 页面主栏为这条河放宽到 940px，见 `styles/index.scss` 的 `:has(.time-river)` 规则。

## 列表页分页（/article/ 与 /thought/）

两个列表页都是分页展示，不再往下堆：文章每页 8 篇（`BlogList.vue` 的 `PAGE_SIZE`），
随想每页 9 条（`ThoughtLayout.vue` 的 `PAGE_SIZE`，正好是三列瀑布流三行）。
分页控件直接复用主题原生的 `Pagination`，所以和分类页 / 标签页长得一样；
当前页同步进地址栏（`?page=2`，可分享、刷新不丢），换标签 / 改关键词 / 换排序会自动回到第 1 页。

相关实现：`src/.vuepress/layouts/usePagination.ts`（两个页面共用的分页逻辑：
当前页、`?page=` 同步、翻页后回滚列表上沿、筛选后回第一页），
分页组件是 `@theme-hope/components/blog/Pagination.js`。
改每页条数只动各布局里的 `PAGE_SIZE`，别在布局里另写一套分页。

## 写一篇新文章

在 `src/posts/` 下新建 `my-post.md`：

```yaml
---
title: 文章标题
date: 2024-12-24
category: 技术          # 支持单个字符串或字符串数组
tag:
  - VuePress
sticky: true            # 置顶，也可写数字控制顺序
star: true              # 加入 /star/ 星标列表
excerpt: 列表页展示的摘要，不写会自动截取正文。
---
```

配置里已把博客收录范围限定在 `posts/`，其他页面（首页、关于页）不会进入文章列表：

```ts
plugins: {
  blog: {
    filter: (page) => Boolean(page.filePathRelative?.startsWith("posts/")),
  },
}
```

## 可选功能

### 评论

把 `config.ts` 里的 `comment: false` 换成对应服务（需要先申请站点 ID）：

```ts
// Giscus（基于 GitHub Discussions）
comment: {
  provider: "Giscus",
  repo: "your-name/your-repo",
  repoId: "R_xxx",
  category: "Announcements",
  categoryId: "DIC_xxx",
},

// 或 Waline
comment: {
  provider: "Waline",
  serverURL: "https://your-waline.vercel.app",
},
```

### 侧边栏

想让文章页左侧出现目录，把 `src/.vuepress/sidebar.ts` 改成：

```ts
export const sidebar: SidebarOptions = {
  "/posts/": "structure",
};
```

### 搜索

已启用 `@vuepress/plugin-slimsearch`（导航栏放大镜或 `Ctrl + K`）。

## 部署

### GitHub Pages（已附 workflow）

1. 仓库 **Settings → Pages → Build and deployment** 选择 **GitHub Actions**；
2. 把默认分支名改成与 `.github/workflows/deploy.yml` 中一致（当前是 `main`）；
3. 直接 push，构建产物 `src/.vuepress/dist` 会被发布。

如果部署地址是 `https://<user>.github.io/<repo>/`，需要在 `src/.vuepress/config.ts` 里补上基础路径：

```ts
export default defineUserConfig({
  base: "/<repo>/",
  // ...
});
```

绑定自定义域名时把 `HOSTNAME` 改成真实域名，`base` 保持 `/`。

### 其他静态托管

`npm run build` 后把 `src/.vuepress/dist` 整个目录上传到 Vercel / Netlify / 对象存储 / Nginx 即可。

## 实现说明（踩过的坑）

1. **搜索插件在构建期报 `ERR_UNKNOWN_FILE_EXTENSION: ".css"`**
   `@vuepress/search-helper` 里有 CSS 引用，SSR 时被外部化后 Node 无法加载。
   已在 `config.ts` 里通过 `viteBundler({ viteOptions: { ssr: { noExternal: ["@vuepress/search-helper"] } } })` 解决。

2. **多出来的 `/posts/` 页面**
   theme-hope 的「自动目录」插件会为每个目录生成 Catalog 页。博客已有 `/article/` 归档，
   因此显式设置 `plugins.catalog: false`。

3. **关于页路由**
   `src/about.md` 会生成 `/about.html`，而导航链接是 `/about/`。
   改成 `src/about/README.md` 后才得到 `/about/`。

## 版本

- vuepress `2.0.0-rc.32`
- vuepress-theme-hope `2.0.0-rc.111`
- @vuepress/plugin-slimsearch `2.0.0-rc.139`

升级主题前先看 [theme-hope v2 文档](https://theme-hope.vuejs.press/v2/zh/)，v2 与 v1 的配置结构差异较大。

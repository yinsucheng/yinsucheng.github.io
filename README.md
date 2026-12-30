# 书不尽言 · VuePress 2 个人博客

基于 **VuePress 2** + **vuepress-theme-hope v2** 的个人博客，按 Obsidian 的用法补齐了双链：
写 Markdown 就能发文，归档、分类、标签、时间轴、搜索、RSS 由主题与插件生成，
反向链接（/graph/ 关系图、/dashboard/ 仪表盘）由构建期的链接图谱自动算出。

## 快速开始

```bash
npm install     # 首次安装依赖
npm run dev     # 本地预览 http://localhost:8080
npm run build   # 构建到 src/.vuepress/dist
npm run clean   # 清理缓存与临时文件

# 写作
npm run new -- note css-containment "CSS 包含块"   # 从模板新建（note / post / thought）
npm run vault:check                               # 笔记体检：断链、孤岛、标签漂移
npm run check                                     # 体检 + 构建
```

需要 Node.js 20+（本项目在 Node 22 上验证通过）。

## 目录结构

```text
Blog
├─ package.json                # 命令与依赖
├─ .obsidian/                  # Obsidian 库配置（链接格式、附件目录、模板/日记指向）
├─ scripts
│  ├─ new.mjs                  # npm run new：从模板新建 note / post / thought
│  └─ vault-check.mjs          # npm run vault:check：断链、孤岛、标签漂移体检
├─ src
│  ├─ README.md                # 博客首页（layout: Blog）
│  ├─ about/README.md          # 关于页 → /about/
│  ├─ posts/                   # 长文 / MOC
│  ├─ notes/                   # 原子笔记（一个概念一张卡片）
│  ├─ thoughts/                # 随想（不进博客体系，只出现在 /thought/）
│  ├─ graph/README.md          # 关系图壳页（layout: Graph）→ /graph/
│  ├─ dashboard/README.md      # 仪表盘壳页（layout: Dashboard）→ /dashboard/
│  └─ .vuepress
│     ├─ config.ts             # 站点 + 主题配置（主要改这里）
│     ├─ navbar.ts             # 导航栏
│     ├─ sidebar.ts            # 侧边栏（只给 /notes/ 开结构树）
│     ├─ searchTokenize.ts     # 中文检索分词（单字 + 二字组）
│     ├─ plugins
│     │  ├─ linkGraph.ts       # 双链数据：routeMeta.links / routeMeta.backlinks
│     │  ├─ drafts.ts          # draft: true 的页面不进构建产物
│     │  └─ obsidianCallouts.ts# > [!tip] 直接发布成主题提示容器
│     ├─ templates             # new.mjs 用的三套骨架
│     ├─ layouts               # 自定义布局与主题组件适配器
│     ├─ styles/index.scss     # 自定义样式
│     └─ public/               # logo / hero 素材池 / img（Obsidian 附件目录）
└─ .github/workflows
   ├─ deploy.yml               # push main → GitHub Pages
   └─ check.yml                # PR → 体检 + 构建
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

命名请一律 ASCII + kebab（`hero-01.jpg`、`hero-02.webp`）：
之前有一批图是搜索引擎直接下载的，文件名带 `&`、`,` 和 `u=…`，
URL 里必须转义、脚本里容易踩坑、来源也查不到。现在这批来源不明，
建议逐步换成自己拍的或有授权的图，并在下面登记一句出处：

| 文件 | 来源 / 授权 |
| --- | --- |
| hero-01 ~ hero-13 | 待登记（历史素材，来源已不可考，替换后请删除对应行） |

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

别手抄 frontmatter，用脚手架（模板在 `src/.vuepress/templates/`）：

```bash
npm run new -- note css-containment "CSS 包含块"     # 原子笔记 → src/notes/
npm run new -- post  2026-review                     # 长文 / MOC → src/posts/
npm run new -- thought 周末想到的事                   # 随想 → src/thoughts/（文件名带日期）
```

手写也可以，骨架如下：

```yaml
---
title: 文章标题
date: 2026-12-30
category: 前端          # 支持单个字符串或字符串数组
tag:
  - CSS                # 只写主题；「原子笔记」这类类型词由目录决定，别写进 tag
excerpt: 列表页展示的摘要，不写会自动截取正文。
sticky: true            # 置顶，也可写数字控制顺序
star: true              # 加入 /star/ 星标列表
draft: true             # 草稿：dev 能预览，构建产物里根本没有这一页
relations: false        # 这一页不显示底部双链面板
---
```

博客收录范围是 `posts/` 与 `notes/`，随想与其它页面不进文章列表；
草稿再叠一层排除，`/atom/` 则按目录自动收原子笔记：

```ts
plugins: {
  blog: {
    filter: (page) =>
      ARTICLE_SCOPE.test(page.filePathRelative ?? "") &&
      page.frontmatter.draft !== true,
    type: [
      { key: "atomic", path: "/atom/", filter: (page) => page.filePathRelative?.startsWith("notes/") },
    ],
  },
}
```

> 文件名以 `_` 或 `.` 开头的 Markdown 会被 VuePress 直接忽略（不生成页面），
> 想放「绝不发布」的素材可以合理利用这条规则。

## 双链、关系图与仪表盘

参照 Obsidian 补的三件事：**链接是运行时资产，不该靠手抄**。

- **反向链接面板**：每篇正文底部自动列出「谁链到了我」和「我链到了谁」
  （`layouts/LinkRelations.vue`，经 `@theme-hope/components/base/PageNav` 的 alias 挂在翻页之前）。
  正文里只保留作者精选的「体系地图」表（那是 MOC 的取舍），纯罗列的「相关阅读」不必再双向维护。
- **关系图 `/graph/`**：`layouts/GraphLayout.vue`，力导向布局自己算（不引 d3），
  节点半径按度、颜色按类型，支持 1 / 2 跳邻域、搜索高亮、拖动、双击打开；
  文章底部「在关系图中定位」带 `?focus=` 直接聚焦。
- **仪表盘 `/dashboard/`**：零入链（孤岛）、零出链、被链排行、待补全、标签厚度、本月新增，
  外加从这些数据里长出来的「下一步」建议。相当于把 Dataview 的常用查询固化成页面。

数据只有一份，构建期算好（`src/.vuepress/plugins/linkGraph.ts`）：
VuePress 渲染正文时已把每条站内链接解析成 `{ raw, relative, absolute }` 挂在 `page.links`，
插件据此建正/反向索引，写进 `routeMeta.links` 与 `routeMeta.backlinks`，
客户端经 `useRoutes()` 读取——与随想页 `thoughtPages.ts` 同一条通路，没有临时文件、没有运行时依赖。

`npm run vault:check` 是同一份口径的命令行版：断链、Obsidian 式 `[[wikilink]]`
（VuePress 不解析，会原样输出，所以直接算错误）、孤岛、零出链、标签撞名与「只出现过一次」的薄标签。
PR 上由 `.github/workflows/check.yml` 跑，断链会直接红。

## 在 Obsidian 里打开这个仓库

仓库本身就是 vault（`.obsidian/` 已入库，只有 `workspace.json` 这类界面状态被忽略）：

| 配置 | 值 | 为什么 |
| --- | --- | --- |
| `useMarkdownLinks` | `true` | 标准 `[标题](./x.md)`，Obsidian 与 VuePress 都认，不必引入 `[[wikilink]]` |
| `newLinkFormat` | `relative` | 链接随文件移动仍然有效，Git diff 也好看 |
| `attachmentFolderPath` | `src/.vuepress/public/img` | 粘贴的截图直接落在会被发布的目录；`.gitignore` 里 `attachments/` 只是聊天临时区，别往那儿放要发布的图 |
| `userIgnoreFilters` | `src/.vuepress/`、`node_modules/`、`attachments/` 等 | 构建产物不进搜索与图谱 |
| Templates / Daily notes | 指向 `src/.vuepress/templates/` 与 `src/thoughts/` | 与 `npm run new` 用同一套骨架 |

站点侧配合做了三件事，让「在 Obsidian 写的东西」不必回头加工：

1. **Callout**：`> [!tip] 标题`、`> [!note]- 可折叠` 直接渲染成主题提示容器
   （`plugins/obsidianCallouts.ts`，插在 blockquote 规则之前，大小写与 GFM 写法一并接管）。
   注意引用体只认带 `>` 的行，空行即结束——否则紧邻的下一个引用块会被卷进来。
2. **图片尺寸标记**：`markdown.obsidianImgSize: true`，`![[fig.png|400]]` 这类写法可用。
3. **正文嵌入**：`markdown.include` 已开，长文里想复用某张原子笔记的「一句话」小节，
   用主题的 include 嵌入而不是复制。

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

当前只给原子笔记开结构树（`/notes/`），文章页保持无侧栏的阅读体验：

```ts
export const sidebar: SidebarOptions = {
  "/notes/": "structure",
  "/": false, // 兜底项，缺了它构建日志会刷三十多行 “missing it's sidebar config”
};
```

想要文章页也有左侧目录，加一行 `"/posts/": "structure"` 即可。

### 搜索

已启用 `@vuepress/plugin-slimsearch`（导航栏放大镜或 `Ctrl + K`），并显式配了三处：

- `hotReload: true`：默认是 `false`，dev 下改完正文搜不到新内容，很容易误判成坏了；
- `indexLocaleOptions["/"].tokenize`：中文按「单字 + 相邻二字组建索引」
  （`src/.vuepress/searchTokenize.ts`）。默认分词按非 word 字符切，整句中文会变成一个超长 token，
  搜「居中」搜不到「……居中对齐完全指南……」；
- `queryHistoryCount` / `resultHistoryCount`：留 8 条历史，翻旧笔记少敲几次字。

### RSS / Atom

`@vuepress/plugin-feed` 已装并打开（`atom.xml` + `rss.xml`），只收 `posts/` 与 `notes/`。
注意插件的 `atom` / `rss` / `json` 三个开关**默认全是 false**，
不显式打开只会看到一句 `No feed output requested, the plugin won't start!`。

## 部署

### 合并前检查（check.yml）

PR 与手动触发会跑 `npm ci → npm run vault:check → npm run build`：
断链、`[[wikilink]]`、标签撞名都会让 CI 直接红，构建坏了也在这一层暴露，
不用等到部署日志里找。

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

4. **插件工厂别多调用一次**
   VuePress 的 PluginFunction 由 core 以 `plugin(app)` 调用（`@vuepress/core`：
   `resolvePluginObject = (app, plugin) => isFunction(plugin) ? plugin(app) : plugin`）。
   所以 `linkGraphPlugin({ scope })` 直接放进 `plugins`，写成 `linkGraphPlugin({ scope })()`
   会传进 undefined，报 `Cannot read properties of undefined (reading 'options')`。

5. **图谱数据要重算，不能只在 `onInitialized` 算一次**
   rc 版没有 `onUpdated` 钩子，dev 下改文件只会重新 init 那一个页；
   `page.links` 常驻在 Page 上，于是插件在 `extendsPage` 里累积「已知页面 + 原始链接」
   并整体重算，改完文件别人的反向链接也跟着变（实测：加一条出链 → 目标页入链 +1，删掉还原）。
   正式构建仍以 `onInitialized` 那轮为准，会先按 `app.pages` 清掉已删除页面的残留。

6. **双链面板挂在 `PageNav` 上**
   `PageContent` 的顺序是 正文 → `PageMeta` → `PageNav`，把 PageNav alias 成
   「双链面板 + 原 PageNav」的 fragment 就落在正文之后、翻页之前，DOM 结构不变。
   适配器里带 `.js` 后缀引用原组件，才能绕开只匹配无后缀写法的 alias。

7. **Callout 的引用体只认带 `>` 的行**
   若把「空行 + 后面还有 `>`」也算进 callout 内部，紧邻的下一个引用块会被卷进来，
   嵌套解析再把同一段 token 产出一遍，表现为正文重复；
   折叠版（`-`）严格输出主题 `details` 容器的写法，类型只留在 `data-type`，
   否则主题的折叠箭头与类型图标会抢同一个 `:before`。

8. **feed 三个开关默认全 false**
   不写 `atom: true, rss: true` 只会得到一句 `No feed output requested, the plugin won't start!`。

9. **`sidebar` 需要兜底项**
   主题按前缀由长到短匹配，匹配不到就 `console.warn("… is missing it's sidebar config.")`；
   只想给 `/notes/` 开侧栏时补一条 `"/": false`，构建日志才干净。

10. **不存在的 CSS 变量会让整条声明失效**
    theme-hope 提供的是 `--theme-color`、`--vp-c-text`、`--vp-c-text-mute`、`--vp-c-accent`、`--vp-c-border`、
    `--vp-c-divider`、`--vp-c-bg-soft`；**没有** `--vp-c-text-1/2/3`、`--vp-c-brand-1`、`--vp-c-yellow-1`。
    写错不报错，只是整条声明被丢弃：关系图的连线因此变回默认 `stroke: none`（33 条线一条看不见）、
    标签变纯黑（暗色模式下直接消失）。关系图的颜色统一收在 `--graph-c-*` 这层中间变量里，
    换配色只改一处，也不会再手写错变量名。这类问题只在真渲染时暴露，构建与 vitest 都发现不了。

## 版本

- vuepress `2.0.0-rc.32`
- vuepress-theme-hope `2.0.0-rc.111`
- @vuepress/plugin-slimsearch `2.0.0-rc.139`
- @vuepress/plugin-feed `2.0.0-rc.139`

升级主题前先看 [theme-hope v2 文档](https://theme-hope.vuejs.press/v2/zh/)，v2 与 v1 的配置结构差异较大。

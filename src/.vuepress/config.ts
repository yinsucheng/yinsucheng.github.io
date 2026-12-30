import { viteBundler } from "@vuepress/bundler-vite";
import { defineUserConfig } from "vuepress";
import { getDirname, path } from "vuepress/utils";
import { hopeTheme } from "vuepress-theme-hope";

import { navbar } from "./navbar.js";
import { draftsPlugin } from "./plugins/drafts.js";
import { linkGraphPlugin } from "./plugins/linkGraph.js";
import { obsidianCalloutsPlugin } from "./plugins/obsidianCallouts.js";
import { cjkTokenize } from "./searchTokenize.js";
import { sidebar } from "./sidebar.js";

const __dirname = getDirname(import.meta.url);

/**
 * 本项目绝对路径的统一出口：把盘符大小写对齐到「启动 dev/build 时的 cwd 写法」。
 *
 * 为什么必须这么做：Vite 在 Windows 上按 URL 字面量区分模块实例，同一个文件既被写成
 * `E:/…` 又被写成 `e:/…` 时会得到两份互不相干的副本。vuepress 生成到
 * `.temp/internal/*.js` 的导入路径用的是 cwd 的写法（在 `e:\Blog` 下启动就是 `e:/…`），
 * 而 `import.meta.url` 已被 Node 规范化成磁盘真实大小写（`E:/…`）。两份副本意味着两份
 * `@vuepress/plugin-theme-data`：插件在小写副本上 provide 主题数据，我们的布局经
 * `@theme-hope` alias 走大写副本 inject，Symbol 对不上，页面整片空白并报
 * `useThemeLocaleData() is called without provider.`（新增文章重写 .temp 后必现）。
 *
 * 因此：新增 alias / clientConfigFile 等绝对路径时一律走 localPath()，不要直接用
 * path.resolve(__dirname, …)，否则又会在模块图里开出另一套盘符。
 */
const CWD_DRIVE = /^[a-zA-Z](?=[:\\])/.exec(process.cwd())?.[0];

const localPath = (...segments: string[]): string => {
  const resolved = path.resolve(__dirname, ...segments);

  return CWD_DRIVE && resolved[1] === ":" && resolved[0] !== CWD_DRIVE
    ? CWD_DRIVE + resolved.slice(1)
    : resolved;
};

/** 部署域名：绑定自定义域名或上线后请改成真实地址，SEO / sitemap 会用到 */
const HOSTNAME = "https://yinsucheng.github.io/";

/**
 * 正文页口径（相对 src 的路径）：博客收录、关系图、体检脚本共用这一份定义，
 * 免得「进博客但没进图谱」这类两边不一致。随想不进博客，但进图谱。
 */
const ARTICLE_SCOPE = /^(posts|notes)\//;
const GRAPH_SCOPE = /^(posts|notes|thoughts)\//;

export default defineUserConfig({
  lang: "zh-CN",
  title: "书不尽言",
  description: "记录代码、思考与生活",
  head: [["link", { rel: "icon", href: "/logo.png" }]],

  // 注册自定义布局（随想页 ThoughtLayout）
  clientConfigFile: localPath("./client.ts"),

  plugins: [
    // 随想已退出 blog filter，blog 插件不再为其注入 routeMeta；
    // 这里把 frontmatter 的 date/tag/excerpt 复制进 routeMeta，
    // 供 /thought/ 页经 useRoutes() 读取（机制与 blog 注入等同）。
    // 随想不参与分类，因此不搬运 category。
    {
      name: "thought-route-meta",
      extendsPage: (page) => {
        const rel = page.filePathRelative ?? "";
        if (!rel.startsWith("thoughts/")) return;
        const { date, tag, excerpt } = page.frontmatter as {
          date?: unknown;
          tag?: unknown;
          excerpt?: unknown;
        };
        Object.assign(page.routeMeta, { date, tag, excerpt });
      },
    },

    // 双链图谱：把每条站内链接变成 routeMeta.links / routeMeta.backlinks，
    // 文章底部「反向链接」、/graph/ 关系图、/dashboard/ 仪表盘都吃这一份数据。
    // 详见 plugins/linkGraph.ts（数据来自 VuePress 渲染期已解析好的 page.links）。
    linkGraphPlugin({ scope: GRAPH_SCOPE }),

    // 草稿闸门：frontmatter `draft: true` 的页面只在 dev 存在，构建产物里没有它。
    // 主题 rc 版没有 status: draft，所以约定自定，详见 plugins/drafts.ts。
    draftsPlugin(),

    // Obsidian Callout：`> [!tip] 标题` / `> [!note]- 折叠` 直接发布成主题提示容器，
    // 在 Obsidian 里写的笔记不必回头改成 ::: tip
    {
      name: "vault-obsidian-callouts",
      extendsMarkdown: obsidianCalloutsPlugin(),
    },
  ],

  bundler: viteBundler({
    viteOptions: {
      resolve: {
        alias: [
          // 详情页头部信息栏 PageInfo 替换为与列表 meta 同构的组件
          {
            find: /^@theme-hope\/components\/info\/PageInfo$/,
            replacement: localPath("./layouts/PageInfoAdapter.vue"),
          },
          // 主题原生列表项 ArticleItem 替换为统一 ListItem 组件，
          // 使首页 / 分类 / 星标 / 时间轴列表与文章页 1:1 一致
          {
            find: /^@theme-hope\/components\/blog\/ArticleItem$/,
            replacement: localPath("./layouts/ArticleItemAdapter.vue"),
          },
          // 首页文章列表只展示最新 10 条（同样只匹配无后缀引用，
          // 分类 / 标签 / 星标等列表页由适配器原样透传给主题组件）
          {
            find: /^@theme-hope\/components\/blog\/ArticleList$/,
            replacement: localPath("./layouts/ArticleListAdapter.vue"),
          },
          // 标签 / 分类词云：主题的 TagList / CategoryList 全量替换为自定义组件，
          // 侧栏信息卡（vp-blog-infos）与 /tag/、/category/ 归档页顶部都用它渲染词云；
          // InfoList 一并接管，只为把信息卡默认面板设为「标签」。
          // 这些 find 只匹配主题内部「无后缀」的引用，自定义组件里带 .js 后缀的
          // 导入仍指向主题原始实现，据此避免 alias 自引用。
          {
            find: /^@theme-hope\/components\/blog\/InfoList$/,
            replacement: localPath("./layouts/InfoCloudPanel.vue"),
          },
          {
            find: /^@theme-hope\/components\/blog\/TagList$/,
            replacement: localPath("./layouts/TagCloud.vue"),
          },
          {
            find: /^@theme-hope\/components\/blog\/CategoryList$/,
            replacement: localPath("./layouts/CategoryCloud.vue"),
          },
          // 整页时间轴（/timeline/）换成「时间长河」：一条自上而下蜿蜒的河道，
          // 每篇是一个水滴，纸签挂在河道凸出的外侧。
          // 侧栏信息卡里的时间轴用的是 TimelineList（另一组件），不受影响。
          {
            find: /^@theme-hope\/components\/blog\/TimelineItems$/,
            replacement: localPath("./layouts/TimelineRiver.vue"),
          },
          // 详情页底部「上一页 / 下一页」前挂上双链面板（反向链接 / 本文链接）：
          // PageContent 的渲染顺序是 正文 → PageMeta → PageNav，挂在 PageNav 上
          // 正好落在正文之后、翻页之前，组件本身是 fragment，DOM 结构不变。
          {
            find: /^@theme-hope\/components\/base\/PageNav$/,
            replacement: localPath("./layouts/PageNavAdapter.vue"),
          },
          // 与主题内部别名一致，供自定义布局引用主题客户端组件
          {
            find: "@theme-hope",
            replacement: localPath(
              "../../node_modules/vuepress-theme-hope/dist/client",
            ),
          },
        ],
      },
      ssr: {
        // 搜索插件的客户端依赖里有 CSS 引用，需要交给 Vite 处理，
        // 否则 Node 直接以 ESM 加载 `.css` 会报 ERR_UNKNOWN_FILE_EXTENSION
        noExternal: ["@vuepress/search-helper"],
      },
    },
  }),

  theme: hopeTheme({
    hostname: HOSTNAME,

    // 站点作者信息，会显示在文章页信息栏与 SEO 元数据里
    author: {
      name: "书言",
      url: HOSTNAME,
    },

    logo: "/logo.png",
    navbar,
    sidebar,

    // 博主信息：显示在首页与文章列表的作者卡片
    blog: {
      name: "书言",
      avatar: "/logo.png",
      description: "前端开发者，喜欢把复杂的问题写简单。",
      intro: "/about/",
      medias: {
        GitHub: "https://github.com/yinsucheng",
        Gitee: "https://gitee.com/yinsucheng",
        Email: "mailto:yinsucheng@qq.com",
      },
    },

    // 文章页与列表页展示的信息项
    pageInfo: ["Author", "Original", "Date", "Category", "Tag", "ReadingTime"],

    displayFooter: true,
    footer: '以文字记录成长 · 由 <a href="https://vuepress.vuejs.org/">VuePress</a> 驱动',
    copyright: "CC BY-NC-SA 4.0",

    markdown: {
      gfm: true,
      hint: true,
      alert: true,
      tabs: true,
      codeTabs: true,
      align: true,
      sup: true,
      tasklist: true,
      figure: true,
      imgSize: true,
      include: true,
      // Obsidian 的图片尺寸标记：![[fig.png|400]] / ![alt](fig.png =400x300)
      obsidianImgSize: true,
      // 断链检查：写错的站内链接在构建期直接告警，
      // 相当于 Obsidian 编辑器里「未解析链接」的红色提示（外链不查）
      linksCheck: { externals: false },
    },

    plugins: {
      // 博客体系收录 posts/notes；随想（thoughts/）独立成站中站：
      // 不进首页 / 文章 / 星标 / 时间轴 / 分类 / 标签，仅出现在 /thought/ 页
      blog: {
        // 草稿（frontmatter `draft: true`）不进任何列表；
        // 页面本体在构建时被 vault-drafts 插件整体摘掉，见 plugins/drafts.ts
        filter: (page) =>
          ARTICLE_SCOPE.test(page.filePathRelative ?? "") &&
          page.frontmatter.draft !== true,
        excerptLength: 200,
        // 原子笔记独立归档 /atom/：等价 Obsidian 的 saved search。
        // 范围由目录决定，于是 frontmatter 里不再需要「原子笔记」这个类型标签，
        // tag 只用来表达主题，标签云不会被类型词污染。
        type: [
          {
            key: "atomic",
            path: "/atom/",
            filter: (page) => (page.filePathRelative ?? "").startsWith("notes/"),
            frontmatter: () => ({
              title: "原子笔记",
              dir: { index: false },
              index: false,
              article: false,
              feed: false,
              sitemap: false,
            }),
          },
        ],
        // 「博客」（/blog/）与「笔记」（/note/）两类独立归档已移除：
        // posts/ 与 notes/ 统一由 /article/（文章）列表展示，其列表 UI 由同名 Blog 布局分流实现
        // （见 layouts/BlogLayoutWrapper.vue + client.ts）；
        // 随想页为自定义布局页（见 layouts/ThoughtLayout.vue）
      },
      // 自动目录插件会为每个目录生成一个 Catalog 页（例如 /posts/），
      // 站点已有 /article/ 归档页，这里关掉避免重复
      catalog: false,
      // RSS：README 与搭建教程里都写着「自动生成」，实际主题默认是关的，
      // 现在补上（依赖 @vuepress/plugin-feed）。注意插件里 atom / rss / json
      // 三个开关默认全是 false，不显式打开就只会打印
      // 「No feed output requested, the plugin won't start!」。
      // 只收正文：随想与工具页不进订阅源。
      feed: {
        atom: true,
        rss: true,
        filter: ({ filePathRelative, frontmatter }) =>
          frontmatter.feed !== false &&
          ARTICLE_SCOPE.test(filePathRelative ?? ""),
      },
      // 热键沿用默认 Ctrl+K / Ctrl+/；hotReload 必须开，否则 dev 改完正文搜不到新内容。
      // 中文按「单字 + 二字组」建索引，见 searchTokenize.ts
      slimsearch: {
        hotReload: true,
        queryHistoryCount: 8,
        resultHistoryCount: 8,
        indexLocaleOptions: {
          "/": { tokenize: cjkTokenize },
        },
      },
      photoSwipe: true,
      // 如需评论，参考 README 里的 Waline / Giscus 配置后把 false 换成对应对象
      comment: false,
    },
  }),
});

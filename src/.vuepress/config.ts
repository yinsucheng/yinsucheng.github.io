import { viteBundler } from "@vuepress/bundler-vite";
import { defineUserConfig } from "vuepress";
import { getDirname, path } from "vuepress/utils";
import { hopeTheme } from "vuepress-theme-hope";
import { readdirSync } from "node:fs";

import { navbar } from "./navbar.js";
import { sidebar } from "./sidebar.js";
import { relatedPagesPlugin } from "./plugins/relatedPages.js";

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
        const { date, tag, excerpt, draft } = page.frontmatter as {
          date?: unknown;
          tag?: unknown;
          excerpt?: unknown;
          draft?: unknown;
        };
        // draft 照旧注入：随想页读 routeMeta.draft 把草稿从列表里摘掉
        Object.assign(page.routeMeta, { date, tag, excerpt, draft });
      },
    },
    // 长文 ↔ 原子笔记相关推荐（按 tag 交集打分）
    relatedPagesPlugin(),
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
      plugins: [
        // 虚拟模块，构建期枚举 public/hero/ 目录下的图片文件，
        // 避免 HomeHeroBg.vue 使用 import.meta.glob 导致的每张图被二次打包进 assets/。
        {
          name: "hero-pool",
          resolveId(id: string) {
            return id === "virtual:hero-pool" ? id : null;
          },
          load(id: string) {
            if (id !== "virtual:hero-pool") return null;
            const files = readdirSync(
              path.resolve(__dirname, "public/hero"),
            ).filter((f) =>
              /\.(jpg|jpeg|png|webp|avif|svg)$/i.test(f),
            );
            return `export default ${JSON.stringify(files)};\n`;
          },
        },
      ],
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
      tasklist: true,
      figure: true,
      imgSize: true,
      include: true,
    },

    plugins: {
      // 博客体系收录 posts/notes；随想（thoughts/）独立成站中站：
      // 不进首页 / 文章 / 星标 / 时间轴 / 分类 / 标签，仅出现在 /thought/ 页
      blog: {
        filter: (page) =>
          /^(posts|notes)\//.test(page.filePathRelative ?? "") &&
          page.frontmatter.draft !== true,
        excerptLength: 200,
      },
      // 自动目录插件会为每个目录生成一个 Catalog 页（例如 /posts/），
      // 站点已有 /article/ 归档页，这里关掉避免重复
      catalog: false,
      slimsearch: true,
      photoSwipe: true,
      // RSS / Atom feed
      feed: {
        hostname: HOSTNAME,
        icon: "/logo.svg",
        atom: true,
      },
      comment: false,
    },
  }),
});

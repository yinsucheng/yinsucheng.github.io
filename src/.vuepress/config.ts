import { viteBundler } from "@vuepress/bundler-vite";
import { defineUserConfig } from "vuepress";
import { getDirname, path } from "vuepress/utils";
import { hopeTheme } from "vuepress-theme-hope";

import { navbar } from "./navbar.js";
import { sidebar } from "./sidebar.js";

const __dirname = getDirname(import.meta.url);

/** 部署域名：绑定自定义域名或上线后请改成真实地址，SEO / sitemap 会用到 */
const HOSTNAME = "https://yinsucheng.github.io/";

export default defineUserConfig({
  lang: "zh-CN",
  title: "书不尽言",
  description: "记录代码、思考与生活",
  head: [["link", { rel: "icon", href: "/logo.png" }]],

  // 注册自定义布局（随想页 ThoughtLayout）
  clientConfigFile: path.resolve(__dirname, "./client.ts"),

  plugins: [
    // 随想已退出 blog filter，blog 插件不再为其注入 routeMeta；
    // 这里把 frontmatter 的 date/category/tag/excerpt 复制进 routeMeta，
    // 供 /thought/ 页经 useRoutes() 读取（机制与 blog 注入等同）
    {
      name: "thought-route-meta",
      extendsPage: (page) => {
        const rel = page.filePathRelative ?? "";
        if (!rel.startsWith("thoughts/")) return;
        const { date, category, tag, excerpt } = page.frontmatter as {
          date?: unknown;
          category?: unknown;
          tag?: unknown;
          excerpt?: unknown;
        };
        Object.assign(page.routeMeta, { date, category, tag, excerpt });
      },
    },
  ],

  bundler: viteBundler({
    viteOptions: {
      resolve: {
        alias: [
          // 详情页头部信息栏 PageInfo 替换为与列表 meta 同构的组件
          {
            find: /^@theme-hope\/components\/info\/PageInfo$/,
            replacement: path.resolve(
              __dirname,
              "./layouts/PageInfoAdapter.vue",
            ),
          },
          // 主题原生列表项 ArticleItem 替换为统一 ListItem 组件，
          // 使首页 / 分类 / 星标 / 时间轴列表与文章页 1:1 一致
          {
            find: /^@theme-hope\/components\/blog\/ArticleItem$/,
            replacement: path.resolve(
              __dirname,
              "./layouts/ArticleItemAdapter.vue",
            ),
          },
          // 首页文章列表只展示最新 10 条（同样只匹配无后缀引用，
          // 分类 / 标签 / 星标等列表页由适配器原样透传给主题组件）
          {
            find: /^@theme-hope\/components\/blog\/ArticleList$/,
            replacement: path.resolve(
              __dirname,
              "./layouts/ArticleListAdapter.vue",
            ),
          },
          // 信息卡（vp-blog-infos）内的标签 / 分类改用词云：
          // InfoList 负责下发词云开关并把默认面板设为标签，
          // TagList / CategoryList 依据开关分流（信息卡=词云；/tag/ 与 /category/ 归档页=主题原样）。
          // 这三个 find 只匹配主题内部「无后缀」的引用，自定义组件里带 .js 后缀的
          // 导入仍指向主题原始实现，据此避免 alias 自引用。
          {
            find: /^@theme-hope\/components\/blog\/InfoList$/,
            replacement: path.resolve(
              __dirname,
              "./layouts/InfoCloudPanel.vue",
            ),
          },
          {
            find: /^@theme-hope\/components\/blog\/TagList$/,
            replacement: path.resolve(__dirname, "./layouts/TagCloud.vue"),
          },
          {
            find: /^@theme-hope\/components\/blog\/CategoryList$/,
            replacement: path.resolve(
              __dirname,
              "./layouts/CategoryCloud.vue",
            ),
          },
          // 整页时间轴（/timeline/）换成「时间长河」：一条自上而下蜿蜒的河道，
          // 每篇是一个水滴，纸签挂在河道凸出的外侧。
          // 侧栏信息卡里的时间轴用的是 TimelineList（另一组件），不受影响。
          {
            find: /^@theme-hope\/components\/blog\/TimelineItems$/,
            replacement: path.resolve(
              __dirname,
              "./layouts/TimelineRiver.vue",
            ),
          },
          // 与主题内部别名一致，供自定义布局引用主题客户端组件
          {
            find: "@theme-hope",
            replacement: path.resolve(
              __dirname,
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
    },

    plugins: {
      // 博客体系收录 posts/notes；随想（thoughts/）独立成站中站：
      // 不进首页 / 文章 / 星标 / 时间轴 / 分类 / 标签，仅出现在 /thought/ 页
      blog: {
        filter: (page) =>
          /^(posts|notes)\//.test(page.filePathRelative ?? ""),
        excerptLength: 200,
        // 「博客」（/blog/）与「笔记」（/note/）两类独立归档已移除：
        // posts/ 与 notes/ 统一由 /article/（文章）列表展示，其列表 UI 由同名 Blog 布局分流实现
        // （见 layouts/BlogLayoutWrapper.vue + client.ts）；
        // 随想页为自定义布局页（见 layouts/ThoughtLayout.vue）
      },
      // 自动目录插件会为每个目录生成一个 Catalog 页（例如 /posts/），
      // 站点已有 /article/ 归档页，这里关掉避免重复
      catalog: false,
      slimsearch: true,
      photoSwipe: true,
      // 如需评论，参考 README 里的 Waline / Giscus 配置后把 false 换成对应对象
      comment: false,
    },
  }),
});

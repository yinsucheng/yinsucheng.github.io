import { viteBundler } from "@vuepress/bundler-vite";
import { defineUserConfig } from "vuepress";
import { hopeTheme } from "vuepress-theme-hope";

import { navbar } from "./navbar.js";
import { sidebar } from "./sidebar.js";

/** 部署域名：绑定自定义域名或上线后请改成真实地址，SEO / sitemap 会用到 */
const HOSTNAME = "https://yinsucheng.github.io/";

export default defineUserConfig({
  lang: "zh-CN",
  title: "书不尽言",
  description: "记录代码、思考与生活",
  head: [["link", { rel: "icon", href: "/logo.svg" }]],

  bundler: viteBundler({
    viteOptions: {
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

    logo: "/logo.svg",
    navbar,
    sidebar,

    // 博主信息：显示在首页与文章列表的作者卡片
    blog: {
      name: "书言",
      avatar: "/avatar.svg",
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
      // 只有 src/posts 下的文章进入博客列表
      blog: {
        filter: (page) => Boolean(page.filePathRelative?.startsWith("posts/")),
        excerptLength: 200,
      },
      // 自动目录插件会为每个目录生成一个 Catalog 页（例如 /posts/），
      // 博客已有 /article/ 归档页，这里关掉避免重复
      catalog: false,
      slimsearch: true,
      photoSwipe: true,
      // 如需评论，参考 README 里的 Waline / Giscus 配置后把 false 换成对应对象
      comment: false,
    },
  }),
});

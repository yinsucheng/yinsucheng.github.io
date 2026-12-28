import { defineClientConfig } from "vuepress/client";
import AboutLayout from "./layouts/AboutLayout.vue";
import BlogLayoutWrapper from "./layouts/BlogLayoutWrapper.vue";
import LayoutWrapper from "./layouts/LayoutWrapper.vue";
import ThoughtLayout from "./layouts/ThoughtLayout.vue";

export default defineClientConfig({
  layouts: {
    // 同名覆盖主题的 Layout：把页面壳模块图从主题 bundle chunk 切到源码形态，
    // 使 config.ts 的 PageInfo / ArticleItem alias 在 dev 与 build 中全链生效
    Layout: LayoutWrapper,
    // 同名覆盖主题的 Blog 布局：/article/ 渲染自定义列表，其余页面原样转发
    Blog: BlogLayoutWrapper,
    About: AboutLayout,
    Thought: ThoughtLayout,
  },
});

import { defineClientConfig } from "vuepress/client";
import AboutLayout from "./layouts/AboutLayout.vue";
import BlogLayoutWrapper from "./layouts/BlogLayoutWrapper.vue";
import ThoughtLayout from "./layouts/ThoughtLayout.vue";

export default defineClientConfig({
  layouts: {
    // 同名覆盖主题的 Blog 布局：/article/ 与 /blog/ 渲染自定义列表，其余页面原样转发
    Blog: BlogLayoutWrapper,
    About: AboutLayout,
    Thought: ThoughtLayout,
  },
});

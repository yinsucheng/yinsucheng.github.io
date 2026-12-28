<script lang="ts" setup>
import { computed } from "vue";
import { useRoute } from "vue-router";
import { withBase } from "vuepress/client";
import { Blog as ThemeBlog } from "@theme-hope/exports/blog.js";
import { providePageContext } from "./pageContext.js";
import BlogList from "./BlogList.vue";
import HomeHeroBg from "./HomeHeroBg.vue";
import HomeNavReveal from "./HomeNavReveal.vue";

/**
 * 以同名 "Blog" 布局覆盖注册（见 ../client.ts）：
 * - /article/（文章，默认归档）渲染自定义列表（搜索 + 标签筛选）
 * - 首页额外接管主题的 heroBg 插槽换成自适应背景，并挂载 navbar 显现控制
 * - 其余使用该布局的页面（星标 / 时间轴 / 分类 / 标签）原样走主题 Blog 布局
 */

// 无论走哪个分支，先在本层 provide 归档页数据（幂等），
// 避免 SSR 首帧路由未就绪时子分支取不到依赖
providePageContext();

const route = useRoute();

const useCustomList = computed(() => route.path === "/article/");
const isHome = computed(() => route.path === withBase("/"));
</script>

<template>
  <BlogList v-if="useCustomList" />
  <template v-else>
    <HomeNavReveal v-if="isHome" />
    <ThemeBlog>
      <template v-if="isHome" #heroBg>
        <HomeHeroBg />
      </template>
    </ThemeBlog>
  </template>
</template>

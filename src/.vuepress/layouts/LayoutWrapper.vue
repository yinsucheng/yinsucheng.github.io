<script lang="ts" setup>
import { useSlots } from "vue";
import { Layout as ThemeLayout } from "@theme-hope/layouts/base/index.js";
import { providePageContext } from "./pageContext.js";
import RelatedPages from "./RelatedPages.vue";

/**
 * 同名覆盖主题注册的 Layout（见 client.ts）。
 *
 * 主题路由默认指向其 bundle 形态的 chunk 图（PageInfo 等实现被打包进
 * 哈希 chunk，以相对路径互引，Vite alias 无法命中）；而本包装组件经
 * bare specifier（@theme-hope → dist/client）引入主题的源码形态 Layout，
 * 使整棵页面壳模块图切回源码形态 —— config.ts 中针对
 * components/info/PageInfo、components/blog/ArticleItem 的 alias
 * 因此全链可达，与 BlogLayoutWrapper 的手法同源。
 *
 * 主题的 provide 三件套（sidebarItems / blog / darkMode）挂在路由级组件上，
 * base Layout 本体不带，与 AboutLayout 等自定义布局一样自行 provide。
 */
providePageContext();

const slots = useSlots();
</script>

<template>
  <ThemeLayout>
    <!-- 透传使用此 Layout 的父组件插槽（如 pageBottom → RelatedPages） -->
    <template v-for="(_unused, name) in slots" :key="name" #[name]>
      <slot :name="name" />
    </template>
    <!-- 注入相关笔记到 pageBottom -->
    <template #pageBottom>
      <slot name="pageBottom" />
      <RelatedPages />
    </template>
  </ThemeLayout>
</template>

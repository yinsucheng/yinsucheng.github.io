<script lang="ts" setup>
import PageNav from "@theme-hope/components/base/PageNav.js";
import LinkRelations from "./LinkRelations.vue";

/**
 * 主题 PageNav 的替身（经 Vite alias 注入，见 .vuepress/config.ts）。
 *
 * PageContent 的渲染顺序是 MarkdownContent → PageMeta → PageNav，
 * 双链面板挂在这里就正好落在「正文之后、上一页/下一页之前」。
 *
 * 两个根节点是刻意的 fragment：DOM 上仍是两个平级兄弟，
 * 主题的 .vp-page-nav 选择器与间距完全不受影响。
 * 与 PageInfoAdapter / ArticleItemAdapter 同一套路：
 * 带 `.js` 后缀引用主题原实现，避开只匹配无后缀写法的 alias。
 */
</script>

<template>
  <LinkRelations />
  <PageNav />
</template>

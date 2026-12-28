<script lang="ts" setup>
import { computed } from "vue";
import { useRoute } from "vuepress/client";
// 带 `.js` 后缀引用主题原组件：config.ts 中指向本文件的精确 alias 只匹配
// 无后缀写法，因此这里拿到的是主题原实现，不会自我循环。
import ArticleList from "@theme-hope/components/blog/ArticleList.js";
import { HOME_LIST_LIMIT } from "./listItemUtils.js";

/**
 * 主题 ArticleList 的替身（经 Vite alias 注入，见 .vuepress/config.ts）。
 *
 * 首页只保留最新 HOME_LIST_LIMIT 条：博客插件构建期已按「置顶 + 日期倒序」
 * 排好序，取前 N 条即最新 N 条；条数不超过每页上限后主题分页组件自动隐藏，
 * 其余文章由导航栏「文章」(/article/) 承载。分类 / 标签 / 星标等列表页原样透传。
 */

interface ArticleEntry {
  info: Record<string, unknown>;
  path: string;
}

const props = defineProps<{ items: ArticleEntry[] }>();

const route = useRoute();

const isHome = computed(() => route.path === "/");

const displayItems = computed<ArticleEntry[]>(() =>
  isHome.value ? props.items.slice(0, HOME_LIST_LIMIT) : props.items,
);
</script>

<template>
  <ArticleList :items="displayItems">
    <template v-for="(_, name) in $slots" #[name]="slotData">
      <slot :name="name" v-bind="slotData ?? {}" />
    </template>
  </ArticleList>
</template>

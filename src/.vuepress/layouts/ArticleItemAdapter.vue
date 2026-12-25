<script lang="ts" setup>
import { computed } from "vue";
import ListItem from "./ListItem.vue";
import {
  asArray,
  kindOf,
  type ListItemData,
} from "./listItemUtils.js";

/**
 * 主题原生 ArticleItem 的替身（经 Vite alias 注入，见 .vuepress/config.ts）。
 * 接收主题 ArticleList 传入的 { info, path }，转成统一 ListItemData 后
 * 渲染与文章页完全一致的列表项。
 */
const props = defineProps<{
  info: Record<string, unknown>;
  path: string;
}>();

const item = computed<ListItemData>(() => ({
  path: props.path,
  title: String(props.info.title ?? ""),
  date: Number(props.info.date ?? 0),
  excerpt: String(props.info.excerpt ?? ""),
  kind: kindOf(props.path),
  categories: asArray(props.info.category),
  tags: asArray(props.info.tag),
  minutes: Number(
    (props.info.readingTime as { minutes?: number } | undefined)?.minutes ?? 0,
  ),
  sticky: Boolean(props.info.sticky),
}));
</script>

<template>
  <ListItem :item="item" />
</template>

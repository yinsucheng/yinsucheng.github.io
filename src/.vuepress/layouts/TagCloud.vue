<script lang="ts" setup>
import { computed } from "vue";
import { useRoute } from "vue-router";
import { useTagMap } from "@theme-hope/composables/blog/useTagMap.js";
import WordCloud from "./WordCloud.vue";
import { toCloudWords } from "./wordCloud.js";

/**
 * 接管主题的 TagList（见 config.ts 的 alias）：
 * 侧栏信息卡与 /tag/ 归档页顶部都渲染标签词云。
 */
const tagMap = useTagMap();
const route = useRoute();

const words = computed(() =>
  toCloudWords(
    Object.entries(tagMap.value.map).map(([name, { path, items }]) => ({
      name,
      path,
      count: items.length,
    })),
  ),
);
</script>

<template>
  <WordCloud
    :words="words"
    :active-path="route.path"
    list-class="vp-tag-cloud"
  />
</template>

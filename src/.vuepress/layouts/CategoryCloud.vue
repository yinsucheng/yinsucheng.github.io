<script lang="ts" setup>
import { computed } from "vue";
import { useRoute } from "vue-router";
import { useCategoryMap } from "@theme-hope/composables/blog/useCategoryMap.js";
import WordCloud from "./WordCloud.vue";
import { toCloudWords } from "./wordCloud.js";

/**
 * 接管主题的 CategoryList（见 config.ts 的 alias）：
 * 侧栏信息卡与 /category/ 归档页顶部都渲染分类词云。
 */
const categoryMap = useCategoryMap();
const route = useRoute();

const words = computed(() =>
  toCloudWords(
    Object.entries(categoryMap.value.map).map(([name, { path, items }]) => ({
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
    list-class="vp-category-cloud"
  />
</template>

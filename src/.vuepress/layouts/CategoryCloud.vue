<script lang="ts" setup>
import { computed, inject } from "vue";
import { useRoute } from "vue-router";
// 同 TagCloud.vue：.js 后缀用于绕开 config.ts 的 alias，拿到主题原始实现
import OriginalCategoryList from "@theme-hope/components/blog/CategoryList.js";
import { useCategoryMap } from "@theme-hope/composables/blog/useCategoryMap.js";
import WordCloud from "./WordCloud.vue";
import { CLOUD_SCOPE_KEY, toCloudWords } from "./wordCloud.js";

/**
 * 接管主题的 CategoryList：
 * - 位于信息卡（InfoCloudPanel）内 → 渲染分类词云
 * - 位于 /category/ 归档页 → 原样使用主题胶囊列表
 */
const inCloudScope = inject(CLOUD_SCOPE_KEY, false);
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
    v-if="inCloudScope"
    :words="words"
    :active-path="route.path"
    list-class="vp-category-cloud"
  />
  <OriginalCategoryList v-else />
</template>

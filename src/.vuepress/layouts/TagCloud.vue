<script lang="ts" setup>
import { computed, inject } from "vue";
import { useRoute } from "vue-router";
// 注意：这里的 .js 后缀是必需的——config.ts 只把主题内部无后缀的
// "@theme-hope/components/blog/TagList" 重写为组件本身，带后缀才指向原始实现。
import OriginalTagList from "@theme-hope/components/blog/TagList.js";
import { useTagMap } from "@theme-hope/composables/blog/useTagMap.js";
import WordCloud from "./WordCloud.vue";
import { CLOUD_SCOPE_KEY, toCloudWords } from "./wordCloud.js";

/**
 * 接管主题的 TagList：
 * - 位于信息卡（InfoCloudPanel）内 → 渲染标签词云
 * - 位于 /tag/ 归档页 → 原样使用主题胶囊列表
 */
const inCloudScope = inject(CLOUD_SCOPE_KEY, false);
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
    v-if="inCloudScope"
    :words="words"
    :active-path="route.path"
    list-class="vp-tag-cloud"
  />
  <OriginalTagList v-else />
</template>

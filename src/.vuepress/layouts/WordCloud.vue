<script lang="ts" setup>
import { RouteLink } from "vuepress/client";
import type { CloudWord } from "./wordCloud.js";

/**
 * 纯 DOM 词云：权重由文章数加权（见 wordCloud.ts），字号区间由使用方用
 * --word-min / --word-max 决定（侧栏信息卡与归档页顶部跨度不同），
 * 词面保持原生 RouteLink，可右键 / 新窗口打开，暗色模式随主题变量走。
 */
defineProps<{
  words: CloudWord[];
  /** 当前路径，命中时高亮对应词 */
  activePath: string;
  /** 列表语义类名（vp-tag-cloud / vp-category-cloud） */
  listClass: string;
}>();
</script>

<template>
  <ul class="vp-word-cloud" :class="listClass">
    <li v-for="word in words" :key="word.path" class="vp-word-cloud-item">
      <RouteLink
        :to="word.path"
        class="vp-word"
        :class="[`tier-${word.tier}`, { active: word.path === activePath }]"
        :style="{ '--word-scale': word.scale.toFixed(3) }"
        :title="`${word.name} · ${word.count} 篇文章`"
        >{{ word.name }}<span class="vp-word-count">{{ word.count }}</span></RouteLink
      >
    </li>
  </ul>
</template>

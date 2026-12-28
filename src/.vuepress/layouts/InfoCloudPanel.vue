<script lang="ts" setup>
import { provide, ref } from "vue";
// 同 TagCloud.vue：.js 后缀用于绕开 config.ts 的 alias，拿到主题原始实现
import {
  ArticleIcon,
  CategoryIcon,
  TagIcon,
  TimelineIcon,
} from "@theme-hope/components/blog/icons.js";
import ArticlesInfo from "@theme-hope/components/blog/ArticlesInfo.js";
import CategoriesInfo from "@theme-hope/components/blog/CategoriesInfo.js";
import TagsInfo from "@theme-hope/components/blog/TagsInfo.js";
import DropTransition from "@theme-hope/components/transitions/DropTransition.js";
import { useBlogLocale } from "@theme-hope/composables/blog/useBlogLocale.js";
import TimelineList from "./TimelineListAdapter.vue";
import { CLOUD_SCOPE_KEY } from "./wordCloud.js";

/**
 * 接管主题的 InfoList（vp-blog-infos 信息卡），DOM 与主题保持一致以复用其样式，
 * 仅做两点调整：
 * 1. 向下 provide 词云开关，使卡内的 TagList / CategoryList 渲染为标签 / 分类词云；
 * 2. 默认面板改为「标签」，信息卡首屏直接呈现词云（移动端侧栏落到正文下方时同样如此）。
 *
 * 「时间轴」面板换成 TimelineListAdapter（只显示最新 10 条），其余面板仍是主题原组件。
 */
provide(CLOUD_SCOPE_KEY, true);

type InfoType = "article" | "category" | "tag" | "timeline";

const blogLocale = useBlogLocale();

const buttons: [InfoType, unknown][] = [
  ["article", ArticleIcon],
  ["category", CategoryIcon],
  ["tag", TagIcon],
  ["timeline", TimelineIcon],
];

const activeType = ref<InfoType>("tag");
</script>

<template>
  <div class="vp-blog-infos">
    <div class="vp-blog-type-switcher">
      <button
        v-for="[key, icon] in buttons"
        :key="key"
        type="button"
        class="vp-blog-type-button"
        @click="activeType = key"
      >
        <div
          :class="[
            'vp-blog-type-icon-wrapper',
            { active: activeType === key },
          ]"
          :aria-label="blogLocale[key]"
          data-balloon-pos="down"
        >
          <component :is="icon" />
        </div>
      </button>
    </div>

    <DropTransition>
      <ArticlesInfo v-if="activeType === 'article'" />
      <CategoriesInfo v-else-if="activeType === 'category'" />
      <TagsInfo v-else-if="activeType === 'tag'" />
      <TimelineList v-else />
    </DropTransition>
  </div>
</template>

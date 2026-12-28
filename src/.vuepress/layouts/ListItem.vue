<script lang="ts" setup>
import { computed } from "vue";
import { RouteLink, useRouter } from "vuepress/client";
import {
  formatDate,
  formatMinutes,
  type ListItemData,
} from "./listItemUtils.js";

/**
 * 全站统一的文章列表项（文章页 / 博客页 / 首页 / 分类页 / 星标 / 时间轴）。
 * 主题原生 ArticleItem 已通过 Vite alias 替换为本组件的适配层。
 */
const props = defineProps<{ item: ListItemData }>();

const router = useRouter();

// 自动摘录取自正文首段，可能带中文排版的全角空格缩进，统一去掉
const excerpt = computed(() => props.item.excerpt.replace(/^[\s\u3000]+|[\s\u3000]+$/g, ""));

const openArticle = (event: MouseEvent): void => {
  if ((event.target as HTMLElement)?.closest(".bl-title")) return;
  void router.push(props.item.path);
};
</script>

<template>
  <article class="bl-item" @click="openArticle">
    <div class="bl-head">
      <RouteLink :to="item.path" class="bl-title">
        {{ item.title }}
      </RouteLink>
      <span
        v-if="item.sticky"
        class="bl-sticky"
        title="置顶文章"
        aria-label="置顶文章"
      >
        ★
      </span>
    </div>

    <p v-if="excerpt" class="bl-summary">{{ excerpt }}</p>

    <div class="bl-meta">
      <span class="bl-date">{{ formatDate(item.date) }}</span>
      <span class="bl-dot">·</span>
      <span>{{ formatMinutes(item.minutes) }}</span>
      <span v-if="item.categories.length" class="bl-cats">
        <span
          v-for="category in item.categories"
          :key="`c-${category}`"
          class="bl-cat"
        >
          {{ category }}
        </span>
      </span>
      <span v-if="item.tags.length" class="bl-tags">
        <span v-for="tag in item.tags" :key="`t-${tag}`" class="bl-tag">
          {{ tag }}
        </span>
      </span>
    </div>
  </article>
</template>

<style lang="scss" scoped>
.bl-item {
  cursor: pointer;
  padding: 1.5rem 0.1rem;
  border-bottom: 1px solid var(--vp-c-border);
  // 主题在 .vp-article-list 上居中，自定义列表统一左对齐
  text-align: left;
}

.bl-head {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
}

.bl-title {
  font-family: var(--font-serif);
  font-size: 1.15rem;
  font-weight: 600;
  line-height: 1.7;
  color: var(--vp-c-text);
  transition: color 0.3s ease;

  &:hover {
    color: var(--vp-c-accent);
  }
}

.bl-sticky {
  flex: none;
  color: #d4a017;
  font-size: 0.9rem;
}

.bl-summary {
  margin: 0.5rem 0 0;
  font-family: var(--font-serif);
  font-size: 0.93rem;
  line-height: 1.95;
  color: var(--vp-c-text);
  opacity: 0.78;
}
</style>

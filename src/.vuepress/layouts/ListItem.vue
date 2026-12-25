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
      <span v-if="item.kind" class="bl-kind">{{ item.kind }}</span>
      <span class="bl-tags">
        <span
          v-for="category in item.categories"
          :key="`c-${category}`"
          class="bl-cat"
        >
          {{ category }}
        </span>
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
  font-family: Georgia, "Noto Serif SC", "Source Han Serif SC", "Songti SC",
    SimSun, serif;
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
  font-family: Georgia, "Noto Serif SC", "Source Han Serif SC", "Songti SC",
    SimSun, serif;
  font-size: 0.93rem;
  line-height: 1.95;
  color: var(--vp-c-text);
  opacity: 0.78;
}

.bl-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-top: 0.75rem;
  font-size: 0.82rem;
  color: var(--vp-c-text);
  opacity: 0.55;
}

.bl-date {
  font-variant-numeric: tabular-nums;
}

// 内容类型徽标：描边胶囊，克制
.bl-kind {
  padding: 0.06rem 0.55rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 999px;
  font-size: 0.75rem;
}

// 分类胶囊：比标签稍重的墨蓝底
.bl-cat {
  padding: 0.08rem 0.6rem;
  border-radius: 999px;
  background: color-mix(in srgb, var(--vp-c-accent) 14%, transparent);
  color: var(--vp-c-accent);
  font-size: 0.78rem;
  font-weight: 500;
  opacity: 1;
}

.bl-tags {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-left: 0.35rem;
}

.bl-tag {
  padding: 0.08rem 0.6rem;
  border-radius: 999px;
  background: color-mix(in srgb, var(--vp-c-accent) 9%, transparent);
  color: var(--vp-c-accent);
  font-size: 0.78rem;
  opacity: 1;
}
</style>

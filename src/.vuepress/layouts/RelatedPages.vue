<script lang="ts" setup>
import { computed } from "vue";
import { usePageFrontmatter, RouteLink } from "vuepress/client";

interface RelatedItem {
  path: string;
  title: string;
  score: number;
}

interface RelatedMeta {
  related?: RelatedItem[];
}

const fm = usePageFrontmatter<RelatedMeta>();

const items = computed<RelatedItem[]>(() => fm.value.related ?? []);
</script>

<template>
  <div v-if="items.length > 0" class="related-wrap">
    <hr class="related-hr">
    <p class="related-heading">
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" class="related-icon">
        <path d="M10 6H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4M14 4h6v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M10 14 20 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      相关笔记
    </p>
    <ul class="related-list">
      <li v-for="item in items" :key="item.path" class="related-item">
        <RouteLink :to="item.path" class="related-link">{{ item.title }}</RouteLink>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.related-wrap {
  margin-top: 2.5rem;
}

.related-hr {
  border: none;
  border-top: 1px solid var(--vp-c-border, #e2e2e2);
  margin-bottom: 0.75rem;
}

.related-heading {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--vp-c-text, #333);
  margin-bottom: 0.5rem;
}

.related-icon {
  flex-shrink: 0;
  opacity: 0.6;
}

.related-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.related-item + .related-item {
  margin-top: 0.35rem;
}

.related-link {
  font-size: 0.9rem;
  color: var(--vp-c-accent, #2c6aff);
  text-decoration: none;
}

.related-link:hover {
  text-decoration: underline;
}
</style>

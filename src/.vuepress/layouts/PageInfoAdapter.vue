<script lang="ts" setup>
import { computed } from "vue";
import { useRouter } from "vuepress/client";
import { formatDate, formatMinutes } from "./listItemUtils.js";

/**
 * 主题 PageInfo 的替身（经 Vite alias 注入，见 .vuepress/config.ts）。
 * 详情页头部信息栏与列表项 meta 完全同构：
 * 日期 · 阅读时长 [分类「印」] [#标签「注」]，
 * 分类只取 frontmatter `category`（与所在文件夹无关），两者样式见 styles/index.scss。
 */
const props = defineProps<{
  items?: boolean | string[];
  info: Record<string, unknown>;
}>();

const router = useRouter();

interface NamedItem {
  name: string;
  path?: string;
}

const asNamed = (value: unknown): NamedItem[] =>
  Array.isArray(value)
    ? value
        .filter((item): item is NamedItem => Boolean(item) && typeof (item as NamedItem).name === "string")
        .map(({ name, path }) => ({ name, path }))
    : [];

const date = computed(() => {
  const value = props.info.date as Date | number | string | null | undefined;
  if (!value) return "";
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isNaN(time) ? "" : formatDate(time);
});

const minutes = computed(() =>
  Number((props.info.readingTime as { minutes?: number } | undefined)?.minutes ?? 0),
);

const categories = computed(() => asNamed(props.info.category));
const tags = computed(() => asNamed(props.info.tag));

const visible = computed(
  () => date.value || minutes.value || categories.value.length || tags.value.length,
);

const go = (path?: string): void => {
  if (path) void router.push(path);
};
</script>

<template>
  <div v-if="items && visible" class="bl-meta page-info-meta">
    <template v-if="date">
      <span class="bl-date">{{ date }}</span>
      <span class="bl-dot">·</span>
    </template>
    <span v-if="minutes">{{ formatMinutes(minutes) }}</span>
    <span v-if="categories.length" class="bl-cats">
      <span
        v-for="category in categories"
        :key="`c-${category.name}`"
        class="bl-cat"
        :class="{ clickable: category.path }"
        @click="go(category.path)"
      >
        {{ category.name }}
      </span>
    </span>
    <span v-if="tags.length" class="bl-tags">
      <span
        v-for="tag in tags"
        :key="`t-${tag.name}`"
        class="bl-tag"
        :class="{ clickable: tag.path }"
        @click="go(tag.path)"
      >
        {{ tag.name }}
      </span>
    </span>
  </div>
</template>

<style lang="scss">
// 详情页标题下的信息栏与 <hr> 的呼吸感对齐原主题
.vp-page-title .page-info-meta {
  margin: 0.75rem 0.1rem 0;
}
</style>

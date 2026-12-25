<script lang="ts" setup>
import { computed, ref } from "vue";
import { RouteLink, resolveRoute } from "vuepress/client";
import { useRoute } from "vue-router";
import { Layout as ParentLayout } from "@theme-hope/layouts/base/index.js";
import { providePageContext } from "./pageContext.js";
// @ts-expect-error blog 插件的临时虚拟模块，SSR 与 CSR 均可用
import { store } from "@temp/blog/store";

providePageContext();

interface BlogItem {
  path: string;
  title: string;
  date: number;
  excerpt: string;
  tags: string[];
  minutes: number;
  sticky: boolean;
}

const ALL = "全部";
const PAGE_SIZE = 8;

// 语境开关：/blog/ 只列长文（posts/）；/article/ 文章页聚合全部内容类型
const currentRoute = useRoute();
const scopePattern = computed(() =>
  currentRoute.path.startsWith("/blog/")
    ? /^\/posts\//
    : /^(\/posts\/|\/notes\/|\/thoughts\/)/,
);

// 内容数据来自 blog store，新文章自动出现
const allItems = computed<BlogItem[]>(() =>
  Object.values(store)
    .map((key: string) => resolveRoute(key))
    .filter(
      (route: { path: string; meta?: Record<string, unknown> }) =>
        scopePattern.value.test(route.path) && Boolean(route.meta?.title),
    )
    .map((route: { path: string; meta?: Record<string, unknown> }) => ({
      path: route.path,
      title: String(route.meta?.title ?? ""),
      date: Number(route.meta?.date ?? 0),
      excerpt: String(route.meta?.excerpt ?? ""),
      tags: (route.meta?.tag as string[] | undefined) ?? [],
      minutes: Number(
        (route.meta?.readingTime as { minutes?: number } | undefined)?.minutes ?? 0,
      ),
      sticky: Boolean(route.meta?.sticky),
    })),
);

// 置顶优先，其次日期倒序
const sorted = computed<BlogItem[]>(() =>
  [...allItems.value].sort((left, right) => {
    if (left.sticky !== right.sticky) return left.sticky ? -1 : 1;
    return right.date - left.date;
  }),
);

// 标签按使用频次排序
const tags = computed<string[]>(() => {
  const counts = new Map<string, number>();

  for (const item of sorted.value)
    for (const tag of item.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);

  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1])
    .map(([tag]) => tag);
});

const activeTag = ref(ALL);
const query = ref("");
const visibleCount = ref(PAGE_SIZE);

const filtered = computed<BlogItem[]>(() => {
  const keyword = query.value.trim().toLowerCase();

  return sorted.value.filter((item) => {
    if (activeTag.value !== ALL && !item.tags.includes(activeTag.value))
      return false;

    if (!keyword) return true;

    return (
      item.title.toLowerCase().includes(keyword) ||
      item.excerpt.toLowerCase().includes(keyword) ||
      item.tags.some((tag) => tag.toLowerCase().includes(keyword))
    );
  });
});

const visible = computed(() => filtered.value.slice(0, visibleCount.value));
const remaining = computed(() => filtered.value.length - visible.value.length);

const resetPaging = (): void => {
  visibleCount.value = PAGE_SIZE;
};

const loadMore = (): void => {
  visibleCount.value += PAGE_SIZE;
};

const formatDate = (timestamp: number): string => {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}/${month}/${day}`;
};

const formatMinutes = (minutes: number): string =>
  minutes < 1 ? "小于 1 分钟" : `约 ${Math.ceil(minutes)} 分钟`;
</script>

<template>
  <ParentLayout>
    <div class="blog-list-page">
      <div class="bl-search">
        <svg class="bl-icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2" />
          <path d="M16.5 16.5 21 21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
        <input
          v-model="query"
          class="bl-input"
          type="search"
          placeholder="搜索文章或标签……"
          aria-label="搜索文章"
          @input="resetPaging"
        />
        <button
          v-if="query"
          class="bl-clear"
          type="button"
          aria-label="清空搜索"
          @click="query = ''; resetPaging()"
        >
          ×
        </button>
      </div>

      <div class="bl-chips">
        <button
          v-for="tag in [ALL, ...tags]"
          :key="tag"
          class="bl-chip"
          :class="{ active: activeTag === tag }"
          type="button"
          @click="activeTag = tag; resetPaging()"
        >
          {{ tag }}
        </button>
      </div>

      <div class="bl-count">
        <span>
          共 {{ filtered.length }} 篇文章<template v-if="activeTag !== ALL"> · 标签「{{ activeTag }}」</template>
        </span>
        <span>{{ activeTag === ALL ? "全部标签" : `标签：${activeTag}` }}</span>
      </div>

      <div class="bl-list">
        <article v-for="item in visible" :key="item.path" class="bl-item">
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

          <p v-if="item.excerpt" class="bl-summary">{{ item.excerpt }}</p>

          <div class="bl-meta">
            <span class="bl-date">{{ formatDate(item.date) }}</span>
            <span class="bl-dot">·</span>
            <span>{{ formatMinutes(item.minutes) }}</span>
            <span class="bl-tags">
              <span v-for="tag in item.tags" :key="tag" class="bl-tag">
                {{ tag }}
              </span>
            </span>
          </div>
        </article>
      </div>

      <div v-if="filtered.length === 0" class="bl-empty">
        <p class="bl-empty-title">暂时没有找到对应的文章</p>
        <p class="bl-empty-sub">换个关键词，或者切回「全部」看看</p>
      </div>

      <div v-else-if="remaining > 0" class="bl-more">
        <button class="bl-more-btn" type="button" @click="loadMore">
          展开更多
        </button>
        <span class="bl-more-hint">还有 {{ remaining }} 篇</span>
      </div>
    </div>
  </ParentLayout>
</template>

<style lang="scss" scoped>
.blog-list-page {
  // 主题全局无 border-box，显式声明避免 100% 宽度加 padding 溢出引发滚动条抖动
  box-sizing: border-box;
  width: 100%;
  max-width: 1000px;
  margin: 0 auto;
  padding: calc(var(--navbar-height, 3.5rem) + 2.2rem) 2rem 3rem;

  @media (max-width: 719px) {
    padding: calc(var(--navbar-height, 3.5rem) + 1.2rem) 1.1rem 2rem;
  }
}

// 搜索框（与随想页同款形态）
.bl-search {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  margin: 0 0 1.2rem;
  padding: 0.8rem 1.1rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 12px;
  background: var(--vp-c-bg);
  transition: border-color 0.25s ease, box-shadow 0.25s ease;

  &:focus-within {
    border-color: var(--vp-c-accent);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--vp-c-accent) 10%, transparent);
  }

  .bl-icon {
    flex: none;
    width: 17px;
    height: 17px;
    opacity: 0.5;
  }
}

.bl-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: var(--vp-c-text);
  font-size: 0.94rem;

  &::-webkit-search-cancel-button {
    display: none;
  }

  &::placeholder {
    color: var(--vp-c-text);
    opacity: 0.45;
  }
}

.bl-clear {
  flex: none;
  border: none;
  padding: 0 0.2rem;
  background: transparent;
  color: var(--vp-c-text);
  font-size: 1.15rem;
  line-height: 1;
  opacity: 0.45;
  cursor: pointer;

  &:hover {
    opacity: 0.8;
  }
}

// 标签 chips
.bl-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  margin: 0 0 1rem;
}

.bl-chip {
  padding: 0.3rem 1rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 999px;
  background: transparent;
  color: var(--vp-c-text);
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 0.25s ease;

  &:hover {
    border-color: var(--vp-c-accent);
    color: var(--vp-c-accent);
  }

  &.active {
    background: var(--vp-c-accent-bg);
    border-color: var(--vp-c-accent-bg);
    color: #fff;
  }
}

.bl-count {
  display: flex;
  justify-content: space-between;
  margin: 0 0 0.6rem;
  padding: 0.8rem 0.1rem 0;
  border-top: 1px solid var(--vp-c-border);
  font-size: 0.82rem;
  opacity: 0.55;
}

// 文章列表：留白分隔，hairline 收尾
.bl-item {
  padding: 1.5rem 0.1rem;
  border-bottom: 1px solid var(--vp-c-border);
}

.bl-head {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
}

.bl-title {
  font-size: 1.18rem;
  font-weight: 600;
  line-height: 1.6;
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
  font-size: 0.93rem;
  line-height: 1.9;
  color: var(--vp-c-text);
  opacity: 0.72;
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

// 空态
.bl-empty {
  padding: 3.5rem 0;
  text-align: center;
}

.bl-empty-title {
  margin: 0 0 0.5rem;
  font-size: 0.95rem;
  opacity: 0.7;
}

.bl-empty-sub {
  margin: 0;
  font-size: 0.85rem;
  opacity: 0.45;
}

// 展开更多
.bl-more {
  padding: 1.8rem 0 0;
  text-align: center;
}

.bl-more-btn {
  padding: 0.55rem 1.8rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 999px;
  background: transparent;
  color: var(--vp-c-text);
  font-size: 0.88rem;
  cursor: pointer;
  transition: all 0.25s ease;

  &:hover {
    border-color: var(--vp-c-accent);
    color: var(--vp-c-accent);
  }
}

.bl-more-hint {
  display: block;
  margin-top: 0.7rem;
  font-size: 0.8rem;
  opacity: 0.45;
}
</style>

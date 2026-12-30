<script lang="ts" setup>
import { computed, ref } from "vue";
import { RouteLink } from "vuepress/client";
import { Layout as ParentLayout } from "@theme-hope/layouts/base/index.js";
// 主题的分页组件（带 `.js` 后缀直取原实现，与 ArticleListAdapter 同一写法）：
// 分页外观与分类 / 标签页完全一致
import Pagination from "@theme-hope/components/blog/Pagination.js";
import { providePageContext } from "./pageContext.js";
import { usePagination } from "./usePagination.js";
import { useThoughtMeta, type ThoughtMeta as ThoughtItem } from "./thoughtPages.js";

providePageContext();

// 随想数据：routeMeta 注入（thought-route-meta 插件），详见 thoughtPages.ts
const allThoughts = useThoughtMeta();

const ALL = "全部";

// 每页 9 条 = 瀑布流三列各三行，末页不满也不会出现某列明显空一截
const PAGE_SIZE = 9;

// 标签按使用频次排序
const tags = computed<string[]>(() => {
  const counts = new Map<string, number>();

  for (const item of allThoughts.value)
    for (const tag of item.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);

  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1])
    .map(([tag]) => tag);
});

const activeTag = ref(ALL);
const query = ref("");
const newestFirst = ref(true);

const filtered = computed<ThoughtItem[]>(() => {
  const keyword = query.value.trim().toLowerCase();

  return allThoughts.value
    .filter((item) => {
      if (activeTag.value !== ALL && !item.tags.includes(activeTag.value))
        return false;

      if (!keyword) return true;

      return (
        item.title.toLowerCase().includes(keyword) ||
        item.excerpt.toLowerCase().includes(keyword) ||
        item.tags.some((tag) => tag.toLowerCase().includes(keyword))
      );
    })
    .sort((left, right) =>
      newestFirst.value ? right.date - left.date : left.date - right.date,
    );
});

// 列表上沿（meta 行），翻页后滚到这里
const listTop = ref<HTMLElement | null>(null);

const { currentPage, totalPages, pagedItems: paged, goToPage, resetPage } =
  usePagination<ThoughtItem>({
    items: filtered,
    perPage: PAGE_SIZE,
    anchor: () => listTop.value,
  });

const formatDate = (timestamp: number): string => {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  return `${date.getMonth() + 1}.${date.getDate()}`;
};
</script>

<template>
  <ParentLayout>
    <div class="thought-page">
      <section class="th-hero">
        <h1>
          一些没有寄出的句子，
          <br />
          先放在这里。
        </h1>
        <p class="th-hero-meta">
          共 {{ allThoughts.length }} 条随想 · 没有顺序，也没有主题，想到就写
        </p>
      </section>

      <div class="th-search">
        <svg class="th-icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2" />
          <path d="M16.5 16.5 21 21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
        <input
          v-model="query"
          class="th-input"
          type="search"
          placeholder="搜索随想里的某个词……"
          aria-label="搜索随想"
          @input="resetPage"
        />
        <button
          v-if="query"
          class="th-clear"
          type="button"
          aria-label="清空搜索"
          @click="query = ''; resetPage()"
        >
          ×
        </button>
      </div>

      <div class="th-toolbar">
        <div class="th-chips">
          <button
            v-for="tag in [ALL, ...tags]"
            :key="tag"
            class="th-chip"
            :class="{ active: activeTag === tag }"
            type="button"
            @click="activeTag = tag; resetPage()"
          >
            {{ tag }}
          </button>
        </div>

        <button
          class="th-sort"
          type="button"
          @click="newestFirst = !newestFirst; resetPage()"
        >
          <svg class="th-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          {{ newestFirst ? "最新优先" : "最早优先" }}
        </button>
      </div>

      <div ref="listTop" class="th-meta">
        <span>筛出 {{ filtered.length }} 条<template v-if="totalPages > 1"> · 第 {{ currentPage }} / {{ totalPages }} 页</template></span>
        <span>{{ activeTag === ALL ? "全部标签" : `标签：${activeTag}` }}</span>
      </div>

      <div class="th-grid">
        <article v-for="item in paged" :key="item.path" class="th-card">
          <RouteLink :to="item.path" class="th-body">
            <div class="th-quote">&ldquo;</div>
            <h2 class="th-title">{{ item.title }}</h2>
            <p class="th-text">{{ item.excerpt }}</p>
          </RouteLink>

          <div class="th-foot">
            <span class="th-date">{{ formatDate(item.date) }}</span>
            <span class="th-tags">
              <span v-for="tag in item.tags" :key="tag" class="bl-tag">
                {{ tag }}
              </span>
            </span>
          </div>
        </article>
      </div>

      <p v-if="filtered.length === 0" class="th-empty">
        没有符合条件的随想
      </p>

      <Pagination
        v-else-if="totalPages > 1"
        class="th-pager"
        :current="currentPage"
        :per-page="PAGE_SIZE"
        :total="filtered.length"
        @update-current-page="goToPage"
      />
    </div>
  </ParentLayout>
</template>

<style lang="scss" scoped>
.thought-page {
  // theme-container 是 flex column：显式 width 100% + max-width + margin auto
  // （margin auto 会禁用 stretch，宽度必须由 width 显式给出，否则退化为 fit-content）
  // 主题全局未设 border-box，必须显式声明：否则 100% 宽度会再加 padding 横向溢出，
  // 窄窗口下触发横向滚动条，并连带纵向滚动条反复抖动
  // 宽度不写死：上限与左右留白都取自全站统一外壳变量（见 styles/index.scss），
  // --shell-pad 随视口分档收窄，本页边缘因此与首页 / 列表 / 详情页始终对齐
  box-sizing: border-box;
  width: 100%;
  max-width: var(--shell-w);
  margin: 0 auto;
  padding-block: calc(var(--navbar-height, 3.5rem) + 2.2rem) 3rem;
  padding-inline: var(--shell-pad);

  @media (max-width: 719px) {
    padding-block: calc(var(--navbar-height, 3.5rem) + 1.2rem) 2rem;
  }
}

// 左对齐的大标题
.th-hero {
  margin: 0 0 2.2rem;

  h1 {
    margin: 0 0 1rem;
    padding-bottom: 0;
    border-bottom: none;
    font-family: Georgia, "Noto Serif SC", "Source Han Serif SC", "Songti SC",
      SimSun, serif;
    font-size: clamp(1.8rem, 4vw, 36px);
    font-weight: 700;
    line-height: 1.55;
    letter-spacing: 0.02em;
  }
}

.th-hero-meta {
  margin: 0;
  font-size: 0.9rem;
  opacity: 0.6;
}

// 搜索框
.th-search {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  margin: 0 0 1.4rem;
  padding: 0.85rem 1.15rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 12px;
  background: var(--vp-c-bg);
  transition: border-color 0.25s ease, box-shadow 0.25s ease;

  &:focus-within {
    border-color: var(--vp-c-accent);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--vp-c-accent) 10%, transparent);
  }

  .th-icon {
    flex: none;
    width: 17px;
    height: 17px;
    opacity: 0.5;
  }
}

.th-input {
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

.th-clear {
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

// chips + 排序
.th-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin: 0 0 1rem;
}

.th-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
}

.th-chip {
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

.th-sort {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 0.4rem;
  border: none;
  padding: 0.3rem 0.2rem;
  background: transparent;
  color: var(--vp-c-text);
  font-size: 0.85rem;
  opacity: 0.65;
  cursor: pointer;
  transition: color 0.25s ease, opacity 0.25s ease;

  &:hover {
    color: var(--vp-c-accent);
    opacity: 1;
  }

  .th-icon {
    width: 14px;
    height: 14px;
  }
}

// meta 行：上分隔线，左右两端
.th-meta {
  display: flex;
  justify-content: space-between;
  margin: 0 0 1.6rem;
  padding: 0.8rem 0.1rem 0;
  border-top: 1px solid var(--vp-c-border);
  font-size: 0.82rem;
  opacity: 0.55;
}

// 瀑布流卡片：桌面固定 3 列；移动端断点（与主题 719px 对齐）以下单列
.th-grid {
  column-count: 3;
  // column-width: 300px;
  column-gap: 1.5rem;

  @media (max-width: 720px) {
    column-count: 2;
  }

  @media (max-width: 420px) {
    column-count: 1;
  }
}

.th-card {
  break-inside: avoid;
  margin: 0 0 1.5rem;
  padding: 1.5rem 1.55rem 1.05rem;
  border-radius: var(--radius-card);
  background: var(--vp-c-bg-elv);
  box-shadow: var(--shadow-card);
  transition:
    box-shadow 0.3s ease,
    transform 0.3s ease;

  &:hover {
    transform: translateY(-3px);
    box-shadow: var(--shadow-card-hover);

    .th-title {
      color: var(--vp-c-accent);
    }
  }
}

.th-body {
  display: block;
  color: var(--vp-c-text);
}

.th-quote {
  margin-bottom: 0.7rem;
  font-family: Georgia, serif;
  font-size: 1.7rem;
  line-height: 1;
  color: var(--vp-c-accent);
  opacity: 0.45;
}

.th-title {
  margin: 0 0 0.55rem;
  padding-bottom: 0;
  border-bottom: none;
  font-family: var(--font-serif);
  font-size: 1.02rem;
  font-weight: 600;
  line-height: 1.8;
  color: var(--vp-c-text);
  transition: color 0.3s ease;
}

.th-text {
  margin: 0 0 0.35rem;
  font-family: var(--font-serif);
  font-size: 0.93rem;
  line-height: 1.95;
  color: var(--vp-c-text);
  opacity: 0.82;
}

.th-foot {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  margin-top: 0.9rem;
}

.th-date {
  font-size: 0.82rem;
  opacity: 0.5;
  font-variant-numeric: tabular-nums;
}

.th-tags {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.th-empty {
  margin: 0;
  padding: 3rem 0;
  text-align: center;
  opacity: 0.5;
}

// 分页沿用主题原生 Pagination（与分类 / 标签页同款），这里只调它在卡片流下方的间距
.th-pager {
  margin: 0.5rem 0 0;
}
</style>

<script lang="ts" setup>
import { computed } from "vue";
import { RouteLink } from "vuepress/client";
import { Layout as ParentLayout } from "@theme-hope/layouts/base/index.js";
import { providePageContext } from "./pageContext.js";
import { formatDate } from "./listItemUtils.js";
import { useContentPages, type ContentPage } from "./linkGraphData.js";

/**
 * 站点仪表盘：把 Obsidian 里靠 Dataview 现写的那几个查询固化成一页。
 *
 * 数据全部来自 routeMeta（vault-link-graph 插件写进 links / backlinks，
 * blog 插件本来就写了 date / tag / category / readingTime / excerpt），
 * 所以这里只做统计，不引查询语言、不落临时文件。
 *
 * 面板按「先看健康度，再看待办，最后看最近」排：
 * 打开这一页的意义不是数字好看，而是知道下一篇该补什么。
 */

providePageContext();

const pages = useContentPages();

const KINDS = ["文章", "笔记", "随想"] as const;

const countOf = (kind: string): number =>
  pages.value.filter((page) => page.kind === kind).length;

const overview = computed(() => {
  const minutes = pages.value.reduce((sum, page) => sum + page.minutes, 0);
  const linkTotal = pages.value.reduce((sum, page) => sum + page.links.length, 0);
  const inboundTotal = pages.value.reduce((sum, page) => sum + page.backlinks.length, 0);

  return {
    total: pages.value.length,
    minutes: Math.round(minutes),
    linkTotal,
    // 平均入度 = 每篇平均被几处提到，双链是否真的「连起来」的核心指标
    averageInbound: pages.value.length
      ? (inboundTotal / pages.value.length).toFixed(2)
      : "0",
  };
});

/** 没有任何入链的页面：图谱里的孤点，Obsidian 里一眼就能看见的那种 */
const noInbound = computed<ContentPage[]>(() =>
  pages.value
    .filter((page) => page.backlinks.length === 0)
    .sort((left, right) => right.date - left.date),
);

/** 一篇都没链出去的页面 */
const noOutbound = computed<ContentPage[]>(() =>
  pages.value.filter((page) => page.links.length === 0),
);

const hubs = computed<ContentPage[]>(() =>
  [...pages.value]
    .filter((page) => page.backlinks.length > 0)
    .sort((left, right) => right.backlinks.length - left.backlinks.length)
    .slice(0, 5),
);

const titleOf = computed<Map<string, string>>(() =>
  new Map(pages.value.map((page) => [page.path, page.title])),
);

const tagStats = computed<{ tag: string; count: number }[]>(() => {
  const counts = new Map<string, number>();

  for (const page of pages.value)
    for (const tag of page.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);

  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((left, right) => right.count - left.count || left.tag.localeCompare(right.tag));
});

const thinTags = computed(() => tagStats.value.filter((item) => item.count === 1));

/** 待补全：不追求全绿，只挑真正影响检索的几项 */
const todos = computed(() => {
  const missingExcerpt = pages.value.filter((page) => !page.excerpt);
  const thinTagsPages = pages.value.filter((page) => page.tags.length < 2);
  const missingCategory = pages.value.filter(
    (page) => page.kind !== "随想" && page.categories.length === 0,
  );

  return [
    { label: "没有摘要（列表页只能自动截断）", items: missingExcerpt },
    { label: "标签少于 2 个（难以横向串起来）", items: thinTagsPages },
    { label: "缺分类（随想不参与分类）", items: missingCategory },
  ].filter((group) => group.items.length > 0);
});

const recent = computed<ContentPage[]>(() =>
  [...pages.value]
    .filter((page) => page.date)
    .sort((left, right) => right.date - left.date)
    .slice(0, 6),
);

const thisMonth = computed<number>(() => {
  const now = new Date();
  return pages.value.filter((page) => {
    if (!page.date) return false;
    const date = new Date(page.date);
    return (
      date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth()
    );
  }).length;
});

/** 从统计里长出来的下一步：三句以内，说得动人才算有用 */
const advice = computed<string[]>(() => {
  const result: string[] = [];

  if (noInbound.value.length)
    result.push(
      `有 ${noInbound.value.length} 篇没有任何入链，最省事的做法是在同主题的长文（MOC）里提一句它。`,
    );

  if (thinTags.value.length)
    result.push(
      `${thinTags.value.length} 个标签只用过一次（${thinTags.value
        .slice(0, 3)
        .map((item) => item.tag)
        .join("、")}${thinTags.value.length > 3 ? " 等" : ""}），能并到上位标签的就并掉。`,
    );

  if (noOutbound.value.length)
    result.push(
      `${noOutbound.value.length} 篇一篇都没链出去，写完顺手补一条「详见」，图谱就不断在这里。`,
    );

  if (!result.length) result.push("双链没有明显断点，可以专心写新的了。");

  return result.slice(0, 3);
});
</script>

<template>
  <ParentLayout>
    <div class="dash-page">
      <section class="ds-hero">
        <h1>站点仪表盘</h1>
        <p class="ds-meta">
          这些数字不是给人看的报表，是下一篇该写什么、该补哪条链接的依据。
        </p>
      </section>

      <div class="ds-cards">
        <div class="ds-card">
          <span class="ds-card-num">{{ overview.total }}</span>
          <span class="ds-card-label">
            正文页（{{ KINDS.map((kind) => `${kind} ${countOf(kind)}`).join(" · ") }}）
          </span>
        </div>
        <div class="ds-card">
          <span class="ds-card-num">{{ overview.linkTotal }}</span>
          <span class="ds-card-label">站内链接</span>
        </div>
        <div class="ds-card">
          <span class="ds-card-num">{{ overview.averageInbound }}</span>
          <span class="ds-card-label">平均被链次数</span>
        </div>
        <div class="ds-card" :class="{ warn: noInbound.length > 0 }">
          <span class="ds-card-num">{{ noInbound.length }}</span>
          <span class="ds-card-label">零入链（孤岛）</span>
        </div>
        <div class="ds-card">
          <span class="ds-card-num">{{ overview.minutes }}</span>
          <span class="ds-card-label">总阅读分钟</span>
        </div>
        <div class="ds-card">
          <span class="ds-card-num">{{ thisMonth }}</span>
          <span class="ds-card-label">本月新增</span>
        </div>
      </div>

      <section class="ds-section">
        <h2>下一步</h2>
        <ul class="ds-advice">
          <li v-for="(line, index) in advice" :key="`a-${index}`">{{ line }}</li>
        </ul>
      </section>

      <section v-if="todos.length" class="ds-section">
        <h2>待补全</h2>
        <div v-for="group in todos" :key="group.label" class="ds-group">
          <h3 class="ds-group-title">{{ group.label }} · {{ group.items.length }}</h3>
          <p class="ds-items">
            <RouteLink v-for="page in group.items" :key="`t-${page.path}`" :to="page.path">
              {{ page.title }}
            </RouteLink>
          </p>
        </div>
      </section>

      <section class="ds-section">
        <h2>双链健康</h2>
        <div class="ds-columns">
          <div class="ds-group">
            <h3 class="ds-group-title">零入链（写它的同时，谁来提它？）</h3>
            <p v-if="noInbound.length" class="ds-items">
              <RouteLink v-for="page in noInbound" :key="`i-${page.path}`" :to="page.path">
                {{ page.title }}
              </RouteLink>
            </p>
            <p v-else class="ds-none">每篇都至少被提到一次。</p>
          </div>

          <div class="ds-group">
            <h3 class="ds-group-title">零出链（读完没指向任何一篇）</h3>
            <p v-if="noOutbound.length" class="ds-items">
              <RouteLink v-for="page in noOutbound" :key="`o-${page.path}`" :to="page.path">
                {{ page.title }}
              </RouteLink>
            </p>
            <p v-else class="ds-none">每篇都往别处链了。</p>
          </div>

          <div class="ds-group">
            <h3 class="ds-group-title">被链最多的五篇</h3>
            <ul class="ds-rank">
              <li v-for="page in hubs" :key="`h-${page.path}`">
                <RouteLink :to="page.path">{{ page.title }}</RouteLink>
                <span class="ds-num">{{ page.backlinks.length }}</span>
              </li>
            </ul>
          </div>
        </div>

        <p class="ds-more">
          想看整体形状：<RouteLink to="/graph/">打开关系图</RouteLink>
        </p>
      </section>

      <section class="ds-section">
        <h2>标签</h2>
        <p class="ds-tags">
          <RouteLink
            v-for="item in tagStats"
            :key="item.tag"
            class="ds-tag"
            :class="{ thin: item.count === 1 }"
            to="/tag/"
          >
            {{ item.tag }}<i>{{ item.count }}</i>
          </RouteLink>
        </p>
      </section>

      <section class="ds-section">
        <h2>最近</h2>
        <ul class="ds-recent">
          <li v-for="page in recent" :key="`r-${page.path}`">
            <span class="ds-date">{{ formatDate(page.date) }}</span>
            <RouteLink :to="page.path">{{ page.title }}</RouteLink>
            <span class="ds-kind">{{ page.kind }}</span>
          </li>
        </ul>
      </section>
    </div>
  </ParentLayout>
</template>

<style lang="scss" scoped>
.dash-page {
  // 全站统一外壳宽度，见 styles/index.scss 的 --shell-w / --shell-pad
  box-sizing: border-box;
  width: 100%;
  max-width: var(--shell-w);
  margin: 0 auto;
  padding-block: calc(var(--navbar-height, 3.5rem) + 2.2rem) 3rem;
  padding-inline: var(--shell-pad);
}

.ds-hero {
  margin: 0 0 1.8rem;

  h1 {
    margin: 0 0 0.6rem;
    padding-bottom: 0;
    border-bottom: none;
    font-family: Georgia, "Noto Serif SC", "Source Han Serif SC", "Songti SC",
      SimSun, serif;
    font-size: clamp(1.7rem, 3.6vw, 32px);
    line-height: 1.5;
  }
}

.ds-meta {
  margin: 0;
  font-size: 0.9rem;
  opacity: 0.6;
}

.ds-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 0.75rem;
  margin-bottom: 2rem;
}

.ds-card {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 0.95rem 1.05rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);

  &.warn .ds-card-num {
    color: var(--vp-c-warning-1, var(--vp-c-accent));
  }
}

.ds-card-num {
  font-family: Georgia, "Noto Serif SC", serif;
  font-size: 1.7rem;
  line-height: 1.1;
}

.ds-card-label {
  font-size: 0.78rem;
  opacity: 0.62;
}

.ds-section {
  margin-bottom: 2.2rem;

  h2 {
    margin: 0 0 0.9rem;
    padding-bottom: 0.4rem;
    border-bottom: 1px solid var(--vp-c-divider);
    font-size: 1.08rem;
  }
}

.ds-advice {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  margin: 0;
  padding-left: 1.1rem;
  font-size: 0.94rem;
  line-height: 1.75;
}

.ds-columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1.25rem;
}

.ds-group {
  margin-bottom: 1.1rem;
}

.ds-group-title {
  margin: 0 0 0.4rem;
  padding: 0;
  border: none;
  font-size: 0.82rem;
  font-weight: 600;
  opacity: 0.62;
}

.ds-items {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.75rem;
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.7;

  a {
    color: inherit;
    text-decoration: none;
    border-bottom: 1px dashed var(--vp-c-divider);

    &:hover {
      color: var(--vp-c-accent);
      border-bottom-color: currentcolor;
    }
  }
}

.ds-none {
  margin: 0;
  font-size: 0.85rem;
  opacity: 0.5;
}

.ds-rank {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.9rem;

  li {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
    margin: 0;
  }

  a {
    color: inherit;
    text-decoration: none;

    &:hover {
      color: var(--vp-c-accent);
    }
  }
}

.ds-num {
  font-size: 0.78rem;
  opacity: 0.55;
}

.ds-more {
  margin: 0.4rem 0 0;
  font-size: 0.85rem;
  opacity: 0.7;

  a {
    color: var(--vp-c-accent);
  }
}

.ds-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin: 0;

  a {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.18rem 0.6rem;
    border: 1px solid var(--vp-c-border);
    border-radius: 999px;
    color: inherit;
    font-size: 0.82rem;
    text-decoration: none;

    &:hover {
      border-color: var(--vp-c-accent);
    }

    &.thin {
      border-style: dashed;
      opacity: 0.55;
    }

    i {
      font-style: normal;
      font-size: 0.72rem;
      opacity: 0.65;
    }
  }
}

.ds-recent {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    align-items: baseline;
    gap: 0.7rem;
    margin: 0;
    font-size: 0.92rem;
  }

  a {
    color: inherit;
    text-decoration: none;

    &:hover {
      color: var(--vp-c-accent);
    }
  }
}

.ds-date {
  flex: none;
  font-size: 0.8rem;
  opacity: 0.55;
}

.ds-kind {
  padding: 0 0.4em;
  border: 1px solid var(--vp-c-border);
  border-radius: 4px;
  font-size: 0.7rem;
  opacity: 0.55;
}
</style>

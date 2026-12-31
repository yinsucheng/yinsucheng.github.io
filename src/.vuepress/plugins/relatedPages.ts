import type { App, Page } from "vuepress";
import type { PageFrontmatter } from "vuepress/shared";

/**
 * 按 tag 交集为每篇文章推荐相关页（长文 ↔ 原子笔记）。
 *
 * 机制：
 *   1. 收集所有收录页面（posts/ notes/）的 tag 倒排索引；
 *   2. 对每页，计算其它页面与本页的共同 tag 数量；
 *   3. 取 Top 3 写入 page.routeMeta.related（供前端渲染）。
 *
 * 不依赖外部语料、不生成二次构建产物，只在 onPrepared 阶段跑 O(n²) 扫描。
 * 变量封闭在模块闭包里，onPrepared 一次跑完即释放。
 */

interface RelatedItem {
  path: string;
  title: string;
  /** 共同 tag 数量 */
  score: number;
}

/** 倒排索引：tag → Page[] */
function buildTagIndex(pages: Page[]): Map<string, Page[]> {
  const index = new Map<string, Page[]>();

  for (const page of pages) {
    const tags = asTags(page.frontmatter);
    if (tags.length === 0) continue;

    for (const tag of tags) {
      let group = index.get(tag);
      if (!group) {
        group = [];
        index.set(tag, group);
      }
      group.push(page);
    }
  }

  return index;
}

function asTags(frontmatter: PageFrontmatter): string[] {
  const raw = frontmatter.tag ?? frontmatter.tags;
  if (Array.isArray(raw)) return raw.map((t: unknown) => String(t).trim()).filter(Boolean);
  if (typeof raw === "string") return [raw.trim()].filter(Boolean);
  return [];
}

/**
 * 为指定 page 计算相关页，排除自身，按共同 tag 数降序取前 limit 个。
 */
function computeRelated(
  page: Page,
  allPages: Page[],
  tagIndex: Map<string, Page[]>,
  limit: number,
): RelatedItem[] {
  const tags = asTags(page.frontmatter);
  if (tags.length === 0) return [];

  // 累分：出现过本页 tag 的其它页共享此 tag 的 KPI
  const scores = new Map<string, { page: Page; score: number }>();

  for (const tag of tags) {
    const group = tagIndex.get(tag);
    if (!group) continue;
    for (const other of group) {
      if (other.path === page.path) continue;
      const entry = scores.get(other.path);
      if (entry) {
        entry.score += 1;
      } else {
        scores.set(other.path, { page: other, score: 1 });
      }
    }
  }

  return [...scores.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ page: p, score }) => ({
      path: p.path,
      title: String(p.frontmatter.title ?? p.title ?? ""),
      score,
    }));
}

let initialized = false;

export function relatedPagesPlugin(): { name: string; onPrepared: (app: App) => Promise<void> } {
  return {
    name: "related-pages",

    async onPrepared(app): Promise<void> {
      if (initialized) return;
      initialized = true;

      // 只对 blog filter 收录的页面做关联
      const pages = app.pages.filter(
        (p) =>
          p.filePathRelative?.startsWith("posts/") ||
          p.filePathRelative?.startsWith("notes/"),
      );

      const tagIndex = buildTagIndex(pages);
      const LIMIT = 3;

      for (const page of pages) {
        const related = computeRelated(page, pages, tagIndex, LIMIT);
        if (related.length > 0) {
          // 写入 frontmatter 而非 routeMeta：前端 usePageFrontmatter 才能在 SSR 中读到
          if (!page.frontmatter.related) {
            (page.frontmatter as Record<string, unknown>).related = related;
          }
        }
      }
    },
  };
}

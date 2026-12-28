import { computed, type ComputedRef } from "vue";
import { useRoutes } from "vuepress/client";
import { asArray } from "./listItemUtils.js";

/**
 * 随想元数据（独立于 blog 体系）：
 * 数据来自 routeMeta（thought-route-meta 插件注入 date/tag/excerpt），
 * 供 /thought/ 页与时间轴合并共用。
 */
export interface ThoughtMeta {
  path: string;
  title: string;
  date: number;
  excerpt: string;
  /** 分类，取自 frontmatter `category` */
  categories: string[];
  tags: string[];
}

interface RouteLike {
  path: string;
  meta?: Record<string, unknown>;
}

// 不同 core 版本的 routes 形态不一（数组 / path→定义 映射 / 键值对数组），统一归一化
function normalizeRoutes(raw: unknown): RouteLike[] {
  if (Array.isArray(raw))
    return raw.map((entry) =>
      Array.isArray(entry)
        ? { path: String(entry[0]), meta: (entry[1] as RouteLike | undefined)?.meta }
        : (entry as RouteLike),
    );
  if (raw && typeof raw === "object")
    return Object.entries(raw as Record<string, RouteLike | { meta?: Record<string, unknown> }>).map(
      ([path, def]) => ({ path, meta: (def as RouteLike)?.meta }),
    );
  return [];
}

/** 必须在 setup 期间调用 */
export function useThoughtMeta(): ComputedRef<ThoughtMeta[]> {
  const routes = useRoutes();

  return computed<ThoughtMeta[]>(() =>
    normalizeRoutes(routes.value)
      .filter(
        (route) =>
          route.path.startsWith("/thoughts/") && typeof route.meta?.title === "string",
      )
      .map((route) => {
        const meta = route.meta ?? {};
        const rawDate = meta.date ? new Date(String(meta.date)).getTime() : 0;
        return {
          path: route.path,
          title: String(meta.title ?? ""),
          date: Number.isNaN(rawDate) ? 0 : rawDate,
          excerpt: String(meta.excerpt ?? ""),
          categories: asArray(meta.category),
          tags: asArray(meta.tag),
        };
      }),
  );
}

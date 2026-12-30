import { computed, type ComputedRef } from "vue";
import { useRoute, useRoutes } from "vuepress/client";

/**
 * 双链数据的客户端读法：数据由 vault-link-graph 插件在构建期写进 routeMeta
 * （links / backlinks / graphNode），这里只做「路由表 → 图」的整形，
 * 与 thoughtPages.ts 一样经 useRoutes() 取数，不额外落临时文件、不加运行时依赖。
 */

export interface GraphNode {
  path: string;
  title: string;
  /** 由所在目录决定的类型标签：文章 / 笔记 / 随想 */
  kind: string;
  tags: string[];
  /** 入度（被多少篇链到） */
  inCount: number;
  /** 出度 */
  outCount: number;
}

export interface GraphEdge {
  source: string;
  target: string;
}

export interface RelationItem {
  path: string;
  title: string;
  kind: string;
  tags: string[];
}

interface RouteLike {
  path: string;
  meta?: Record<string, unknown>;
}

/** routes 的形态随 core 版本变化（数组 / 映射 / 键值对数组），归一化方式与 thoughtPages 一致 */
function normalizeRoutes(raw: unknown): RouteLike[] {
  if (Array.isArray(raw))
    return raw.map((entry) =>
      Array.isArray(entry)
        ? { path: String(entry[0]), meta: (entry[1] as RouteLike | undefined)?.meta }
        : (entry as RouteLike),
    );
  if (raw && typeof raw === "object")
    return Object.entries(raw as Record<string, RouteLike>).map(([path, def]) => ({
      path,
      meta: def?.meta,
    }));
  return [];
}

const kindOf = (path: string): string => {
  if (path.includes("/notes/")) return "笔记";
  if (path.includes("/thoughts/")) return "随想";
  if (path.includes("/posts/")) return "文章";
  return "页面";
};

const stringList = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(String) : [];

/**
 * 取分类 / 标签的名字。
 * 注意两种口径：blog 插件写进 routeMeta 的是 { name, path } 对象（供点击跳归档页），
 * 随想那边由本项目插件直接搬 frontmatter，是裸字符串。这里两种都吃。
 */
const namesOf = (value: unknown): string[] => {
  const list = Array.isArray(value) ? value : typeof value === "string" && value ? [value] : [];

  return list
    .map((item) =>
      typeof item === "string" ? item : String((item as { name?: unknown })?.name ?? ""),
    )
    .filter(Boolean);
};

const minutesOf = (value: unknown): number => {
  const minutes = (value as { minutes?: unknown } | undefined)?.minutes;
  return typeof minutes === "number" ? minutes : 0;
};

const dateOf = (value: unknown): number => {
  if (!value) return 0;
  const time = new Date(value as string | number | Date).getTime();
  return Number.isNaN(time) ? 0 : time;
};

export interface ContentPage {
  path: string;
  title: string;
  kind: string;
  date: number;
  excerpt: string;
  tags: string[];
  categories: string[];
  minutes: number;
  links: string[];
  backlinks: string[];
}

/** 全部正文页（图谱节点口径），仪表盘与关系图共用 */
export function useContentPages(): ComputedRef<ContentPage[]> {
  const routes = useRoutes();

  return computed<ContentPage[]>(() =>
    normalizeRoutes(routes.value)
      .filter(
        (route) =>
          route.meta?.graphNode === true && typeof route.meta?.title === "string",
      )
      .map((route) => {
        const meta = route.meta ?? {};
        return {
          path: route.path,
          title: String(meta.title ?? route.path),
          kind: kindOf(route.path),
          date: dateOf(meta.date),
          excerpt: String(meta.excerpt ?? ""),
          tags: namesOf(meta.tag),
          categories: namesOf(meta.category),
          minutes: minutesOf(meta.readingTime),
          links: stringList(meta.links),
          backlinks: stringList(meta.backlinks),
        };
      }),
  );
}

/** 正文页集合 + 边集合（只在正文页之间连边，归档页 / 导航页不入图） */
export function useSiteGraph(): {
  nodes: ComputedRef<GraphNode[]>;
  edges: ComputedRef<GraphEdge[]>;
  titleOf: (path: string) => string;
} {
  const routes = useRoutes();

  const graphRoutes = computed<RouteLike[]>(() =>
    normalizeRoutes(routes.value).filter(
      (route) => route.meta?.graphNode === true && typeof route.meta?.title === "string",
    ),
  );

  const nodes = computed<GraphNode[]>(() =>
    graphRoutes.value.map((route) => ({
      path: route.path,
      title: String(route.meta?.title ?? route.path),
      kind: kindOf(route.path),
      tags: namesOf(route.meta?.tag),
      inCount: stringList(route.meta?.backlinks).length,
      outCount: stringList(route.meta?.links).length,
    })),
  );

  const edges = computed<GraphEdge[]>(() => {
    const known = new Set(nodes.value.map((node) => node.path));
    const result: GraphEdge[] = [];
    const seen = new Set<string>();

    for (const route of graphRoutes.value)
      for (const target of stringList(route.meta?.links)) {
        if (!known.has(target)) continue;
        const key = `${route.path}→${target}`;
        if (seen.has(key)) continue;
        seen.add(key);
        result.push({ source: route.path, target });
      }

    return result;
  });

  const titleMap = computed<Map<string, string>>(() =>
    new Map(graphRoutes.value.map((route) => [route.path, String(route.meta?.title ?? route.path)])),
  );

  return {
    nodes,
    edges,
    titleOf: (path: string): string => titleMap.value.get(path) ?? path,
  };
}

/** 一个邻域查询：从 focus 出发 n 跳之内的节点（Obsidian local graph 的口径） */
export function neighborhood(
  edges: GraphEdge[],
  focus: string,
  hops: number,
): Set<string> {
  const reached = new Set<string>([focus]);
  let frontier = [focus];

  for (let hop = 0; hop < hops && frontier.length; hop += 1) {
    const next: string[] = [];
    for (const edge of edges) {
      if (frontier.includes(edge.source) && !reached.has(edge.target)) {
        reached.add(edge.target);
        next.push(edge.target);
      }
      if (frontier.includes(edge.target) && !reached.has(edge.source)) {
        reached.add(edge.source);
        next.push(edge.source);
      }
    }
    frontier = next;
  }

  return reached;
}

/** 当前页的「本文链接 / 反向链接」 */
export function usePageRelations(): {
  focusPath: ComputedRef<string>;
  /** 当前页是否属于正文页（决定要不要出现关系面板） */
  isGraphNode: ComputedRef<boolean>;
  outbound: ComputedRef<RelationItem[]>;
  inbound: ComputedRef<RelationItem[]>;
} {
  const route = useRoute();
  const routes = useRoutes();

  const byPath = computed<Map<string, RouteLike>>(() =>
    new Map(normalizeRoutes(routes.value).map((item) => [item.path, item])),
  );

  const focusPath = computed(() => route.path);

  const toItems = (paths: string[]): RelationItem[] =>
    paths
      .map((path) => byPath.value.get(path))
      .filter((item): item is RouteLike => Boolean(item?.meta?.title))
      .map((item) => ({
        path: item.path,
        title: String(item.meta?.title ?? item.path),
        kind: kindOf(item.path),
        tags: namesOf(item.meta?.tag),
      }));

  return {
    focusPath,
    isGraphNode: computed(() => route.meta?.graphNode === true),
    outbound: computed(() => toItems(stringList(byPath.value.get(focusPath.value)?.meta?.links))),
    inbound: computed(() =>
      toItems(stringList(byPath.value.get(focusPath.value)?.meta?.backlinks)),
    ),
  };
}

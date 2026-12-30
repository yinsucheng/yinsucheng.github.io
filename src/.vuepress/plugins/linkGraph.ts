import type { App, Page } from "vuepress/core";

/**
 * 双链图谱插件（Obsidian 的 backlinks / graph view 在本项目的等价物）。
 *
 * 数据来源不用自己解析 Markdown：VuePress 在 createPage 里先把正文渲染完
 * （@vuepress/core/dist/index.js 中 parsePageContent 早于 extendsPage），
 * 渲染时 linksPlugin 会把每条「站内链接」按
 *   { raw, relative, absolute }
 * 记进 markdownEnv.links（@vuepress/markdown/dist/index.js），最终挂在 page.links 上。
 * 其中 relative 是 upath（POSIX 分隔符）算出的「相对 src 的路径」，
 * 例如 notes/a.md 里写 ./b.md → "notes/b.md"，与 page.filePathRelative 同一口径，
 * 因此可以直接建索引换回目标页的路由，比拿渲染后的 HTML 再抠 href 稳得多。
 *
 * 产物只有两个字段，都挂在 routeMeta 上（客户端经 useRoutes() 读取，
 * 与 thought-route-meta 插件同一条通路）：
 *   routeMeta.links     —— 出链（本页链向哪些站内页面）
 *   routeMeta.backlinks —— 入链（哪些页面链向本页）＝ Obsidian 的反向链接
 *
 * 为什么在 extendsPage 里也重算一遍：dev 下改文件只会重新 init 那一个页
 * （onWatched 只在启动时跑一次，没有 onUpdated 这个钩子），
 * 若只在 onInitialized 里算，改完文件后「别人的反向链接」就停在旧值上。
 * 这里维护一份跨次存活的 known/fileIndex，每次 extendsPage 触发都全量重算，
 * 站点几十篇的规模可以忽略开销，换来的是热更新后图谱仍然自洽。
 */

export interface LinkGraphPluginOptions {
  /**
   * 参与图谱的页面范围（相对 src 的路径正则）。
   * 与 config.ts 里 blog filter 保持同一份口径，由调用方给出，插件不猜目录结构。
   */
  scope: RegExp;
}

interface RawLinkItem {
  raw?: string;
  relative?: string;
  absolute?: string;
}

const toPosix = (value: string): string => value.replace(/\\/g, "/");

/** 去掉 #锚点 与 ?query：图谱只关心「链到哪一页」 */
const stripAnchor = (value: string): string => value.split(/[?#]/)[0] ?? "";

const isExternal = (value: string): boolean =>
  /^[a-z][a-z\d+\-.]*:/i.test(value) || value.startsWith("//") || value.startsWith("mailto:");

/**
 * 一条站内链接可能写成 notes/a.md、/notes/a.html、/notes/、notes/a.html，
 * README 页还能写成 /notes/。这里把常见写法一律展开成候选键去查索引，
 * 命中即认为指向该页；查不到（锚点页、外链、动态路径）就当没这条边。
 */
const candidatesOf = (raw: string, base: string): string[] => {
  const value = stripAnchor(toPosix(raw));
  if (!value) return [];

  // 去掉 base 前缀与首个 "/"，得到相对 src 的写法
  let relative = value.replace(/^\//, "");
  const baseBody = base.replace(/^\//, "");
  if (baseBody && relative.startsWith(baseBody)) relative = relative.slice(baseBody.length);

  const list = new Set<string>([relative]);

  if (relative.endsWith("/")) {
    list.add(`${relative}index.md`);
    list.add(`${relative}index.html`);
  }

  if (relative.endsWith(".md")) {
    list.add(relative.replace(/\.md$/, ".html"));
    const dir = relative.replace(/[^/]*$/, "");
    if (dir) list.add(dir);
    list.add(relative.replace(/\.md$/, "/"));
  }

  if (relative.endsWith(".html")) {
    list.add(relative.replace(/\.html$/, ".md"));
    const noExt = relative.replace(/\.html$/, "");
    list.add(`${noExt}/`);
    list.add(noExt);
  }

  return [...list];
};

export const linkGraphPlugin =
  ({ scope }: LinkGraphPluginOptions) =>
  (app: App): object => {
    /** 站点 base，绑一次即可（运行期不变） */
    const base = app.options.base;
    /** 路由 → 页面（跨多次 extendsPage 存活） */
    const known = new Map<string, Page>();
    /** 相对 src 的文件路径 → 路由 */
    const fileIndex = new Map<string, string>();
    /** 路由 → 该页正文里的原始站内链接 */
    const rawLinks = new Map<string, string[]>();

    const recompute = (): void => {
      const resolve = (raw: string): string | null => {
        if (!raw || isExternal(raw)) return null;
        for (const key of candidatesOf(raw, base)) {
          const hit = fileIndex.get(key);
          if (hit) return hit;
        }
        return null;
      };

      // 1. 出链（只算正文页发出的链接：关于页 / 临时页提到某篇，
      //    不该跑到那篇的「反向链接」列表里去）
      const outbound = new Map<string, string[]>();
      for (const [path, raws] of rawLinks) {
        const source = known.get(path);
        if (!source?.filePathRelative || !scope.test(source.filePathRelative)) continue;

        const targets: string[] = [];
        for (const raw of raws) {
          const target = resolve(raw);
          if (target && target !== path && !targets.includes(target)) targets.push(target);
        }
        outbound.set(path, targets);
      }

      // 2. 反向索引
      const inbound = new Map<string, string[]>();
      for (const [from, targets] of outbound)
        for (const to of targets) inbound.set(to, [...(inbound.get(to) ?? []), from]);

      // 3. 写回 routeMeta
      for (const [path, page] of known) {
        const isNode = Boolean(page.filePathRelative && scope.test(page.filePathRelative));
        Object.assign(page.routeMeta, {
          links: isNode ? (outbound.get(path) ?? []) : [],
          backlinks: isNode ? (inbound.get(path) ?? []) : [],
          // 图谱 / 仪表盘只收正文页，导航页、归档页不进图
          graphNode: isNode,
        });
      }
    };

    const remember = (page: Page): void => {
      known.set(page.path, page);
      if (page.filePathRelative) fileIndex.set(toPosix(page.filePathRelative), page.path);
      rawLinks.set(
        page.path,
        ((page.links ?? []) as RawLinkItem[])
          .map((item) => item.relative ?? item.absolute ?? item.raw ?? "")
          .filter(Boolean),
      );
    };

    return {
      name: "vault-link-graph",

      extendsPage: (page: Page): void => {
        remember(page);
        recompute();
      },

      // 正式构建的权威一轮：以 app.pages 为准，剔除已删除页面的残留
      onInitialized: (app: App): void => {
        known.clear();
        fileIndex.clear();
        rawLinks.clear();
        for (const page of app.pages) remember(page);
        recompute();
      },
    };
  };

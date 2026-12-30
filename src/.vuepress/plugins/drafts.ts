import type { App } from "vuepress/core";

/**
 * 草稿闸门（Obsidian 里「没发布的笔记只在我电脑上」的等价物）。
 *
 * 为什么自己实现：vuepress-theme-hope v2 rc 的 frontmatter 里已经没有
 * `status: draft`（dist/shared/frontmatter/{base,normal}.d.ts 全字段中只有
 * sticky / star / excerpt / cover 等），所以约定用本项目的 `draft: true`：
 *
 *   - 列表侧：config.ts 的 blog filter 排除草稿（dev 也排除，草稿不混进归档）；
 *   - 产物侧：本插件在 **构建** 时把草稿页从 app.pages 里摘掉，
 *     草稿连 HTML 都不会生成，不会被 GitHub Pages 上出去；
 *   - dev 时保留页面本体，`/notes/xxx.html` 直接输地址就能预览，
 *     改了立刻看到，和 Obsidian 里改本地笔记一样。
 */

const isDraft = (app: App): void => {
  if (!app.env.isBuild) return;

  app.pages = app.pages.filter((page) => page.frontmatter.draft !== true);
};

export const draftsPlugin = (): object => ({
  name: "vault-drafts",

  // 正式构建：pages 装配完成后立刻过滤，后续 prepare / render 都看不到草稿
  onInitialized: isDraft,
});

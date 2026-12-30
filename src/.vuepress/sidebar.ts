import type { SidebarOptions } from "vuepress-theme-hope";

/**
 * 只给「原子笔记」开左侧结构侧栏。
 *
 * 文章页（posts/）继续不显示侧边栏，保持干净的阅读体验；
 * notes/ 是一条条互相引用的原子笔记，左侧那棵按目录生成的树
 * 相当于 Obsidian 的文件列表：从这里能顺手跳到同类的另一张卡片，
 * 而不是只能靠底部的双链面板。
 *
 * `"/": false` 是兜底项，不是随便写的：主题按「前缀由长到短」匹配，
 * 匹配不到就 console.warn「xxx is missing it's sidebar config.」，
 * 构建日志会被三十多行噪音淹没。给它一条空的兜底，其余页面依旧不出侧栏。
 */
export const sidebar: SidebarOptions = {
  "/notes/": "structure",
  "/": false,
};

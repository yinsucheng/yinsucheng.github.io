import type { SidebarOptions } from "vuepress-theme-hope";

/**
 * 博客默认不显示侧边栏，让文章页面保持干净的阅读体验。
 *
 * 如果希望文章页左侧出现目录，可改成：
 *
 * ```ts
 * export const sidebar: SidebarOptions = {
 *   "/posts/": "structure",
 * };
 * ```
 */
export const sidebar: SidebarOptions = false;

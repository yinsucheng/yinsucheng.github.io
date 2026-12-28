/**
 * 列表项共享工具：自定义 BlogList 页与被 alias 替换的主题 ArticleItem
 * 共用同一份分类取值与格式化逻辑，保证全站列表 1:1 一致。
 *
 * 约定：文章分类只由 frontmatter `category` 决定，文件夹（posts/ notes/）
 * 仅用于收录范围，不再参与任何分类 / 类型展示。
 */

/** 首页文章列表最多展示的最新条目数 */
export const HOME_LIST_LIMIT = 10;

/** 侧栏信息面板时间轴最多展示的最新条目数 */
export const TIMELINE_LIMIT = 10;

export interface ListItemData {
  path: string;
  title: string;
  date: number;
  excerpt: string;
  /** 分类，取自 frontmatter `category` */
  categories: string[];
  tags: string[];
  minutes: number;
  sticky: boolean;
}

export const asArray = (value: unknown): string[] => {
  if (Array.isArray(value)) return value as string[];
  if (typeof value === "string" && value) return [value];
  return [];
};

export const formatDate = (timestamp: number): string => {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}/${month}/${day}`;
};

export const formatMinutes = (minutes: number): string =>
  minutes < 1 ? "小于 1 分钟" : `约 ${Math.ceil(minutes)} 分钟`;

/**
 * 列表项共享工具：自定义 BlogList 页与被 alias 替换的主题 ArticleItem
 * 共用同一份内容类型判定与格式化逻辑，保证全站列表 1:1 一致。
 */

const KIND_LABELS: [RegExp, string][] = [
  [/^\/posts\//, "博客"],
  [/^\/notes\//, "笔记"],
  [/^\/thoughts\//, "随想"],
];

export interface ListItemData {
  path: string;
  title: string;
  date: number;
  excerpt: string;
  kind: string;
  categories: string[];
  tags: string[];
  minutes: number;
  sticky: boolean;
}

export const kindOf = (path: string): string =>
  KIND_LABELS.find(([pattern]) => pattern.test(path))?.[1] ?? "";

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

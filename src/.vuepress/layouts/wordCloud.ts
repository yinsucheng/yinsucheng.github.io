/**
 * 词云共享逻辑：篇数 → 权重档位 + 「大词居中」的展示顺序。
 *
 * 使用位置（都由 config.ts 的 alias 接管主题组件实现）：
 * - 侧栏信息卡 vp-blog-infos：TagCloud / CategoryCloud 顶掉主题的 TagList / CategoryList
 * - /tag/、/category/ 归档页顶部：同一个组件，主题的 CategoryPage 也引用它们
 */
export interface CloudItem {
  /** 词面文本（标签名 / 分类名） */
  name: string;
  /** 跳转地址（/tag/xxx/ 或 /category/xxx/） */
  path: string;
  /** 关联文章数，驱动字号与深浅 */
  count: number;
}

export interface CloudWord extends CloudItem {
  /** 0 ~ 1 归一化权重，交给 CSS 的 --word-min / --word-max 映射成字号 */
  scale: number;
  /** 1 ~ 4 档配色，规避 color-mix 里嵌套 calc(var()) 的兼容风险 */
  tier: number;
}

const TIERS = 4;
/** 全部标签同频（无区分度）时采用的统一字号位置（0 ~ 1） */
const FLAT_SCALE = 0.35;

/**
 * 两处取舍：
 * 1. 先 min-max 归一化再开方压缩长尾，让低频词之间的落差也能读出来；
 * 2. 跨度按「实际存在的频率档位数」收缩——站点标签常见只有 1 / 2 两档，
 *    若拉满跨度会退化成一个巨词配一片小词。
 */
export const toCloudWords = (items: CloudItem[]): CloudWord[] => {
  if (items.length === 0) return [];

  const counts = items.map(({ count }) => count);
  const min = Math.min(...counts);
  const max = Math.max(...counts);
  const levels = new Set(counts).size;
  // 档位越多跨度越大：2 档 → 1/3 跨度，4 档及以上 → 满跨度
  const amplitude = Math.min(1, (levels - 1) / 3);

  const words = items.map((item) => {
    const normalized =
      max === min ? 0 : Math.sqrt((item.count - min) / (max - min));
    const scale = max === min ? FLAT_SCALE : normalized * amplitude;

    return {
      ...item,
      scale,
      tier: Math.min(TIERS, Math.max(1, Math.round(scale * (TIERS - 1)) + 1)),
    };
  });

  // 按篇数倒序后左右交替分配，视觉上形成中间大、两端小的词云形态；
  // 全程不引入随机，保证 SSR 首帧与水合结果一致。
  const desc = [...words].sort(
    (left, right) =>
      right.count - left.count || left.name.localeCompare(right.name, "zh-CN"),
  );
  const left: CloudWord[] = [];
  const right: CloudWord[] = [];

  desc.forEach((word, index) => {
    (index % 2 ? left : right).push(word);
  });

  return [...left.reverse(), ...right];
};

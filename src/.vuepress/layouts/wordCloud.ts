import type { InjectionKey } from "vue";

/**
 * 信息卡（vp-blog-infos）内的「标签 / 分类词云」共享逻辑。
 *
 * 主题的 TagList / CategoryList 同时被两处使用：
 * 1. 侧栏信息卡（TagsInfo / CategoriesInfo）—— 这里要渲染成词云；
 * 2. /tag/、/category/ 归档页（CategoryPage）—— 保持主题原生胶囊列表。
 * 因此由 InfoCloudPanel（接管 InfoList）向下 provide 本 key，
 * TagCloud / CategoryCloud 据此分流，避免归档页被连带改掉。
 */
export const CLOUD_SCOPE_KEY: InjectionKey<boolean> = Symbol("vp-info-cloud");

export interface CloudItem {
  /** 词面文本（标签名 / 分类名） */
  name: string;
  /** 跳转地址（/tag/xxx/ 或 /category/xxx/） */
  path: string;
  /** 关联文章数，驱动字号与深浅 */
  count: number;
}

export interface CloudWord extends CloudItem {
  /** 0 ~ 1 归一化权重 */
  weight: number;
  /** 1 ~ 4 档配色，规避 color-mix 里嵌套 calc(var()) 的兼容风险 */
  tier: number;
  /** 词面字号 */
  fontSize: string;
}

const MIN_FONT = 0.84;
const MAX_FONT = 1.55;
const TIERS = 4;
/** 全部标签同频（无区分度）时采用的统一字号位置（0 ~ 1） */
const FLAT_SCALE = 0.35;

/**
 * 篇数 → 字号 / 配色档位，并给出「大词居中」的展示顺序。
 *
 * 两处取舍：
 * 1. 先 min-max 归一化再开方压缩长尾，让低频词之间的落差也能读出来；
 * 2. 字号与配色的跨度按「实际存在的频率档位数」收缩——
 *    站点标签常见只有 1 / 2 两档，若拉满 0.84→1.55rem 会退化成一个巨词配一片小词。
 */
export const toCloudWords = (items: CloudItem[]): CloudWord[] => {
  if (items.length === 0) return [];

  const counts = items.map(({ count }) => count);
  const min = Math.min(...counts);
  const max = Math.max(...counts);
  const levels = new Set(counts).size;
  // 档位越多跨度越大：2 档 → 1/3 跨度，4 档及以上 → 满跨度
  const amplitude = (levels - 1) / 3;

  const words = items.map((item) => {
    // 全部同频时取一个中偏小的固定字号，避免整片都是最小号
    const normalized =
      max === min ? 0 : Math.sqrt((item.count - min) / (max - min));
    const scale = max === min ? FLAT_SCALE : normalized * Math.min(1, amplitude);

    return {
      ...item,
      weight: scale,
      tier: Math.min(TIERS, Math.max(1, Math.round(scale * (TIERS - 1)) + 1)),
      fontSize: `${(MIN_FONT + (MAX_FONT - MIN_FONT) * scale).toFixed(2)}rem`,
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

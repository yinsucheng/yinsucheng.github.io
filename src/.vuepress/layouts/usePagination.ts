import {
  computed,
  nextTick,
  onMounted,
  ref,
  watch,
  type ComputedRef,
  type Ref,
} from "vue";
import { useRoute, useRouter } from "vuepress/client";

/** 当前页写进 URL 的查询参数名，与主题列表页（分类 / 标签）的写法一致 */
const PAGE_QUERY = "page";

/**
 * 翻页后回滚列表上沿的等待时间，不是随手写的数字。
 *
 * vuepress 在 route.fullPath 变化后会 flush-post 调一次滚动恢复（见
 * @vuepress/client/dist/app.js 里 watch(() => route.fullPath, scroll)），
 * 会把整页拽到顶部。我们把页码同步进了 URL，所以必须排在它后面，
 * 否则「滚到列表上沿 → 被拽回顶部」。主题自带分页用的也是这个延时写法。
 */
const SCROLL_DELAY_MS = 100;

export interface UsePaginationOptions<T> {
  /** 已排序、已筛选的完整列表 */
  items: ComputedRef<T[]>;
  /** 每页条数 */
  perPage: number;
  /** 翻页后要对齐到视口上沿的元素（列表上方的分隔线那一行） */
  anchor: () => HTMLElement | null;
}

export interface PaginationApi<T> {
  currentPage: Ref<number>;
  totalPages: ComputedRef<number>;
  /** 当前页该渲染的那一段 */
  pagedItems: ComputedRef<T[]>;
  /** 主题 Pagination 组件点页码时回调 */
  goToPage: (page: number) => void;
  /** 换筛选条件 / 排序后回到第一页 */
  resetPage: () => void;
}

/**
 * 列表页分页（/article/ 与 /thought/ 共用）。
 *
 * 为什么不各写一份：两页的分页交互要求完全一样（当前页、URL 同步、翻页回滚、
 * 筛选后回第一页），只有效果图和每页条数不同，逻辑分两份必然漂移。
 *
 * 视觉沿用主题的 Pagination 组件（见各布局里的引入），这样文章页 / 随想页
 * 与分类页 / 标签页的分页长得一模一样。
 *
 * 必须在 setup 期间调用（内部用了 useRoute / useRouter / onMounted）。
 */
export function usePagination<T>({
  items,
  perPage,
  anchor,
}: UsePaginationOptions<T>): PaginationApi<T> {
  const route = useRoute();
  const router = useRouter();

  const currentPage = ref(1);

  // 至少 1 页：空列表时让分页组件自己按「不足一页」隐藏，而不是显示 0 页
  const totalPages = computed(() =>
    Math.max(1, Math.ceil(items.value.length / perPage)),
  );

  const pagedItems = computed(() => {
    const from = (currentPage.value - 1) * perPage;
    return items.value.slice(from, from + perPage);
  });

  /**
   * 把当前页同步进 URL（?page=2），这样翻页状态可分享、刷新不丢，
   * 和主题分类 / 标签页的行为对齐。
   *
   * 用 replace 而不是 push：连翻五页不该在前进后退里留五条记录，
   * 后退键应当留给「离开这个列表页」；第 1 页不挂参数，保持地址干净。
   */
  const syncQuery = (page: number): void => {
    const query = { ...route.query };
    const inUrl = query[PAGE_QUERY];

    if (page > 1) {
      if (inUrl === String(page)) return;
      query[PAGE_QUERY] = String(page);
    } else {
      if (inUrl === undefined) return;
      delete query[PAGE_QUERY];
    }

    void router.replace({ path: route.path, query });
  };

  /** 翻页后把列表上沿贴到顶栏下沿，视线不会停在半空的正文中段 */
  const scrollToAnchor = async (): Promise<void> => {
    await nextTick();

    setTimeout(() => {
      const target = anchor();
      if (!target) return;

      // 顶栏是 fixed 的，落点要减掉它的高度，否则上沿那一行被盖住
      const navbarHeight =
        document.querySelector<HTMLElement>(".vp-navbar")?.offsetHeight ?? 0;
      const top = Math.max(
        0,
        target.getBoundingClientRect().top + window.scrollY - navbarHeight,
      );

      // 对象式签名：.vuepress/client.ts 只接管单参数数字式的 window.scrollTo
      window.scrollTo({ top, behavior: "smooth" });
    }, SCROLL_DELAY_MS);
  };

  const goToPage = (page: number): void => {
    const target = Math.min(Math.max(page, 1), totalPages.value);
    if (target === currentPage.value) return;

    currentPage.value = target;
    syncQuery(target);
    void scrollToAnchor();
  };

  /**
   * 换标签 / 改关键词 / 换排序后回到第 1 页：
   * 停在第 5 页再筛选，结果只剩两页时会看到一片空白列表。
   */
  const resetPage = (): void => {
    if (currentPage.value === 1) return;

    currentPage.value = 1;
    syncQuery(1);
  };

  // 带 ?page=N 直接进来（分享链接、从文章页后退）时落到那一页
  onMounted(() => {
    const inUrl = route.query[PAGE_QUERY];
    const parsed = Number.parseInt(String(inUrl ?? "1"), 10);
    const target = Number.isFinite(parsed)
      ? Math.min(Math.max(parsed, 1), totalPages.value)
      : 1;

    // 最常见的一条路：第 1 页且地址干净，什么都不做（尤其不去碰 URL，
    // 免得刷新时的滚动位置被这次导航抹掉）
    if (target === 1 && inUrl === undefined) return;

    currentPage.value = target;
    // syncQuery 只在 URL 与实际页码不符时才写：顺手把 ?page=1、?page=99
    // 这类越界 / 冗余写法改成真值，写不进也不产生多余导航
    syncQuery(target);
  });

  // 兜底：列表变短（换筛选条件而调用方漏调 resetPage、或增删内容）导致越界时收回来
  watch(totalPages, (count) => {
    if (currentPage.value > count) {
      currentPage.value = count;
      syncQuery(count);
    }
  });

  return { currentPage, totalPages, pagedItems, goToPage, resetPage };
}

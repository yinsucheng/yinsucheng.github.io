import { computed, provide } from "vue";
import { usePreferredDark, useStorage } from "@vueuse/core";
import { getDate } from "@vuepress/helper/client";
import { useLang } from "vuepress/client";
import { setupSidebarItems } from "@theme-hope/exports/base.js";
import { setupBlog } from "@theme-hope/exports/blog.js";
import { darkModeSymbol } from "@theme-hope/composables/useDarkMode.js";
import { timelineSymbol } from "@theme-hope/composables/blog/useTimeline.js";
import { useBlogType } from "@vuepress/plugin-blog/client";
import { useTheme } from "@theme-hope/composables/useTheme.js";
import { useThoughtMeta } from "./thoughtPages.js";

/**
 * 随想不在 blog filter 内，blog 插件的 timeline 数据没有它们；
 * 这里复刻主题 setupTimeline 的按年分组逻辑，把随想合并后再 provide
 * timelineSymbol（后 provide 覆盖 setupBlog 内的原始 provide），
 * 使 /timeline/ 保留随想，而文章列表等仍不含。
 */
function setupTimelineWithThoughts(): void {
  const timeline = useBlogType("timeline");
  const thoughts = useThoughtMeta();
  const pageLang = useLang();

  const timelineItems = computed(() => {
    const merged = [
      ...timeline.value.items,
      ...thoughts.value.map((item) => ({
        info: { date: item.date, title: item.title },
        path: item.path,
      })),
    ].sort(
      (left, right) =>
        (getDate(right.info.date)?.getTime() ?? 0) -
        (getDate(left.info.date)?.getTime() ?? 0),
    );

    // 与主题 setupTimeline 相同的分组实现
    const results: {
      year: number;
      items: { date: string; info: { date: unknown; title?: string }; path: string }[];
    }[] = [];

    for (const { info, path } of merged) {
      const result = getDate(info.date);
      if (!result) continue;
      const year = result.getFullYear();
      if (results[0]?.year !== year) results.unshift({ year, items: [] });
      results[0].items.push({
        date: result.toLocaleDateString(pageLang.value, {
          month: "numeric",
          day: "numeric",
        }),
        info,
        path,
      });
    }

    return {
      ...timeline.value,
      config: results.reverse(),
    };
  });

  provide(timelineSymbol, timelineItems);
}

/**
 * 自定义布局（BlogList / ThoughtLayout / BlogLayoutWrapper）不走主题 Layout 的
 * setup 链（SSR 时尤甚），MainLayout / Navbar 依赖的 sidebarItems、blog、darkMode
 * 需在组件子树内先行 provide。darkMode 与主题 injectDarkMode 同逻辑、共用同一
 * localStorage key，保证暗色切换全站互通。
 */
export function providePageContext(): void {
  setupSidebarItems();
  setupBlog();
  setupTimelineWithThoughts();

  const themeData = useTheme();
  const darkConfig = computed(() => themeData.value.darkmode ?? "switch");
  const darkStatus = useStorage("vuepress-theme-hope-scheme", "auto");
  const isDarkPreferred = usePreferredDark();

  provide(darkModeSymbol, {
    config: darkConfig,
    status: darkStatus,
    canToggle: computed(
      () => darkConfig.value === "switch" || darkConfig.value === "toggle",
    ),
    isDarkMode: computed(() => {
      switch (darkConfig.value) {
        case "disable": {
          return false;
        }
        case "enable": {
          return true;
        }
        case "toggle": {
          return darkStatus.value === "dark";
        }
        default: {
          return (
            darkStatus.value === "dark" ||
            (darkStatus.value === "auto" && isDarkPreferred.value)
          );
        }
      }
    }),
  });
}

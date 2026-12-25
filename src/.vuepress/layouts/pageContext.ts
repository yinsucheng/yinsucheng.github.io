import { computed, provide } from "vue";
import { usePreferredDark, useStorage } from "@vueuse/core";
import { setupSidebarItems } from "@theme-hope/exports/base.js";
import { setupBlog } from "@theme-hope/exports/blog.js";
import { darkModeSymbol } from "@theme-hope/composables/useDarkMode.js";
import { useTheme } from "@theme-hope/composables/useTheme.js";

/**
 * 自定义布局（BlogList / ThoughtLayout / BlogLayoutWrapper）不走主题 Layout 的
 * setup 链（SSR 时尤甚），MainLayout / Navbar 依赖的 sidebarItems、blog、darkMode
 * 需在组件子树内先行 provide。darkMode 与主题 injectDarkMode 同逻辑、共用同一
 * localStorage key，保证暗色切换全站互通。
 */
export function providePageContext(): void {
  setupSidebarItems();
  setupBlog();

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

import { defineClientConfig } from "vuepress/client";
import AboutLayout from "./layouts/AboutLayout.vue";
import BlogLayoutWrapper from "./layouts/BlogLayoutWrapper.vue";
import DashboardLayout from "./layouts/DashboardLayout.vue";
import GraphLayout from "./layouts/GraphLayout.vue";
import LayoutWrapper from "./layouts/LayoutWrapper.vue";
import ThoughtLayout from "./layouts/ThoughtLayout.vue";

/** 进页面后多久之内的锚点跳转算「直达链接定位」，允许它滚动 */
const FIRST_JUMP_GRACE_MS = 1500;

/** 点击带锚点链接 / 前进后退后多久之内算「用户自己要跳转」（导航 + 渲染是异步的，留足窗口） */
const ANCHOR_CLICK_WINDOW_MS = 1200;

/**
 * 「滚动监听写锚点」这类导航收尾后，多久之内的窗口滚动算它的后遗症。
 *
 * 后遗症（vue-router 的滚动恢复）走 nextTick + watch(flush: "post")，实测排在
 * router.afterEach 之前，所以封账窗口既要从 beforeEach 就开始算，也要在
 * afterEach 之后再留一段，取 400ms 覆盖长文的渲染抖动。
 */
const RESTORE_TAIL_MS = 400;

/** 按过按钮 / 敲过非翻页键之后多久之内算「用户自己发起了滚动」（回到顶部、SkipLink 等） */
const ACTION_WINDOW_MS = 300;

/** 这些键是「滚正文」而不是「跳到某处」，不能当成用户主动发起的定位滚动 */
const SCROLL_KEYS = new Set([
  "ArrowDown",
  "ArrowUp",
  "End",
  "Home",
  "PageDown",
  "PageUp",
  " ",
  "Spacebar",
]);

export default defineClientConfig({
  layouts: {
    // 同名覆盖主题的 Layout：把页面壳模块图从主题 bundle chunk 切到源码形态，
    // 使 config.ts 的 PageInfo / ArticleItem alias 在 dev 与 build 中全链生效
    Layout: LayoutWrapper,
    // 同名覆盖主题的 Blog 布局：/article/ 渲染自定义列表，其余页面原样转发
    Blog: BlogLayoutWrapper,
    About: AboutLayout,
    Thought: ThoughtLayout,
    // 关系图 / 仪表盘：数据来自 routeMeta（见 plugins/linkGraph.ts），
    // 都是「自定义布局 + 一个 README 壳页」，与随想页同一套路
    Graph: GraphLayout,
    Dashboard: DashboardLayout,
  },

  enhance({ router }) {
    // enhance 在 SSG 渲染服务端 app 时同样会被调用，那里没有 DOM，直接跳过
    if (typeof document === "undefined") return;

    /*
     * 修复：读正文时被「锚点同步」反复拽走（表现为滚动弹跳、在两个小节标题之间来回跳）。
     *
     * 完整链路：
     *   1. @vuepress/plugin-active-header-links 在 scroll 上防抖判定「当前小节」，
     *      为了让目录 / 侧栏高亮，它 router.replace({ hash }) 把锚点写进 URL；
     *   2. vuepress/client 的 app.js 里 watch(() => route.fullPath, scroll)；
     *   3. vue-router 5 ScrollRestoration 据此执行「恢复滚动位置」。
     * 于是「滚一点 → 写锚点 → 页面被搬走 → 又落进别的小节 → 再写锚点」循环不停。
     * 插件自带的保险（导航期间把 router.options.scrollBehavior 置空）是 vue-router 4
     * 的 API，在 vue-router 5 下已经失效，所以拦不住。
     *
     * URL 同步本身要留（目录与侧栏的「当前小节」高亮读的就是 route.hash），
     * 因此只取消「不是用户自己要的」跳转。用户意图只有这几种：
     *   ① 进页面后的第一次跳转（带 #锚点 的直达链接要能定位）；
     *   ② 用户点了带 #锚点 的链接（目录、侧栏、站内锚点、标题 permalink）；
     *   ③ 前进 / 后退（popstate，浏览器历史就是要回到上次的位置）；
     *   ④ 刚按过按钮 / 敲过非翻页键（回到顶部、SkipLink 这类主动滚动）。
     * 其余（滚动监听写 URL 触发的）一律视为后遗症吞掉。
     */
    const bootAt = performance.now();
    let anchorClickedAt = 0;
    let traversedAt = 0;
    let actionAt = 0;

    // 点击捕获阶段先于路由导航，用「刚点过带锚点的链接」代表用户确实想跳过去
    document.addEventListener(
      "click",
      (event) => {
        const link = (event.target as Element | null)?.closest?.("a") as
          | HTMLAnchorElement
          | null;

        if (link?.hash) anchorClickedAt = performance.now();
      },
      { capture: true },
    );

    // 前进 / 后退同样要放行：popstate 早于路由守卫，用它标记这次导航来自历史遍历
    window.addEventListener(
      "popstate",
      () => (traversedAt = performance.now()),
      { capture: true },
    );

    // 按钮、回车激活链接等主动操作（方向键 / 翻页键只是滚正文，不算）
    document.addEventListener("pointerdown", () => {
      actionAt = performance.now();
    }, { capture: true });

    document.addEventListener(
      "keydown",
      (event) => {
        if (!SCROLL_KEYS.has(event.key)) actionAt = performance.now();
      },
      { capture: true },
    );

    /** 这次滚动是不是「用户自己要跳」（锚点直达 / 点锚点链接 / 前进后退） */
    const wantedByUser = (): boolean => {
      const now = performance.now();

      return (
        now - bootAt < FIRST_JUMP_GRACE_MS ||
        now - anchorClickedAt < ANCHOR_CLICK_WINDOW_MS ||
        now - traversedAt < ANCHOR_CLICK_WINDOW_MS
      );
    };

    /** 比 wantedByUser 宽一点：用户刚操作过某个控件，别把「回到顶部」也一起吞了 */
    const commandedByUser = (): boolean => {
      if (wantedByUser()) return true;

      return performance.now() - actionAt < ACTION_WINDOW_MS;
    };

    /*
     * 第三个拽动来源，也是长正文上最凶的那个：滚动存档被「写错位」后再倒回来。
     *
     * vue-router 5 的 ScrollRestoration 以 `历史记录条目 + path + hash` 为键，把
     * scrollTop 存进 sessionStorage。而锚点同步让每个小节都成一个「条目键」：
     * 恢复（watch flush: post）排在 afterEach 的存档之前，于是
     * 「写 #B 时存进去的是被上一次拽到的位置」，每个锚点存的都是别的小节的坐标。
     * 实测存档：#_1-3 那节起点在文档 2439px，存档却是 2100px；#_1-2 存的是 0。
     * 于是滚到 B 就被 teleport 到 A 的坐标 → 锚点同步判定成 A → 再把页面搬到 A 的
     * 存档坐标（那坐标其实属于 B）→ 两个 ID 之间无限横跳。
     *
     * 上一次修复只放过对象式签名（当时以为整页滚动只有数字式那一条旁路），
     * 所以这里照旧把人拽走。现在按「导航意图」拦：同一路径只换锚点、又不是用户自己
     * 要跳的导航，它收尾这段时间里任何整页滚动都是后遗症，直接吞掉。
     */
    const isHashOnlyNav = (to: object, from: object): boolean => {
      const a = to as { path: string; hash: string; query: Record<string, unknown> };
      const b = from as { path: string; hash: string; query: Record<string, unknown> };

      return (
        a.path === b.path &&
        a.hash !== b.hash &&
        JSON.stringify(a.query) === JSON.stringify(b.query)
      );
    };

    let autoSyncPending = false;
    let autoSyncUntil = 0;

    router.beforeEach((to, from) => {
      autoSyncPending = isHashOnlyNav(to, from) && !wantedByUser();
    });

    router.afterEach((to, from, failure) => {
      const wasAutoSync = autoSyncPending;

      autoSyncPending = false;

      if (!wasAutoSync || failure) return;

      autoSyncUntil = performance.now() + RESTORE_TAIL_MS;
    });

    /** 现在这次整页滚动是不是锚点同步的后遗症 */
    const isAutoSyncSideEffect = (): boolean => {
      if (!autoSyncPending && performance.now() >= autoSyncUntil) return false;

      return !commandedByUser();
    };

    // scrollIntoView 是 vue-router 5 默认的锚点落点动作之一
    const originalScrollIntoView = Element.prototype.scrollIntoView;

    Element.prototype.scrollIntoView = function (
      this: Element,
      ...args: Parameters<typeof originalScrollIntoView>
    ): void {
      // 只有「带 id 的标题」才是滚动恢复的目标；侧栏 / 目录自身的 scrollIntoView 不受影响
      const isAnchorHeading =
        /^H[1-6]$/i.test(this.tagName) && Boolean(this.getAttribute("id"));

      if (isAnchorHeading && !wantedByUser()) return;

      // 主题侧栏会把「当前小节对应的侧栏项」scrollIntoView，那一脚连整页一起搬；
      // 锚点同步期间同样吞掉（用户自己点链接时 wantedByUser 已放行）
      if (isAutoSyncSideEffect()) return;

      return originalScrollIntoView.apply(this, args);
    };

    /*
     * 链路上的落点动作只有两个：无存档时 element.scrollIntoView()（上面已接），
     * 有存档时 window.scrollTo({ left, top, behavior: "instant" })——长文实测走的就是
     * 后面这条，而上一次修复只拦了单参数数字签名，所以照旧被拽。
     *
     * 因此这里只问一句「是不是锚点同步的后遗症」，其余整页滚动照旧放行。顺带核对过
     * 主题里其余的整页滚动调用，都不该被这条链路牵连：
     *   - 目录跟随当前项：TOC 组件内自带局部 `const scrollTo = (top) => toc.value?.scrollTo(…)`
     *     （见 dist/client/components/base/TOC.js:45），命中的是目录面板自己，不碰全局。
     *     早先这里按「组件里没有局部绑定，命中的是全局 window.scrollTo(number)」写过
     *     一段把数字转投目录面板的代码，实测永不触发，已删；
     *   - 列表页复原 ArticleList、SkipLink 跳过头部：都是 window.scrollTo(0, n)，
     *     列表页没有带 id 标题、SkipLink 靠键盘回车激活（算 commandedByUser），进不了封账期；
     *   - 回到顶部按钮：{ top: 0, behavior: "smooth" }，点按钮的 pointerdown 已算
     *     commandedByUser，照旧放行。
     */
    // window.scroll 与 window.scrollTo 语义相同，一并接管，避免留一条旁路
    const originalScrollTo = window.scrollTo.bind(window);

    const scrollToPatched = function (
      this: Window,
      ...args: Parameters<typeof originalScrollTo>
    ): void {
      // 锚点同步的后遗症：吞掉，并立刻解除封账，避免连带吞掉紧随其后的正常滚动
      if (isAutoSyncSideEffect()) {
        autoSyncPending = false;
        autoSyncUntil = 0;

        return;
      }

      return originalScrollTo(...args);
    };

    window.scrollTo = scrollToPatched as typeof window.scrollTo;
    window.scroll = scrollToPatched as typeof window.scroll;

    /*
     * 顺手清掉被旧逻辑写歪的滚动存档。
     *
     * vue-router 5 的 ScrollRestoration 以「历史记录条目 + path + hash」为键把 scrollTop
     * 存进 sessionStorage（默认前缀 vue:scroll:，见 vue-router experimental 的
     * SCROLL_RESTORATION_PLUGIN_OPTIONS_DEFAULTS）。写歪的那段时间里每个锚点存下的都是
     * 别的小节的坐标，而 sessionStorage 在同一个标签页里跨刷新存活——不清掉的话，修好之后
     * 第一次「后退到某个小节」仍会被搬到错误坐标。
     *
     * 只清当前页面带锚点的键，跨页存档不受影响。
     */
    try {
      Object.keys(sessionStorage)
        .filter(
          (key) =>
            key.startsWith("vue:scroll:") &&
            key.includes(`${location.pathname}#`),
        )
        .forEach((key) => sessionStorage.removeItem(key));
    } catch {
      // 隐私模式下 sessionStorage 可能直接抛错，那种情况本来也没有存档
    }
  },
});

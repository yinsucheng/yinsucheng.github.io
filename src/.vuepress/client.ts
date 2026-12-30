import { defineClientConfig } from "vuepress/client";
import AboutLayout from "./layouts/AboutLayout.vue";
import BlogLayoutWrapper from "./layouts/BlogLayoutWrapper.vue";
import LayoutWrapper from "./layouts/LayoutWrapper.vue";
import ThoughtLayout from "./layouts/ThoughtLayout.vue";

/** 进页面后多久之内的锚点跳转算「直达链接定位」，允许它滚动 */
const FIRST_JUMP_GRACE_MS = 1500;

/** 点击带锚点链接后多久之内算「用户自己要跳转」（导航 + 渲染是异步的，留足窗口） */
const ANCHOR_CLICK_WINDOW_MS = 1200;

export default defineClientConfig({
  layouts: {
    // 同名覆盖主题的 Layout：把页面壳模块图从主题 bundle chunk 切到源码形态，
    // 使 config.ts 的 PageInfo / ArticleItem alias 在 dev 与 build 中全链生效
    Layout: LayoutWrapper,
    // 同名覆盖主题的 Blog 布局：/article/ 渲染自定义列表，其余页面原样转发
    Blog: BlogLayoutWrapper,
    About: AboutLayout,
    Thought: ThoughtLayout,
  },

  enhance() {
    // enhance 在 SSG 渲染服务端 app 时同样会被调用，那里没有 DOM，直接跳过
    if (typeof document === "undefined") return;

    /*
     * 修复：读正文时被「锚点同步」反复拽走（表现为滚动弹跳、无休止滚动）。
     *
     * 完整链路：
     *   1. @vuepress/plugin-active-header-links 在 scroll 上防抖判定「当前小节」，
     *      为了让目录 / 侧栏高亮，它 router.replace({ hash }) 把锚点写进 URL；
     *   2. vuepress/client 的 app.js 里 watch(() => route.fullPath, scroll)；
     *   3. vue-router 5 ScrollRestoration 的 RESTORE_DEFAULT 发现这条导航没有存档
     *      位置（replace 出来的新条目没被 capture 过），于是退化成
     *      element.scrollIntoView() —— 正文被整页跳到那个小节标题上。
     * 于是「滚一点 → 写锚点 → 跳回标题 → 又落进同一/下一节 → 再写锚点」循环不停。
     * 插件自带的保险（导航期间把 router.options.scrollBehavior 置空）是 vue-router 4
     * 的 API，在 vue-router 5 下已经失效，所以拦不住。
     *
     * URL 同步本身要留（目录与侧栏的「当前小节」高亮读的就是 route.hash），
     * 因此只取消「不是用户自己要的」跳转：只有
     *   ① 进页面后的第一次跳转（带 #锚点 的直达链接要能定位）；
     *   ② 用户点了带 #锚点 的链接（目录、侧栏、站内锚点、标题 permalink）；
     * 这两种意图放行，其余（滚动监听写 URL 触发的）对带 id 的标题一律吞掉。
     */
    const bootAt = performance.now();
    let anchorClickedAt = 0;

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

    // scrollIntoView 是 vue-router 5 默认的锚点落点动作，也是这里唯一的拽动来源
    const originalScrollIntoView = Element.prototype.scrollIntoView;

    Element.prototype.scrollIntoView = function (
      this: Element,
      ...args: Parameters<typeof originalScrollIntoView>
    ): void {
      // 只有「带 id 的标题」才是滚动恢复的目标；侧栏 / 目录自身的 scrollIntoView 不受影响
      const isAnchorHeading =
        /^H[1-6]$/i.test(this.tagName) && Boolean(this.getAttribute("id"));

      const wantedByUser =
        performance.now() - bootAt < FIRST_JUMP_GRACE_MS ||
        performance.now() - anchorClickedAt < ANCHOR_CLICK_WINDOW_MS;

      if (isAnchorHeading && !wantedByUser) return;

      return originalScrollIntoView.apply(this, args);
    };

    /*
     * 第二个拽动来源，也是长正文上更凶的那个：主题 TOC 组件的上游 bug。
     *
     * vuepress-theme-hope 的 TOC.js:83 / :88 想「把目录面板滚到当前项」，写成了
     *     scrollTo(toc.value.scrollTop + activeTocItemTop - tocTop)
     * 组件里没有局部 scrollTo 绑定，这句话命中的是全局 window.scrollTo(number)：
     * 于是每次 route.hash 变化（= 每次滚动监听同步锚点）都把整页拽到那个本来算给
     * 目录面板的 scrollTop 上，接着又落进别的小节 → 再同步锚点 → 再拽，滚不停手。
     * 只有目录项多到面板自己需要滚动时才会进这两条分支，所以长文 + 矮视口最容易犯。
     *
     * 那个数字的语义正是「目录面板想要的 scrollTop」，所以原样投给面板即可：
     * 目录照常跟着当前项滚动，整页一动不动。
     */
    const originalScrollTo = window.scrollTo.bind(window);

    window.scrollTo = function (
      ...args: Parameters<typeof originalScrollTo>
    ): void {
      const [first] = args;

      // 只认「单参数数字」这一种签名：那是 TOC 那两处的写法；
      // vue-router 的滚动恢复用对象式，回到顶部按钮用 { top: 0 }，都不受影响。
      if (args.length === 1 && typeof first === "number") {
        const panel =
          document.querySelector<HTMLElement>(".vp-toc-wrapper") ??
          document.querySelector<HTMLElement>("#toc");

        if (panel) {
          // 主题给这层加了 scroll-behavior: smooth，直接赋 scrollTop 会被动画拖住；
          // 跟随当前项滚动应当是即时的
          panel.scroll({ top: first, behavior: "instant" });
          return;
        }
      }

      originalScrollTo(...args);
    };
  },
});

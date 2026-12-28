<script lang="ts" setup>
import { onBeforeUnmount, onMounted } from "vue";

/**
 * 首页 hero 的 navbar 显现控制：滚动接近离开 hero 时才淡入。
 *
 * 初始隐藏态由 CSS 的 :has(.vp-blog-home) 提供（SSG 首帧即为隐藏，
 * 不会先露出 navbar 再收起）；这里只负责按几何位置切换 html 上的开关类。
 * navbar 本身是 position: fixed，不占文档流，位移 + 透明度切换不会引起布局抖动。
 *
 * 双通道触发，都走同一个几何判定：
 * - IntersectionObserver：observe() 后会立即回调一次当前状态，
 *   能纠正「浏览器在挂载之后才恢复滚动位置」导致的过期判定；
 * - scroll / resize：页面未产生渲染帧时（后台标签页、省电模式）观察器可能不回调，
 *   滚动事件仍能即时响应，故不依赖 requestAnimationFrame。
 *
 * 组件按路由 v-if 挂载 / 卸载，卸载时清掉开关类、哨兵与监听，不影响其他页面。
 */

/** 阈值比例：滚过 hero 高度的 85% 才显现 navbar */
const REVEAL_RATIO = 0.85;
const ROOT_CLASS = "home-nav-revealed";
const MARKER_CLASS = "vp-hero-nav-marker";

let marker: HTMLElement | null = null;
let observer: IntersectionObserver | null = null;

const evaluate = (): void => {
  if (!marker) return;
  // 哨兵滚过视口顶线，即代表首屏已让位
  document.documentElement.classList.toggle(
    ROOT_CLASS,
    marker.getBoundingClientRect().bottom < 0,
  );
};

const onViewportChange = (): void => {
  evaluate();
};

onMounted(() => {
  const hero = document.querySelector<HTMLElement>(".vp-blog-home .vp-blog-hero");

  // 没有 hero 就没有「首屏」可言，直接放行 navbar，避免导航被永久藏起来
  if (!hero) {
    document.documentElement.classList.add(ROOT_CLASS);
    return;
  }

  // 阈值哨兵：贴在 hero 高度的 85% 处
  marker = document.createElement("span");
  marker.className = MARKER_CLASS;
  marker.style.top = `${REVEAL_RATIO * 100}%`;
  hero.append(marker);

  evaluate();

  if (typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver(evaluate);
    observer.observe(marker);
  }

  window.addEventListener("scroll", onViewportChange, { passive: true });
  window.addEventListener("resize", onViewportChange, { passive: true });
});

onBeforeUnmount(() => {
  window.removeEventListener("scroll", onViewportChange);
  window.removeEventListener("resize", onViewportChange);
  observer?.disconnect();
  observer = null;
  marker?.remove();
  marker = null;
  document.documentElement.classList.remove(ROOT_CLASS);
});
</script>

<template>
  <!-- 无输出：只借用组件生命周期管理阈值哨兵与监听 -->
</template>

<script lang="ts" setup>
import { onBeforeUnmount, onMounted, ref } from "vue";
import { withBase } from "vuepress/client";

/**
 * 首页 hero 背景层，经主题 BlogHero 的 heroBg 插槽注入（见 BlogLayoutWrapper.vue）。
 *
 * 素材池：src/.vuepress/public/hero/ 下的图片，构建期用 Vite glob 只收集文件名，
 * 放图即进轮换、删图即移出，不需要改代码；这里不 import 资源本体，
 * 因此不会被 Vite 二次打包出带 hash 的副本，仍按 public 原路径引用。
 *
 * 选图规则：按「当天日期」哈希取一张，同一天的所有访客看到同一张，
 * 刷新也不会跳变。选图与加载都放在 onMounted：
 * 静态产物的首帧 DOM 出自构建期，任何随时间变化的结果若在构建期参与渲染，
 * 都会与浏览器里的水合结果不一致。
 *
 * 素材池为空、图片未加载完或加载失败时，露出 .vp-hero-photo 上的 CSS 渐变兜底，不会白屏。
 */

// @ts-expect-error vite glob 返回模块记录，这里只用键名枚举素材
const pooledModules: Record<string, unknown> = import.meta.glob(
  "../public/hero/*.{jpg,jpeg,png,webp,avif,svg}",
);

const PUBLIC_MARK = "/public/";

const pool = Object.keys(pooledModules)
  .filter((key) => key.includes(PUBLIC_MARK))
  .map((key) => withBase(`/${key.slice(key.indexOf(PUBLIC_MARK) + PUBLIC_MARK.length)}`))
  .sort();

/** 同一天固定同一张：日期串哈希后对素材数取模 */
const pickByDay = (count: number, now: Date = new Date()): number => {
  const key = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  let hash = 0;
  for (let index = 0; index < key.length; index += 1)
    hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
  return hash % count;
};

const layer = ref<HTMLDivElement | null>(null);
let preloader: HTMLImageElement | null = null;

onMounted(() => {
  if (pool.length === 0 || !layer.value) return;

  preloader = new Image();
  preloader.onload = (): void => {
    if (!layer.value) return;
    layer.value.style.backgroundImage = `url(${JSON.stringify(preloader?.src ?? "")})`;
    layer.value.classList.add("is-ready");
  };
  // 加载失败保持渐变兜底，不打断首屏
  preloader.onerror = (): void => {
    preloader = null;
  };
  preloader.src = pool[pickByDay(pool.length)];
});

onBeforeUnmount(() => {
  preloader = null;
});
</script>

<template>
  <div class="vp-hero-photo" aria-hidden="true">
    <div ref="layer" class="vp-hero-photo-img"></div>
    <div class="vp-hero-photo-tint"></div>
  </div>
</template>

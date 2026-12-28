<script lang="ts" setup>
import { computed } from "vue";
import { RouteLink } from "vuepress/client";
import { useTimeline } from "@theme-hope/composables/blog/useTimeline.js";

/**
 * 整页时间轴 ——「时间长河」（经 Vite alias 顶替主题 TimelineItems，见 ../config.ts）。
 * 只影响 /timeline/ 整页；侧栏信息卡里的时间轴是另一个组件（TimelineList），保持原样。
 *
 * 形态：一条自纸面顶端蜿蜒而下的河道。每篇文章是河道上的一点水，
 * 纸签（日期 + 标题）挂在河道凸出的一侧；年份是一处回水湾。
 * 排列沿用主题的「新 → 旧」：上方是此刻（最新），越往下越是上游（最早），
 * 往下滚 = 溯流而上。
 *
 * 几何在 SSR 阶段一次算完，不读 DOM、不用 ResizeObserver：
 * - 河道 SVG 用 viewBox(0 0 1000 H) + preserveAspectRatio="none"，
 *   横向随画布等比拉伸、纵向按 --row-scale 拉伸；描边加
 *   vector-effect="non-scaling-stroke"，拉伸时不会被画粗。
 * - 水滴 / 纸签是 HTML，落在 left: calc(--cx + --cw * --f)，
 *   viewBox 的 0~1000 单位同样映射到 --cx / --cw 这段宽度，
 *   两者共用同一组变量，所以任何视口宽度下水滴都严格在河道上。
 * 调形只改下面的常量；窄屏换「左侧水线」形态时改 SCSS 里的 --cx / --cw。
 */

interface RiverNode {
  key: string;
  path: string;
  title: string;
  date: string;
  year: number;
  /** 年份块的开头一滴（该年最新，带年份标记与回水湾） */
  isYearStart: boolean;
  /** 该年的篇数，只在年湾上显示 */
  yearCount: number;
  /** 纸签挂在凸出的哪一侧 */
  side: "is-left" | "is-right";
  /** 水滴横向位置：河道画布宽度的 0~1 分数 */
  f: number;
  /** 水滴纵向位置：设计单位 px，与 SVG viewBox 高度同一坐标系 */
  y: number;
}

interface Point {
  x: number;
  y: number;
}

/** 河道基准摆幅 = 画布宽度的 16%（viewBox 里即 160 / 1000 单位） */
const AMP = 0.16;
/** 上端水面（此刻一侧）：首节点之上的留白 */
const HEAD_PAD = 132;
/** 相邻水滴的基准纵向间距 */
const ROW = 78;
/** 新年份的额外间距（回水湾前的开阔水面） */
const YEAR_ROW = 46;
/** 下端水面（源头一侧）：末节点之下的留白 */
const TAIL_PAD = 140;
/** 上端河道的入水点：首节点再往上一小段 */
const HEAD_Y = HEAD_PAD - 70;
/** viewBox 宽度，横向被拉伸到画布宽度，故只是相对比例 */
const VIEW_W = 1000;

const VIEW_HALF = VIEW_W / 2;
const AMP_VIEW = AMP * VIEW_W;

/** 折线转平滑河道：Catmull-Rom 转三次贝塞尔（1/6 张力） */
const smoothPath = (points: Point[]): string => {
  if (points.length === 0) return "";

  const [first] = points;

  return points.slice(1).reduce(
    (d, current, index) => {
      // 本段 p1 → p2（current），p0 / p3 为两侧邻居点
      const p0 = points[index - 1] ?? current;
      const p1 = points[index] ?? current;
      const p3 = points[index + 2] ?? current;

      const c1x = p1.x + (current.x - p0.x) / 6;
      const c1y = p1.y + (current.y - p0.y) / 6;
      const c2x = current.x - (p3.x - p1.x) / 6;
      const c2y = current.y - (p3.y - p1.y) / 6;

      return `${d} C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${current.x.toFixed(2)} ${current.y.toFixed(2)}`;
    },
    `M ${first.x.toFixed(2)} ${first.y.toFixed(2)}`,
  );
};

/** 节点在横向上的偏向（>0 在河道中线右侧） */
const lean = (f: number): number => (f >= 0.5 ? 1 : -1);

const timeline = useTimeline();

const river = computed(() => {
  // 主题的 config 已是「新 → 旧」，照用：年份与年内条目都是最新在前
  const groups = timeline.value.config;

  const nodes: RiverNode[] = [];

  let y = HEAD_PAD;

  groups.forEach(({ year, items }, groupIndex) => {
    items.forEach((item, index) => {
      if (nodes.length) y += ROW + (index === 0 && groupIndex ? YEAR_ROW : 0);

      const order = nodes.length;
      // 左右交替入水：水滴正落在河道凸点上，外侧是干净水面，纸签不会被水流穿过
      const side: RiverNode["side"] = order % 2 ? "is-right" : "is-left";
      const direction = side === "is-right" ? 1 : -1;
      // 摆幅有长有短，河道才不像尺规画出来的
      const swell = 0.66 + 0.34 * (0.5 + 0.5 * Math.sin(order * 1.7 + 0.6));

      nodes.push({
        key: `${item.path}#${order}`,
        path: item.path,
        title: String(item.info.title ?? item.path),
        date: item.date,
        year,
        isYearStart: index === 0,
        yearCount: items.length,
        side,
        f: 0.5 + direction * AMP * swell,
        y,
      });
    });
  });

  const head = nodes[0];
  const tail = nodes[nodes.length - 1];
  const headY = HEAD_Y;
  const tailY = (tail?.y ?? HEAD_PAD) + TAIL_PAD;

  // 两端标签不能按画布中线摆：河道在两端是斜着出画的，按中线摆就会飘到水外。
  // 这里直接取河道的实际端点，标签复用与水滴相同的 --f / --ny 映射，贴在水上。
  const entry: Point = {
    x: VIEW_HALF - (head ? lean(head.f) : 1) * AMP_VIEW * 0.52,
    y: headY - 24,
  };
  const bend: Point = tail
    ? { x: VIEW_HALF + lean(tail.f) * AMP_VIEW * 0.24, y: tail.y + TAIL_PAD * 0.4 }
    : { x: VIEW_HALF, y: tailY - 40 };
  // 入海口前垫一个中线点，河道垂直收尾，「源」标签才落得住
  const settle: Point = { x: VIEW_HALF, y: tailY - 24 };
  const exit: Point = { x: VIEW_HALF, y: tailY };

  const anchors: Point[] = head
    ? [
        entry,
        { x: VIEW_HALF - lean(head.f) * AMP_VIEW * 0.14, y: headY },
        ...nodes.map(({ f, y: nodeY }) => ({ x: f * VIEW_W, y: nodeY })),
        bend,
        settle,
        exit,
      ]
    : [bend, exit];

  return {
    nodes,
    d: smoothPath(anchors),
    height: Math.round(exit.y + 44),
    now: { f: entry.x / VIEW_W, y: entry.y - 14 },
    origin: { f: exit.x / VIEW_W, y: exit.y + 22 },
    newestYear: groups[0]?.year ?? "",
    oldestYear: groups[groups.length - 1]?.year ?? "",
  };
});
</script>

<template>
  <div class="time-river">
    <section class="tr-hero">
      <h1>
        时间成河，
        <br />
        往下是上游。
      </h1>
      <p class="tr-hero-meta">
        共 {{ river.nodes.length }} 篇 · 最新在 {{ river.newestYear }} 年 ·
        越往下越是上游
      </p>
    </section>

    <div v-if="river.nodes.length" class="tr-body" :style="{ '--h': river.height }">
      <div class="tr-flow" aria-hidden="true">
        <svg
          class="tr-canvas"
          :viewBox="`0 0 ${VIEW_W} ${river.height}`"
          preserveAspectRatio="none"
          focusable="false"
        >
          <defs>
            <linearGradient
              id="tr-water"
              x1="0"
              y1="0"
              x2="0"
              :y2="river.height"
              gradientUnits="userSpaceOnUse"
            >
              <stop class="tr-stop-a" offset="0" />
              <stop class="tr-stop-b" offset="0.45" />
              <stop class="tr-stop-a" offset="1" />
            </linearGradient>
          </defs>

          <path class="tr-band tr-vapor" :d="river.d" />
          <path class="tr-band tr-bed" :d="river.d" />
          <path class="tr-band tr-shallow" :d="river.d" />
          <path class="tr-band tr-deep" :d="river.d" />
          <path class="tr-band tr-surface" :d="river.d" />
          <path class="tr-band tr-current" :d="river.d" />
          <path class="tr-band tr-spark" :d="river.d" />
        </svg>
      </div>

      <span class="tr-endpoint tr-now" :style="{ '--f': river.now.f, '--ny': river.now.y }">
        <i class="tr-delta" />
        此刻 · {{ river.newestYear }}
      </span>

      <ol class="tr-items">
        <li
          v-for="node in river.nodes"
          :key="node.key"
          class="tr-item"
          :class="[node.side, { 'is-year': node.isYearStart }]"
          :style="{ '--f': node.f, '--ny': node.y }"
        >
          <span v-if="node.isYearStart" class="tr-pool" aria-hidden="true" />
          <span class="tr-drop" aria-hidden="true" />

          <div class="tr-card">
            <span v-if="node.isYearStart" class="tr-year">
              {{ node.year }}
              <small>{{ node.yearCount }} 篇</small>
            </span>

            <RouteLink :to="node.path" class="tr-link">
              <span class="tr-date">{{ node.date }}</span>
              <span class="tr-title">{{ node.title }}</span>
            </RouteLink>
          </div>
        </li>
      </ol>

      <span
        class="tr-endpoint tr-origin"
        :style="{ '--f': river.origin.f, '--ny': river.origin.y }"
      >
        源 · {{ river.oldestYear }}
        <i class="tr-spring" />
      </span>
    </div>

    <p v-else class="tr-empty">这条河还没有水。</p>
  </div>
</template>

<style lang="scss" scoped>
.time-river {
  // 河道坐标系：--cx / --cw 定义河道在页面里的横向占位。
  // 水滴用 left: calc(--cx + --cw * --f) 落点，SVG 的 0~1000 单位也映射到同一段宽度，
  // 因此视口多宽，水滴都严格压在河道上。
  --cx: 0%;
  --cw: 100%;
  --row-scale: 1;
  --card-w: 30%;
  --gap: 18px;

  // 水色：明为雨过天青，暗为血晕（--ink 系令牌已随暗色切换，这里只调浓淡）
  --tr-a: var(--ink);
  --tr-b: var(--ink-deep);
  --tr-mist: var(--ink-soft);
  --tr-vapor: color-mix(in srgb, var(--ink) 6%, transparent);
  --tr-bed: color-mix(in srgb, var(--ink) 15%, transparent);
  --tr-surface: color-mix(in srgb, var(--ink) 62%, transparent);
  --tr-foam: #fffdfa;
  --tr-drop: var(--ink);
  --tr-drop-bg: var(--vp-c-bg);

  position: relative;
  box-sizing: border-box;
  width: 100%;

  // 夜里的河：水更沉，高光更亮
  html[data-theme="dark"] & {
    --tr-mist: color-mix(in srgb, var(--ink) 12%, transparent);
    --tr-vapor: color-mix(in srgb, var(--ink) 8%, transparent);
    --tr-bed: color-mix(in srgb, var(--ink) 20%, transparent);
    --tr-surface: color-mix(in srgb, var(--ink-deep) 72%, transparent);
    --tr-foam: #f7ecef;
    --tr-drop-bg: var(--vp-c-bg);
  }
}

// ---------- 页头 ----------
.tr-hero {
  margin: 0 0 0.5rem;

  h1 {
    margin: 0 0 0.5rem;
    padding-bottom: 0;
    border-bottom: none;
    font-family: Georgia, "Noto Serif SC", "Source Han Serif SC", "Songti SC",
      SimSun, serif;
    font-size: clamp(1.55rem, 3.2vw, 27px);
    font-weight: 700;
    line-height: 1.45;
    letter-spacing: 0.02em;
  }
}

.tr-hero-meta {
  margin: 0;
  color: var(--vp-c-text-mute);
  font-size: 0.82rem;
}

.tr-empty {
  margin: 2rem 0;
  color: var(--vp-c-text-mute);
  text-align: center;
}

// ---------- 河身（河道与各锚点共用的定位参考系） ----------
.tr-body {
  position: relative;
  width: 100%;
  height: calc(var(--h) * var(--row-scale) * 1px);
}

.tr-flow {
  position: absolute;
  top: 0;
  left: var(--cx);
  width: var(--cw);
  height: 100%;
  pointer-events: none;
}

.tr-canvas {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.tr-stop-a {
  stop-color: var(--tr-a);
  stop-opacity: 0.62;
}

.tr-stop-b {
  stop-color: var(--tr-b);
  stop-opacity: 0.8;
}

.tr-band {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
  // 画布被横向拉伸，描边固定像素宽度才不会把河画粗
  vector-effect: non-scaling-stroke;
}

// 水汽 / 河床 / 浅水 / 深水 / 水面高光：同一条 d 由宽到窄叠描出层次。
// 不用模糊滤镜 —— 滤镜会被 viewBox 的非等比拉伸带歪。
.tr-vapor {
  stroke: var(--tr-vapor);
  stroke-width: 32px;
}

.tr-bed {
  stroke: var(--tr-bed);
  stroke-width: 21px;
}

.tr-shallow {
  stroke: url(#tr-water);
  stroke-width: 15px;
  stroke-opacity: 0.42;
}

.tr-deep {
  stroke: url(#tr-water);
  stroke-width: 8px;
  stroke-opacity: 0.86;
}

.tr-surface {
  stroke: var(--tr-surface);
  stroke-width: 1.2px;
}

// 流动的水纹与漂着的光点：源头在纸面下方，水就朝「此刻」往上走
// （dashoffset 递增 = 往路径起点挪，起点是上端的此刻）
.tr-current {
  stroke: var(--tr-foam);
  stroke-width: 2.2px;
  stroke-dasharray: 11 26;
  opacity: 0.38;
  animation: tr-flow 9s linear infinite;
}

.tr-spark {
  stroke: var(--tr-foam);
  stroke-width: 3.4px;
  stroke-dasharray: 0.01 180;
  opacity: 0.6;
  animation: tr-flow 27s linear infinite;
}

@keyframes tr-flow {
  to {
    stroke-dashoffset: 440px;
  }
}

// ---------- 水滴与纸签 ----------
.tr-items {
  margin: 0;
  padding: 0;
  list-style: none;
}

.tr-item {
  --dx: calc(var(--cx) + var(--cw) * var(--f));

  position: absolute;
  inset-inline: 0;
  top: calc(var(--ny) * var(--row-scale) * 1px);
  height: 0;

  // 纸签挂在凸点外侧，河道只朝内侧摆，两侧互不打架
  &.is-right .tr-card {
    left: calc(var(--dx) + var(--gap));
    text-align: left;
  }

  &.is-left .tr-card {
    right: calc(100% - var(--dx) + var(--gap));
    text-align: right;
  }
}

.tr-drop {
  position: absolute;
  top: 0;
  left: var(--dx);
  width: 9px;
  height: 9px;
  border: 1.5px solid var(--tr-drop);
  border-radius: 50%;
  background: var(--tr-drop-bg);
  transform: translate(-50%, -50%);
  transition:
    width 0.25s var(--ease, ease),
    height 0.25s var(--ease, ease),
    background-color 0.25s ease,
    box-shadow 0.25s ease;
}

// 年湾：水面在这里摊开一点
.tr-pool {
  position: absolute;
  top: 0;
  left: var(--dx);
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    var(--tr-mist) 0%,
    color-mix(in srgb, var(--ink) 4%, transparent) 62%,
    transparent 74%
  );
  transform: translate(-50%, -50%);
  animation: tr-breathe 7s ease-in-out infinite;
}

@keyframes tr-breathe {
  50% {
    transform: translate(-50%, -50%) scale(1.12);
  }
}

.tr-card {
  position: absolute;
  top: 0;
  box-sizing: border-box;
  width: var(--card-w);
  transform: translateY(-50%);
}

// 年份：河湾旁一方旧墨
.tr-year {
  display: block;
  margin: 0 0 0.15rem;
  font-family: Georgia, "Noto Serif SC", "Source Han Serif SC", "Songti SC",
    SimSun, serif;
  font-size: 1.16rem;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: 0.04em;
  color: var(--ink);
  opacity: 0.85;

  small {
    margin-inline-start: 0.3rem;
    font-size: 0.64rem;
    font-weight: 400;
    letter-spacing: 0.02em;
    opacity: 0.6;
  }
}

.tr-link {
  display: block;
  box-sizing: border-box;
  padding: 0.26rem 0.45rem;
  border-radius: var(--radius-soft, 8px);
  color: inherit;
  text-decoration: none;
  transition:
    background-color 0.25s ease,
    box-shadow 0.25s ease;

  &:hover {
    background: var(--tr-mist);
    box-shadow: var(--shadow-card);
    text-decoration: none;
  }
}

.tr-date {
  display: block;
  font-family: var(--font-mono, monospace);
  font-size: 0.68rem;
  line-height: 1.5;
  letter-spacing: 0.04em;
  color: var(--vp-c-text-subtle);
}

.tr-title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-family: Georgia, "Noto Serif SC", "Source Han Serif SC", "Songti SC",
    SimSun, serif;
  font-size: 0.92rem;
  line-height: 1.42;
  color: var(--vp-c-text);
  text-decoration: none;
  transition: color 0.2s ease;
}

// 悬停 / 键盘聚焦：这一点水被点着
.tr-item:has(.tr-link:hover) .tr-drop,
.tr-item:has(.tr-link:focus-visible) .tr-drop {
  width: 13px;
  height: 13px;
  background: var(--tr-drop);
  box-shadow: 0 0 0 4px var(--tr-mist);
}

.tr-item:has(.tr-link:hover) .tr-title,
.tr-item:has(.tr-link:focus-visible) .tr-title {
  color: var(--vp-c-accent);
}

// ---------- 此刻（上端）与源头（下端） ----------
// --f / --ny 由 JS 按河道端点算出（不是画布中线），与水共用同一套映射
.tr-endpoint {
  position: absolute;
  top: calc(var(--ny) * var(--row-scale) * 1px);
  left: calc(var(--cx) + var(--cw) * var(--f));
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-family: Georgia, "Noto Serif SC", "Source Han Serif SC", "Songti SC",
    SimSun, serif;
  font-size: 0.74rem;
  letter-spacing: 0.1em;
  white-space: nowrap;
  color: var(--vp-c-text-subtle);
  transform: translate(-50%, -50%);
}

// 源头：一圈圈漾开的水纹
.tr-spring {
  position: relative;
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--tr-drop);

  &::before,
  &::after {
    content: "";
    position: absolute;
    inset: 0;
    border: 1px solid var(--ink-line);
    border-radius: 50%;
    animation: tr-ripple 3.6s ease-out infinite;
  }

  &::after {
    animation-delay: 1.8s;
  }
}

@keyframes tr-ripple {
  0% {
    opacity: 0.9;
    transform: scale(1);
  }

  100% {
    opacity: 0;
    transform: scale(4.6);
  }
}

// 此刻：水流到纸面上端汇入下游，摊开一片水色
.tr-delta {
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    color-mix(in srgb, var(--ink) 22%, transparent) 0%,
    var(--tr-mist) 46%,
    transparent 72%
  );
}

// ---------- 顺流而起的入场（只给支持滚动时间线的浏览器，其余保持静态） ----------
@supports (animation-timeline: view()) {
  .tr-item {
    animation: tr-rise linear both;
    animation-timeline: view();
    animation-range: entry 6% cover 24%;
  }

  @keyframes tr-rise {
    from {
      opacity: 0;
      translate: 0 14px;
    }

    to {
      opacity: 1;
      translate: 0 0;
    }
  }
}

// ---------- 中屏：纸签稍宽 ----------
@media (max-width: 1023px) {
  .time-river {
    --card-w: 30%;
    --gap: 16px;
  }
}

// ---------- 窄屏：河道收成左侧一条水线，纸签通栏 ----------
@media (max-width: 719px) {
  .time-river {
    --cx: 8px;
    --cw: 44px;
    --row-scale: 1.12;
    --card-w: auto;
    --gap: 16px;

    // ≤419px 主题不再给 blog 页留横向内边距，这里自己收一点，
    // 免得纸签贴住屏幕边
    padding-inline: 0.9rem;
  }

  .tr-item {
    &.is-right .tr-card,
    &.is-left .tr-card {
      right: 0;
      left: calc(var(--dx) + var(--gap));
      text-align: left;
    }
  }

  // 两端标签贴着水线起排，不再居中，避免被左边缘切掉
  .tr-endpoint {
    left: calc(var(--cx) + var(--cw) * var(--f) + 0.75rem);
    font-size: 0.72rem;
    letter-spacing: 0.08em;
    transform: translate(0, -50%);
  }

  .tr-pool {
    width: 30px;
    height: 30px;
  }
}

// ---------- 无障碍：降低动效时只留静水 ----------
@media (prefers-reduced-motion: reduce) {
  .tr-current,
  .tr-spark,
  .tr-pool,
  .tr-spring::before,
  .tr-spring::after {
    animation: none;
  }

  .tr-item {
    animation: none !important;
  }
}
</style>

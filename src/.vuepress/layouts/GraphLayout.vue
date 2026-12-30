<script lang="ts" setup>
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { RouteLink, useRouter } from "vuepress/client";
import { Layout as ParentLayout } from "@theme-hope/layouts/base/index.js";
import { providePageContext } from "./pageContext.js";
import {
  neighborhood,
  useSiteGraph,
  type GraphEdge,
  type GraphNode,
} from "./linkGraphData.js";

/**
 * 全站关系图（Obsidian Graph view 的等价物）。
 *
 * 力导向布局自己算，不引 d3：本仓库的自定义视图（时间长河 TimelineRiver）
 * 一直走「构建期/挂载期算几何 + 纯 SVG 渲染」这条线，几十篇的规模
 * O(n²) 斥力跑几百 tick 是毫秒级，为一页图多背一个运行时依赖不值。
 *
 * 只在 onMounted 之后算坐标：SSG 阶段没有 window，首屏输出空容器，
 * 挂载后再画，避免服务端 / 客户端两份坐标对不上。
 * 随机初值用固定种子的 mulberry32，同一份数据每次刷新排布一致。
 */

providePageContext();

const router = useRouter();
const { nodes, edges } = useSiteGraph();

/** 邻域跳数，0 = 全部 */
const HOP_OPTIONS: { label: string; value: number }[] = [
  { label: "1 跳", value: 1 },
  { label: "2 跳", value: 2 },
  { label: "全图", value: 0 },
];

const hops = ref(0);
const onlyLinked = ref(false);
const keyword = ref("");
const selected = ref<string | null>(null);
const hovered = ref<string | null>(null);

const ready = ref(false);
const stage = ref<HTMLElement | null>(null);
const width = ref(960);
const height = ref(620);
const seed = ref(20261230);

interface SimNode extends GraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

const layoutNodes = shallowRef<SimNode[]>([]);

/**
 * 类型配色走「类名 + CSS 变量」，不用内联 var()：
 * 主题（theme-hope）暴露的是 --theme-color / --vp-c-text / --vp-c-accent 这一套，
 * 并没有 --vp-c-text-1 / --vp-c-brand-1；写错的 var() 会让整条声明失效，
 * 表现为「连线 stroke 变成默认 none、标签变成纯黑」——暗色模式下直接看不见。
 */
const KIND_CLASS: Record<string, string> = {
  笔记: "kind-note",
  文章: "kind-post",
  随想: "kind-thought",
  页面: "kind-page",
};

const KIND_ORDER = ["笔记", "文章", "随想", "页面"] as const;

const kindClass = (kind: string): string => KIND_CLASS[kind] ?? KIND_CLASS.页面;

const legendKinds = computed<{ kind: string; klass: string }[]>(() =>
  KIND_ORDER.filter((kind) => nodes.value.some((node) => node.kind === kind)).map((kind) => ({
    kind,
    klass: KIND_CLASS[kind],
  })),
);

const stats = computed(() => {
  const orphans = nodes.value.filter((node) => node.inCount === 0 && node.outCount === 0);
  const hub = [...nodes.value].sort((left, right) => right.inCount - left.inCount)[0];

  return {
    total: nodes.value.length,
    links: edges.value.length,
    orphans: orphans.length,
    hub: hub?.inCount ? hub : null,
  };
});

/** 已知节点集合（图谱只在正文页之间连边） */
const known = computed<Set<string>>(() => new Set(nodes.value.map((node) => node.path)));

const linkedEdges = computed<GraphEdge[]>(() =>
  edges.value.filter((edge) => known.value.has(edge.source) && known.value.has(edge.target)),
);

/** 当前要画的节点：可选「只看有链接的」与「选中后只看邻域」 */
const shownNodes = computed<GraphNode[]>(() => {
  const pool = nodes.value.filter(
    (node) => !onlyLinked.value || node.inCount + node.outCount > 0,
  );

  if (!selected.value || hops.value === 0) return pool;

  const reached = neighborhood(linkedEdges.value, selected.value, hops.value);
  return pool.filter((node) => reached.has(node.path));
});

const shownEdges = computed<GraphEdge[]>(() => {
  const visible = new Set(shownNodes.value.map((node) => node.path));
  return linkedEdges.value.filter(
    (edge) => visible.has(edge.source) && visible.has(edge.target),
  );
});

/** 搜索只高亮不筛点：图的排布不该因为敲了几个字就跳变 */
const matched = computed<Set<string>>(() => {
  const term = keyword.value.trim().toLowerCase();
  if (!term) return new Set();

  return new Set(
    shownNodes.value
      .filter(
        (node) =>
          node.title.toLowerCase().includes(term) ||
          node.tags.some((tag) => tag.toLowerCase().includes(term)),
      )
      .map((node) => node.path),
  );
});

const highlighted = computed<Set<string>>(() => {
  const focus = selected.value ?? hovered.value;
  if (!focus) return new Set();
  return neighborhood(linkedEdges.value, focus, 1);
});

/** 淡出「与当前关注点无关」的点：搜索优先，其次是选中 / 悬停的邻域 */
const dimmed = (path: string): boolean => {
  if (matched.value.size) return !matched.value.has(path);
  if (selected.value ?? hovered.value) return !highlighted.value.has(path);
  return false;
};

const edgeActive = (edge: GraphEdge): boolean => {
  const focus = selected.value ?? hovered.value;
  return Boolean(focus) && (edge.source === focus || edge.target === focus);
};

/* ------------------------------- 力导向布局 ------------------------------- */

const mulberry32 = (value: number): (() => number) => {
  let state = value >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
};

const degreeOf = (path: string): number => {
  const node = nodes.value.find((item) => item.path === path);
  return (node?.inCount ?? 0) + (node?.outCount ?? 0);
};

const radiusOf = (path: string): number => Math.min(20, 7 + Math.sqrt(degreeOf(path)) * 3.2);

const simulate = (): void => {
  const items = shownNodes.value;
  if (!items.length) {
    layoutNodes.value = [];
    return;
  }

  const w = width.value;
  const h = height.value;
  const pad = 46;
  const random = mulberry32(seed.value + items.length);

  // 初值：按序号铺在椭圆上 + 少量抖动，避免所有点重合导致斥力除零
  const sim: SimNode[] = items.map((node, index) => {
    const angle = (index / items.length) * Math.PI * 2;
    return {
      ...node,
      r: radiusOf(node.path),
      x: w / 2 + Math.cos(angle) * (w / 3.2) + (random() - 0.5) * 40,
      y: h / 2 + Math.sin(angle) * (h / 3.2) + (random() - 0.5) * 40,
      vx: 0,
      vy: 0,
    };
  });

  const byPath = new Map(sim.map((node) => [node.path, node]));
  const pairs = shownEdges.value
    .map((edge) => [byPath.get(edge.source), byPath.get(edge.target)] as const)
    .filter((pair): pair is [SimNode, SimNode] => Boolean(pair[0] && pair[1]));

  const restLength = Math.max(110, Math.min(200, (w * h) / (items.length * 14)));
  const repulsion = restLength * restLength;
  const ticks = sim.length > 260 ? 220 : 460;

  for (let tick = 0; tick < ticks; tick += 1) {
    const cooling = 1 - tick / (ticks + 12);

    // 斥力：两两相斥，规模小，直接 O(n²)
    for (let i = 0; i < sim.length; i += 1)
      for (let j = i + 1; j < sim.length; j += 1) {
        const a = sim[i];
        const b = sim[j];
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        let distance = Math.hypot(dx, dy);
        if (distance < 0.6) {
          dx = (random() - 0.5) * 2;
          dy = (random() - 0.5) * 2;
          distance = Math.hypot(dx, dy) || 1;
        }
        const force = (repulsion / (distance * distance)) * cooling * 0.6;
        a.vx += (dx / distance) * force;
        a.vy += (dy / distance) * force;
        b.vx -= (dx / distance) * force;
        b.vy -= (dy / distance) * force;
      }

    // 弹簧：相连的彼此拉近
    for (const [a, b] of pairs) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy) || 1;
      const force = ((distance - restLength) / distance) * 0.06 * cooling;
      a.vx += dx * force;
      a.vy += dy * force;
      b.vx -= dx * force;
      b.vy -= dy * force;
    }

    // 向心力：别让图飘出画布
    for (const node of sim) {
      node.vx += (w / 2 - node.x) * 0.004 * cooling;
      node.vy += (h / 2 - node.y) * 0.006 * cooling;
      node.x += Math.max(-22, Math.min(22, node.vx));
      node.y += Math.max(-22, Math.min(22, node.vy));
      node.vx *= 0.82;
      node.vy *= 0.82;
      node.x = Math.max(pad, Math.min(w - pad, node.x));
      node.y = Math.max(pad, Math.min(h - pad, node.y));
    }
  }

  layoutNodes.value = sim;
};

const positionOf = (path: string): SimNode | undefined =>
  layoutNodes.value.find((node) => node.path === path);

/**
 * 标签的 x：按标题长度估个半宽，把文字夹在画布内。
 * 节点可以贴边，文字贴边就会被裁掉（构建产物里看不到，只有真渲染才发现）。
 */
const labelX = (node: SimNode): number => {
  const half = Math.min(160, [...node.title].length * 5.6 + 6);
  return Math.max(half + 4, Math.min(width.value - half - 4, node.x));
};

const detail = computed<SimNode | undefined>(() =>
  selected.value ? positionOf(selected.value) : undefined,
);

const selectedInbound = computed(() =>
  detail.value
    ? shownEdges.value
        .filter((edge) => edge.target === detail.value?.path)
        .map((edge) => edge.source)
    : [],
);

const selectedOutbound = computed(() =>
  detail.value
    ? shownEdges.value
        .filter((edge) => edge.source === detail.value?.path)
        .map((edge) => edge.target)
    : [],
);

const titleOf = (path: string): string => nodes.value.find((node) => node.path === path)?.title ?? path;

const select = (path: string): void => {
  selected.value = selected.value === path ? null : path;
};

const openNode = (path: string): void => {
  void router.push(path);
};

const shuffle = (): void => {
  seed.value = Math.floor(Math.random() * 100000) + 1;
  simulate();
};

/* ---------------------------- 拖拽（钉住跟手） ---------------------------- */

const dragging = ref<string | null>(null);
const svg = ref<SVGSVGElement | null>(null);

const toStage = (event: PointerEvent): { x: number; y: number } => {
  const rect = svg.value?.getBoundingClientRect();
  if (!rect || !rect.width) return { x: 0, y: 0 };
  return {
    x: ((event.clientX - rect.left) / rect.width) * width.value,
    y: ((event.clientY - rect.top) / rect.height) * height.value,
  };
};

const onPointerDown = (path: string, event: PointerEvent): void => {
  dragging.value = path;
  (event.target as Element).setPointerCapture?.(event.pointerId);
};

const onPointerMove = (event: PointerEvent): void => {
  if (!dragging.value) return;
  const node = positionOf(dragging.value);
  if (!node) return;
  const { x, y } = toStage(event);
  node.x = Math.max(20, Math.min(width.value - 20, x));
  node.y = Math.max(20, Math.min(height.value - 20, y));
};

const onPointerUp = (event: PointerEvent): void => {
  if (!dragging.value) return;
  (event.target as Element).releasePointerCapture?.(event.pointerId);
  dragging.value = null;
};

/* --------------------------------- 生命周期 -------------------------------- */

const measure = (): void => {
  const box = stage.value?.getBoundingClientRect();
  if (!box?.width) return;
  width.value = Math.round(Math.min(1360, box.width));
  height.value = Math.round(Math.max(460, Math.min(760, width.value * 0.62)));
};

let resizeObserver: ResizeObserver | null = null;

onMounted(() => {
  // 从文章页「在关系图中定位」带过来的 ?focus=
  const focus = new URLSearchParams(window.location.search).get("focus");
  if (focus && nodes.value.some((node) => node.path === focus)) selected.value = focus;

  measure();
  ready.value = true;
  simulate();

  resizeObserver = new ResizeObserver(() => {
    const previous = width.value;
    measure();
    if (Math.abs(previous - width.value) > 24) simulate();
  });
  if (stage.value) resizeObserver.observe(stage.value);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});

// 画面上有哪些点变了才重排（选中 / 搜索只改高亮，不动坐标）
watch(
  () => shownNodes.value.map((node) => node.path).join("|"),
  () => {
    if (ready.value) simulate();
  },
);
</script>

<template>
  <ParentLayout>
    <div class="graph-page">
      <section class="gp-hero">
        <h1>知识地图</h1>
        <p class="gp-meta">
          {{ stats.total }} 个节点 · {{ stats.links }} 条链接 ·
          {{ stats.orphans }} 个孤岛<template v-if="stats.hub">
            · 被链最多的是《{{ stats.hub.title }}》（{{ stats.hub.inCount }} 处）</template
          >
        </p>
      </section>

      <div class="gp-toolbar">
        <div class="gp-group">
          <button
            v-for="option in HOP_OPTIONS"
            :key="option.value"
            class="gp-chip"
            :class="{ active: hops === option.value }"
            type="button"
            :disabled="option.value !== 0 && !selected"
            @click="hops = option.value"
          >
            {{ option.label }}
          </button>
        </div>

        <label class="gp-check">
          <input v-model="onlyLinked" type="checkbox" />
          只看有链接的
        </label>

        <input
          v-model="keyword"
          class="gp-input"
          type="search"
          placeholder="高亮标题或标签……"
          aria-label="高亮节点"
        />

        <button class="gp-chip" type="button" @click="shuffle()">重新排布</button>
        <button
          v-if="selected"
          class="gp-chip"
          type="button"
          @click="selected = null; hops = 0"
        >
          清除选中
        </button>
      </div>

      <div ref="stage" class="gp-stage">
        <svg
          v-if="ready"
          ref="svg"
          class="gp-svg"
          :viewBox="`0 0 ${width} ${height}`"
          role="img"
          aria-label="全站笔记关系图"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointerleave="onPointerUp"
        >
          <g class="gp-edges">
            <line
              v-for="(edge, index) in shownEdges"
              :key="`e-${index}`"
              :x1="positionOf(edge.source)?.x ?? 0"
              :y1="positionOf(edge.source)?.y ?? 0"
              :x2="positionOf(edge.target)?.x ?? 0"
              :y2="positionOf(edge.target)?.y ?? 0"
              :class="{ active: edgeActive(edge) }"
            />
          </g>

          <g
            v-for="node in layoutNodes"
            :key="node.path"
            :class="[
              'gp-node',
              kindClass(node.kind),
              { dimmed: dimmed(node.path), selected: selected === node.path },
            ]"
            @click="select(node.path)"
            @dblclick="openNode(node.path)"
            @pointerdown="onPointerDown(node.path, $event)"
            @mouseenter="hovered = node.path"
            @mouseleave="hovered = null"
          >
            <circle :cx="node.x" :cy="node.y" :r="node.r" />
            <text :x="labelX(node)" :y="node.y + node.r + 14" text-anchor="middle">
              {{ node.title }}
            </text>
            <title>{{ node.title }}（{{ node.kind }} · 入 {{ node.inCount }} / 出 {{ node.outCount }}）</title>
          </g>
        </svg>

        <p v-if="ready && !layoutNodes.length" class="gp-empty">
          当前筛选条件下没有节点。
        </p>
      </div>

      <div class="gp-foot">
        <div class="gp-legend">
          <span
            v-for="item in legendKinds"
            :key="item.kind"
            class="gp-legend-item"
            :class="item.klass"
          >
            <i />{{ item.kind }}
          </span>
          <span class="gp-hint">单击聚焦邻域 · 双击打开 · 拖动可挪位</span>
        </div>

        <aside v-if="detail" class="gp-detail">
          <h2 class="gp-detail-title">
            <RouteLink :to="detail.path">{{ detail.title }}</RouteLink>
            <span class="gp-kind">{{ detail.kind }}</span>
          </h2>
          <p class="gp-detail-meta">
            被 {{ selectedInbound.length }} 处引用 · 链向 {{ selectedOutbound.length }} 处
          </p>
          <dl class="gp-detail-list">
            <div v-if="selectedInbound.length">
              <dt>反向链接</dt>
              <dd>
                <RouteLink v-for="path in selectedInbound" :key="`in-${path}`" :to="path">
                  {{ titleOf(path) }}
                </RouteLink>
              </dd>
            </div>
            <div v-if="selectedOutbound.length">
              <dt>本文链接</dt>
              <dd>
                <RouteLink v-for="path in selectedOutbound" :key="`out-${path}`" :to="path">
                  {{ titleOf(path) }}
                </RouteLink>
              </dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  </ParentLayout>
</template>

<style lang="scss" scoped>
.graph-page {
  // 类型配色只引用主题里确实存在的变量：theme-hope 提供的是
  // --theme-color / --vp-c-text / --vp-c-text-mute / --vp-c-accent，
  // 不存在的 var()（比如 --vp-c-text-1、--vp-c-brand-1）会让整条声明失效，
  // 表现为「连线 stroke 变回默认 none、标签变纯黑」——只有真渲染才看得出来。
  // 定义在页面根节点：画布与图例都取得到。
  --graph-c-note: var(--theme-color, var(--vp-c-accent));
  --graph-c-post: #b8763e;
  --graph-c-thought: #7d8f4a;
  --graph-c-page: var(--vp-c-text-mute);

  // 与随想页同一套外壳宽度：--shell-w / --shell-pad 见 styles/index.scss
  box-sizing: border-box;
  width: 100%;
  max-width: var(--shell-w);
  margin: 0 auto;
  padding-block: calc(var(--navbar-height, 3.5rem) + 2.2rem) 3rem;
  padding-inline: var(--shell-pad);
}

.gp-hero {
  margin: 0 0 1.6rem;

  h1 {
    margin: 0 0 0.6rem;
    padding-bottom: 0;
    border-bottom: none;
    font-family: Georgia, "Noto Serif SC", "Source Han Serif SC", "Songti SC",
      SimSun, serif;
    font-size: clamp(1.7rem, 3.6vw, 32px);
    line-height: 1.5;
  }
}

.gp-meta {
  margin: 0;
  font-size: 0.9rem;
  opacity: 0.6;
}

.gp-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
  margin-bottom: 1rem;
}

.gp-group {
  display: flex;
  gap: 0.35rem;
}

.gp-chip {
  padding: 0.3rem 0.75rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 999px;
  background: var(--vp-c-bg);
  color: inherit;
  font-size: 0.82rem;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease;

  &:hover:not(:disabled) {
    border-color: var(--vp-c-accent);
  }

  &.active {
    border-color: var(--vp-c-accent);
    background: color-mix(in srgb, var(--vp-c-accent) 12%, transparent);
  }

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
}

.gp-check {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.82rem;
  opacity: 0.8;
}

.gp-input {
  flex: 1 1 200px;
  min-width: 160px;
  padding: 0.35rem 0.75rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 8px;
  background: var(--vp-c-bg);
  color: inherit;
  font-size: 0.85rem;
}

.gp-stage {
  position: relative;
  border: 1px solid var(--vp-c-border);
  border-radius: 14px;
  background:
    radial-gradient(
        circle at 1px 1px,
        color-mix(in srgb, var(--vp-c-text) 8%, transparent) 1px,
        transparent 0
      )
      0 0 / 22px 22px,
    var(--vp-c-bg-soft);
  overflow: hidden;
}

.gp-svg {
  display: block;
  width: 100%;
  height: auto;
  touch-action: none;

  .gp-edges line {
    stroke: color-mix(in srgb, var(--vp-c-text) 32%, transparent);
    stroke-width: 1;

    &.active {
      stroke: var(--vp-c-accent);
      stroke-width: 1.8;
    }
  }
}

.gp-node {
  cursor: pointer;

  circle {
    fill: var(--graph-c-page);
    stroke: var(--vp-c-bg);
    stroke-width: 2;
    transition: opacity 0.2s ease;
  }

  &.kind-note circle {
    fill: var(--graph-c-note);
  }

  &.kind-post circle {
    fill: var(--graph-c-post);
  }

  &.kind-thought circle {
    fill: var(--graph-c-thought);
  }

  text {
    font-size: 11px;
    fill: var(--vp-c-text-mute);
    pointer-events: none;

    // 描一圈和底色一致的「光晕」，标签压在连线或圆点上也能读
    paint-order: stroke;
    stroke: var(--vp-c-bg-soft);
    stroke-width: 3px;
    stroke-linejoin: round;
  }

  &.selected circle {
    stroke: var(--vp-c-accent);
    stroke-width: 3;
  }

  &.dimmed {
    opacity: 0.22;
  }

  &:hover text {
    fill: var(--vp-c-text);
  }
}

.gp-empty {
  position: absolute;
  inset: 50% auto auto 50%;
  transform: translate(-50%, -50%);
  font-size: 0.9rem;
  opacity: 0.6;
}

.gp-foot {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 320px);
  gap: 1.25rem;
  margin-top: 1rem;

  @media (max-width: 899px) {
    grid-template-columns: 1fr;
  }
}

.gp-legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.9rem;
  font-size: 0.82rem;
  opacity: 0.75;
}

.gp-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;

  i {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--graph-c-page);
  }

  &.kind-note i {
    background: var(--graph-c-note);
  }

  &.kind-post i {
    background: var(--graph-c-post);
  }

  &.kind-thought i {
    background: var(--graph-c-thought);
  }
}

.gp-hint {
  opacity: 0.6;
}

.gp-detail {
  padding: 0.9rem 1rem 1rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 12px;
  background: var(--vp-c-bg);
}

.gp-detail-title {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  margin: 0 0 0.35rem;
  padding: 0;
  border: none;
  font-size: 1rem;
  font-weight: 600;

  a {
    color: inherit;
    text-decoration: none;

    &:hover {
      color: var(--vp-c-accent);
    }
  }
}

.gp-kind {
  flex: none;
  padding: 0 0.4em;
  border: 1px solid var(--vp-c-border);
  border-radius: 4px;
  font-size: 0.7rem;
  font-weight: 400;
  opacity: 0.6;
}

.gp-detail-meta {
  margin: 0 0 0.6rem;
  font-size: 0.8rem;
  opacity: 0.6;
}

.gp-detail-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0;

  dt {
    margin-bottom: 0.2rem;
    font-size: 0.76rem;
    opacity: 0.55;
  }

  dd {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    margin: 0;

    a {
      color: inherit;
      font-size: 0.86rem;
      text-decoration: none;

      &:hover {
        color: var(--vp-c-accent);
      }
    }
  }
}
</style>

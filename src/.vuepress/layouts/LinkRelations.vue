<script lang="ts" setup>
import { computed } from "vue";
import { RouteLink, useData } from "vuepress/client";
import { usePageRelations } from "./linkGraphData.js";

/**
 * 文章底部的「反向链接 / 本文链接」（Obsidian Backlinks 面板的等价物）。
 *
 * 注入方式沿用本仓库既有套路：config.ts 里把主题的
 * @theme-hope/components/base/PageNav 精确 alias 到 PageNavAdapter，
 * 本组件由适配器渲染在 PageMeta 与上一页 / 下一页之间。
 *
 * 有了它，正文里那些「## 相关阅读」就不再需要双向手抄：
 * 只有作为 MOC 的体系地图表值得留在正文（那是作者的选择），
 * 纯粹的罗列交给这里自动补齐。
 */

const { frontmatter } = useData();
const { focusPath, isGraphNode, outbound, inbound } = usePageRelations();

// frontmatter `relations: false` 可逐页关掉（例如随笔式的单页）
const disabled = computed(() => frontmatter.value?.relations === false);

const visible = computed(() => !disabled.value && isGraphNode.value);

const hasLinks = computed(() => inbound.value.length > 0 || outbound.value.length > 0);

const graphLink = computed(() => `/graph/?focus=${encodeURIComponent(focusPath.value)}`);
</script>

<template>
  <section v-if="visible" class="vault-rel">
    <div class="vault-rel-head">
      <span class="vault-rel-title">双链</span>
      <RouteLink :to="graphLink" class="vault-rel-graph">在关系图中定位</RouteLink>
    </div>

    <div class="vault-rel-body">
      <div class="vault-rel-col">
        <h3 class="vault-rel-label">
          反向链接
          <span class="vault-rel-count">{{ inbound.length }}</span>
        </h3>
        <ul v-if="inbound.length" class="vault-rel-list">
          <li v-for="item in inbound" :key="`in-${item.path}`">
            <RouteLink :to="item.path">{{ item.title }}</RouteLink>
            <span class="vault-rel-kind">{{ item.kind }}</span>
          </li>
        </ul>
        <p v-else class="vault-rel-none">还没有别的笔记链到这里。</p>
      </div>

      <div class="vault-rel-col">
        <h3 class="vault-rel-label">
          本文链接
          <span class="vault-rel-count">{{ outbound.length }}</span>
        </h3>
        <ul v-if="outbound.length" class="vault-rel-list">
          <li v-for="item in outbound" :key="`out-${item.path}`">
            <RouteLink :to="item.path">{{ item.title }}</RouteLink>
            <span class="vault-rel-kind">{{ item.kind }}</span>
          </li>
        </ul>
        <p v-else class="vault-rel-none">这一页还没有链向别处。</p>
      </div>
    </div>

    <p v-if="!hasLinks" class="vault-rel-tip">
      孤岛提示：给它补一条出链，或在相关笔记里提一句它，图谱里就接上了。
    </p>
  </section>
</template>

<style lang="scss" scoped>
.vault-rel {
  margin: 2.2rem 0 0;
  padding: 1.05rem 1.25rem 1.15rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
}

.vault-rel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 0.65rem;
  border-bottom: 1px dashed var(--vp-c-divider);
}

.vault-rel-title {
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  opacity: 0.72;
}

.vault-rel-graph {
  font-size: 0.8rem;
  color: var(--vp-c-accent);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.vault-rel-body {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;

  @media (max-width: 719px) {
    grid-template-columns: 1fr;
    gap: 1rem;
  }
}

.vault-rel-label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0.85rem 0 0.5rem;
  padding: 0;
  border: none;
  font-size: 0.82rem;
  font-weight: 600;
  opacity: 0.66;
}

.vault-rel-count {
  padding: 0 0.35em;
  border-radius: 999px;
  background: var(--vp-c-bg);
  font-size: 0.72rem;
  line-height: 1.5;
}

.vault-rel-list {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    align-items: baseline;
    gap: 0.5rem;
    margin: 0;
    line-height: 1.6;
  }

  a {
    color: inherit;
    font-size: 0.92rem;
    text-decoration: none;
    border-bottom: 1px solid transparent;
    transition: border-color 0.2s ease, color 0.2s ease;

    &:hover {
      color: var(--vp-c-accent);
      border-bottom-color: currentcolor;
    }
  }
}

.vault-rel-kind {
  flex: none;
  padding: 0 0.4em;
  border: 1px solid var(--vp-c-border);
  border-radius: 4px;
  font-size: 0.7rem;
  opacity: 0.55;
}

.vault-rel-none {
  margin: 0;
  font-size: 0.85rem;
  opacity: 0.5;
}

.vault-rel-tip {
  margin: 1rem 0 0;
  font-size: 0.8rem;
  opacity: 0.55;
}
</style>

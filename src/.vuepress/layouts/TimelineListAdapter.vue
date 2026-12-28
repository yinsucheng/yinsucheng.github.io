<script lang="ts" setup>
import { computed, provide } from "vue";
// `.js` 后缀与站内其他自定义组件一致，始终引用主题客户端原始实现
import TimelineList from "@theme-hope/components/blog/TimelineList.js";
import {
  timelineSymbol,
  useTimeline,
} from "@theme-hope/composables/blog/useTimeline.js";
import { TIMELINE_LIMIT } from "./listItemUtils.js";

/**
 * 侧栏信息卡（vp-blog-infos）里的时间轴：只显示最新 TIMELINE_LIMIT 条。
 *
 * 由 InfoCloudPanel（接管主题 InfoList）在「时间轴」面板处引用；主题的
 * TimelineList 只被信息卡使用，/timeline/ 整页时间轴走 TimelineItems，
 * 因此这里在原时间轴与主题组件之间重新 provide 一份「截断后的 config」，
 * 标题上的篇数与整页时间轴都不受影响。
 *
 * 主题 useTimeline 给出的 config 已按年份倒序、年内日期倒序排列，
 * 逐年取满额即为「最新 N 条」。
 */
const timeline = useTimeline();

const cappedConfig = computed(() => {
  const groups: typeof timeline.value.config = [];

  let taken = 0;

  for (const group of timeline.value.config) {
    if (taken >= TIMELINE_LIMIT) break;

    const items = group.items.slice(0, TIMELINE_LIMIT - taken);
    taken += items.length;
    groups.push({ ...group, items });
  }

  return groups;
});

provide(
  timelineSymbol,
  computed(() => ({ ...timeline.value, config: cappedConfig.value })),
);
</script>

<template>
  <TimelineList />
</template>
